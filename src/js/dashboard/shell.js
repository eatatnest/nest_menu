// Sign-in guard, sidebar and hash router shared by both dashboards.
// The guard only controls what is shown; Firestore rules enforce access.
import '../../css/base.css';
import '../../css/dashboard.css';
import { getApi } from '../data/index.js';
import { h, mount } from '../ui/dom.js';
import { loading, failed, empty, run } from '../ui/components.js';

export async function startDashboard({ role, title, resolve }) {
  const root = document.getElementById('app');
  mount(root, loading());
  try {
    const api = await getApi();
    let stopProfile;
    let cleanups = [];
    let profile = null;
    const dispose = () => { cleanups.forEach((fn) => fn()); cleanups = []; };

    const content = h('main', { class: 'content', tabindex: -1 });
    const nav = h('nav', { 'aria-label': 'Main' });
    const heading = h('p', { class: 'side-title' });
    const who = h('p', { class: 'who' });
    const side = h('aside', { class: 'sidebar' }, heading, nav,
      h('div', { class: 'side-foot' }, who, h('button', { type: 'button', onClick: () => run(() => api.store.signOut()) }, 'Sign out')));
    const menuButton = h('button', { class: 'menu-toggle', type: 'button', 'aria-expanded': 'false', onClick: () => toggle() }, 'Menu');
    const toggle = (open = !side.classList.contains('open')) => { side.classList.toggle('open', open); menuButton.setAttribute('aria-expanded', String(open)); };
    const frame = h('div', { class: 'frame' }, h('div', { class: 'topbar' }, menuButton, h('span', {}, title)), side, content);

    const route = () => {
      if (!profile) return;
      dispose();
      toggle(false);
      document.querySelectorAll('dialog').forEach((d) => d.close());
      const view = resolve(location.hash.replace(/^#\/?/, ''), profile);
      mount(nav, view.links.map(([href, label]) => h('a', { href, 'aria-current': href === view.active ? 'page' : null }, label)));
      heading.textContent = view.heading || title;
      mount(content);
      view.render(content, { api, profile, onCleanup: (fn) => cleanups.push(fn) });
      content.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', route);

    api.store.onUser((user) => {
      stopProfile?.();
      dispose();
      profile = null;
      if (!user) return location.replace('/login');
      stopProfile = api.watchProfile(user.uid, (next) => {
        if (!next || next.status !== 'active') {
          dispose();
          profile = null;
          return mount(root, empty('Account not active', 'Contact your administrator.', h('button', { class: 'btn', type: 'button', onClick: () => api.store.signOut() }, 'Sign out')));
        }
        if (next.role !== role) return location.replace(next.role === 'super_admin' ? '/admin' : '/manager');
        const changed = !profile || profile.restaurantId !== next.restaurantId || profile.name !== next.name;
        profile = next;
        api.setProfile({ ...next, uid: user.uid });
        who.textContent = `${next.name} (${user.email})`;
        if (!frame.isConnected) mount(root, frame);
        if (changed) route();
      }, (e) => mount(root, failed(e)));
    });
  } catch (e) {
    mount(root, failed(e));
  }
}

/**
 * Subscribe to several live sources and redraw once all have answered.
 * sources: { key: (next, error) => unsubscribe }
 */
export function live(ctx, target, sources, draw) {
  const data = {};
  const keys = Object.keys(sources);
  let stopped = false;
  mount(target, loading());
  for (const key of keys) {
    const stop = sources[key](
      (value) => { if (stopped) return; data[key] = value; if (keys.every((k) => k in data)) draw(data); },
      (error) => { console.error(error); if (!stopped) { stopped = true; mount(target, failed(error)); } },
    );
    ctx.onCleanup(stop);
  }
  ctx.onCleanup(() => { stopped = true; });
  return data;
}

export const pageHead = (title, ...actions) => h('header', { class: 'page-head' }, h('h1', {}, title), h('div', { class: 'actions' }, actions));
export const stats = (list) => h('dl', { class: 'stats' }, list.map(([label, value]) => h('div', {}, h('dt', {}, label), h('dd', {}, String(value)))));
export const table = (columns, rows) =>
  h('div', { class: 'table-wrap' }, h('table', {},
    h('thead', {}, h('tr', {}, columns.map((c) => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, rows.map((cells) => h('tr', {}, cells.map((cell, i) => h('td', { 'data-label': columns[i] }, cell)))))));
