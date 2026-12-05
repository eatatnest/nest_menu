import '../css/base.css';
import '../css/dashboard.css';
import { getApi } from './data/index.js';
import { h, mount } from './ui/dom.js';
import { buildForm, failed, toast, run } from './ui/components.js';
import * as v from './lib/validate.js';

const root = document.getElementById('app');
const home = (role) => (role === 'super_admin' ? '/admin' : '/manager');

async function start() {
  const api = await getApi();
  let stopProfile;
  const message = h('p', { class: 'field-error', role: 'alert' });
  const { form, controls } = buildForm(
    [
      { name: 'email', label: 'Email', type: 'email', validate: v.email, wide: true },
      { name: 'password', label: 'Password', type: 'password', validate: v.required('your password', 200), wide: true },
    ],
    { submitLabel: 'Sign in', onSubmit: ({ email, password }) => api.store.signIn(email.trim(), password) },
  );
  controls.email.input.autocomplete = 'username';
  controls.password.input.autocomplete = 'current-password';
  const forgot = h('button', {
    class: 'link', type: 'button',
    onClick: () => {
      const email = controls.email.input.value.trim();
      if (v.email(email)) return toast('Type your email above first.', 'error');
      run(() => api.store.resetEmail(email), 'If that account exists, a reset link is on its way.');
    },
  }, 'Forgot password?');

  mount(root, h('main', { class: 'login' },
    h('h1', {}, 'Sign in to your restaurant'),
    message, form, forgot,
    api.store.demo && h('div', { class: 'demo-box' },
      h('p', {}, 'Demo mode. Data stays in this browser.'),
      h('p', {}, 'Manager: manager@demo.test / demo1234'),
      h('p', {}, 'Super Admin: admin@demo.test / demo1234'))));

  api.store.onUser((user) => {
    stopProfile?.();
    if (!user) return;
    stopProfile = api.watchProfile(user.uid, (profile) => {
      if (profile?.status === 'active') location.replace(home(profile.role));
      else { message.textContent = 'This account is not active. Contact your administrator.'; api.store.signOut(); }
    }, (e) => toast(e.message, 'error'));
  });
}
start().catch((e) => mount(root, failed(e)));
