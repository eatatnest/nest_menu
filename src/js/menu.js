import '../css/base.css';
import '../css/menu.css';
import { getApi } from './data/index.js';
import { h, mount } from './ui/dom.js';
import { loading, empty, failed, dialog, thumb, badge, toast } from './ui/components.js';
import { money, openStatus, time12, waNumber, DAYS, DAY_NAMES } from './lib/format.js';

const root = document.getElementById('app');
const rid = decodeURIComponent(/\/m\/([^/]+)/.exec(location.pathname)?.[1] || new URLSearchParams(location.search).get('r') || '');
const state = { restaurant: undefined, categories: null, items: null, platform: null, category: 'all', query: '', diet: 'all' };
const cartKey = `cart-${rid}`;
let cart = {};
try { cart = JSON.parse(sessionStorage.getItem(cartKey)) || {}; } catch { /* storage unavailable */ }
let openItem = null; // { id, view }
let cartView = null;

const FOOD = { veg: 'Veg', nonveg: 'Non-veg', vegan: 'Vegan' };
const mark = (type) => h('span', { class: `mark ${type}`, title: FOOD[type], role: 'img', 'aria-label': FOOD[type] });
const available = (i) => i.stockStatus === 'in_stock';
const canOrder = () => state.restaurant?.orderingEnabled && state.restaurant.whatsapp;
const onAccent = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? '#14201c' : '#ffffff';
};

function setQty(id, qty) {
  if (qty > 0) cart[id] = Math.min(qty, 50);
  else delete cart[id];
  try { sessionStorage.setItem(cartKey, JSON.stringify(cart)); } catch { /* keep in memory */ }
  renderList();
  renderCart();
  renderDetail();
}
const cartLines = () =>
  Object.entries(cart).map(([id, qty]) => ({ item: state.items?.find((i) => i.id === id), qty })).filter((l) => l.item && available(l.item));

function stepper(item) {
  if (!canOrder()) return null;
  if (!available(item)) return h('button', { class: 'add', type: 'button', disabled: true }, 'Add');
  const qty = cart[item.id] || 0;
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  if (!qty) return h('button', { class: 'add', type: 'button', 'aria-label': `Add ${item.name}`, onClick: stop(() => setQty(item.id, 1)) }, 'Add');
  return h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': `One less ${item.name}`, onClick: stop(() => setQty(item.id, qty - 1)) }, '−'),
    h('span', {}, String(qty)),
    h('button', { type: 'button', 'aria-label': `One more ${item.name}`, onClick: stop(() => setQty(item.id, qty + 1)) }, '+'));
}

const labels = (item) => [
  item.isBestseller && badge('Bestseller', 'gold'),
  item.isNewArrival && badge('New arrival', 'accent'),
  item.isFeatured && badge("Chef's pick"),
].filter(Boolean);

function card(item, categoryName) {
  return h('li', { class: `dish ${available(item) ? '' : 'out'}` },
    h('button', { class: 'dish-open', type: 'button', onClick: () => showItem(item.id) },
      h('span', { class: 'dish-text' },
        h('span', { class: 'dish-tags' }, mark(item.foodType), labels(item)),
        h('span', { class: 'dish-line' }, h('span', { class: 'dish-name' }, item.name), h('span', { class: 'leader' }), h('span', { class: 'dish-price' }, money(item.price))),
        h('span', { class: 'dish-desc' }, item.description),
        h('span', { class: 'dish-meta' }, h('span', {}, categoryName), h('span', { class: available(item) ? 'in' : 'sold' }, available(item) ? 'Available' : 'Out of Stock'))),
      thumb(item.imageUrl, item.name, 'dish-photo')),
    stepper(item));
}

function showItem(id) {
  const view = dialog('Dish details', { className: 'sheet', onClose: () => { openItem = null; } });
  openItem = { id, view };
  renderDetail();
}
function renderDetail() {
  if (!openItem) return;
  const item = state.items?.find((i) => i.id === openItem.id);
  if (!item) return openItem.view.close();
  const category = state.categories.find((c) => c.id === item.categoryId);
  mount(openItem.view.body,
    thumb(item.imageUrl, item.name, 'detail-photo'),
    h('div', { class: 'dish-tags' }, mark(item.foodType), h('span', {}, FOOD[item.foodType]), labels(item)),
    h('h3', {}, item.name),
    h('p', { class: 'detail-price' }, money(item.price)),
    h('p', {}, item.description || 'No description yet.'),
    h('p', { class: 'dish-meta' }, h('span', {}, category?.name), h('span', { class: available(item) ? 'in' : 'sold' }, available(item) ? 'Available' : 'Out of Stock')),
    stepper(item));
}

function showCart() {
  cartView = dialog('Your order', { className: 'sheet', onClose: () => { cartView = null; } });
  renderCart();
}
function renderCart() {
  const lines = cartLines();
  const total = lines.reduce((sum, l) => sum + l.item.price * l.qty, 0);
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const bar = document.getElementById('cart-bar');
  if (bar) {
    bar.hidden = !count || !canOrder();
    mount(bar, h('button', { type: 'button', onClick: showCart }, h('span', {}, `${count} item${count === 1 ? '' : 's'}, ${money(total)}`), h('strong', {}, 'View order')));
  }
  if (!cartView) return;
  if (!lines.length) return mount(cartView.body, empty('Your order is empty', 'Add a dish from the menu.'));
  const note = h('input', { type: 'text', maxlength: 120, placeholder: 'Table number or name', 'aria-label': 'Table number or name' });
  const message = () => [
    `Order for ${state.restaurant.name}`,
    ...lines.map((l) => `${l.qty} x ${l.item.name} - ${money(l.item.price * l.qty)}`),
    `Total: ${money(total)}`,
    note.value.trim() && `Table / name: ${note.value.trim()}`,
  ].filter(Boolean).join('\n');
  mount(cartView.body,
    h('ul', { class: 'cart-lines' }, lines.map((l) => h('li', {}, h('span', {}, l.item.name), stepper(l.item), h('span', {}, money(l.item.price * l.qty))))),
    h('p', { class: 'cart-total' }, h('span', {}, 'Total'), h('strong', {}, money(total))),
    note,
    h('button', {
      class: 'btn full', type: 'button',
      onClick: () => window.open(`https://wa.me/${waNumber(state.restaurant.whatsapp)}?text=${encodeURIComponent(message())}`, '_blank', 'noopener'),
    }, 'Send order on WhatsApp'));
}

function visibleGroups() {
  const q = state.query.trim().toLowerCase();
  return state.categories
    .filter((c) => c.status === 'active' && (state.category === 'all' || c.id === state.category))
    .map((c) => ({
      category: c,
      items: state.items.filter((i) => i.categoryId === c.id
        && (state.diet === 'all' || (state.diet === 'veg' ? i.foodType !== 'nonveg' : i.foodType === state.diet))
        && (!q || `${i.name} ${i.description}`.toLowerCase().includes(q))),
    }))
    .filter((g) => g.items.length);
}

function renderList() {
  const list = document.getElementById('menu-list');
  if (!list) return;
  if (!state.categories || !state.items) return mount(list, loading('Loading the menu'));
  const groups = visibleGroups();
  if (!groups.length)
    return mount(list, state.items.length
      ? empty('No dishes match', 'Try another word or clear the filters.')
      : empty('Menu coming soon', 'This restaurant has not added any dishes yet.'));
  const focused = document.activeElement?.getAttribute?.('aria-label');
  mount(list, groups.map(({ category, items }) =>
    h('section', {},
      h('h2', {}, category.imageUrl && thumb(category.imageUrl, '', 'category-photo'), category.name),
      h('ul', { class: 'dishes' }, items.map((i) => card(i, category.name))))));
  if (focused) list.querySelector(`[aria-label="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

function renderChips() {
  const chips = document.getElementById('chips');
  if (!chips || !state.categories) return;
  const chip = (label, pressed, onClick) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(pressed), onClick }, label);
  const pick = (key, value) => () => { state[key] = value; renderChips(); renderList(); };
  mount(chips,
    h('div', { class: 'chip-row', 'aria-label': 'Categories' },
      chip('All', state.category === 'all', pick('category', 'all')),
      state.categories.filter((c) => c.status === 'active').map((c) => chip(c.name, state.category === c.id, pick('category', c.id)))),
    h('div', { class: 'chip-row diet', 'aria-label': 'Food type' },
      [['all', 'Everything'], ['veg', 'Vegetarian'], ['vegan', 'Vegan'], ['nonveg', 'Non-veg']].map(([v, l]) => chip(l, state.diet === v, pick('diet', v)))));
}

function renderPage() {
  const r = state.restaurant;
  if (r === undefined) return mount(root, loading('Loading the menu'));
  if (!r || r.status !== 'active') return mount(root, empty('Menu not available', 'Check the link or scan the QR code again.'));
  if (state.platform?.maintenanceMode) return mount(root, empty('Back shortly', 'Menus are under maintenance. Please ask the staff.'));

  document.title = `${r.name} menu`;
  const accent = /^#[0-9a-f]{6}$/i.test(r.theme?.accent) ? r.theme.accent : '#0f5c4a';
  document.documentElement.style.setProperty('--accent', accent);
  document.documentElement.style.setProperty('--on-accent', onAccent(accent));
  document.documentElement.dataset.theme = r.theme?.mode === 'dark' ? 'dark' : 'light';

  const status = openStatus(r.openingHours);
  const search = h('input', { type: 'search', placeholder: 'Search dishes', 'aria-label': 'Search dishes', value: state.query });
  search.addEventListener('input', () => { state.query = search.value; renderList(); });
  const hadFocus = document.activeElement?.type === 'search';

  mount(root,
    h('header', { class: 'hero' },
      h('div', { class: 'hero-id' }, thumb(r.logoUrl, r.name, 'logo'),
        h('div', {}, h('h1', {}, r.name), r.description && h('p', {}, r.description))),
      status && h('details', { class: 'hours' },
        h('summary', {}, h('strong', {}, status.open ? 'Open now' : 'Closed'),
          h('span', {}, status.open ? ` until ${time12(status.until)}` : status.opensAt ? `, opens ${time12(status.opensAt)}` : ''),
          h('span', { class: 'see' }, 'All hours')),
        h('dl', {}, DAYS.map((d) => {
          const day = r.openingHours[d];
          return h('div', { class: d === status.today ? 'today' : '' }, h('dt', {}, DAY_NAMES[d]), h('dd', {}, !day || day.closed ? 'Closed' : `${time12(day.open)} – ${time12(day.close)}`));
        }))),
      r.address && h('p', { class: 'address' }, r.address),
      h('div', { class: 'contact' },
        r.phone && h('a', { href: `tel:${r.phone.replace(/[^\d+]/g, '')}` }, 'Call'),
        r.whatsapp && h('a', { href: `https://wa.me/${waNumber(r.whatsapp)}`, target: '_blank', rel: 'noopener' }, 'WhatsApp'),
        r.email && h('a', { href: `mailto:${r.email}` }, 'Email'),
        r.address && h('a', { href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.address)}`, target: '_blank', rel: 'noopener' }, 'Directions'))),
    state.platform?.announcement && h('p', { class: 'notice' }, state.platform.announcement),
    h('div', { class: 'tools' }, search, h('div', { id: 'chips' })),
    h('main', { id: 'menu-list' }),
    h('footer', {}, `Prices in Indian rupees. ${state.platform?.platformName ? `Menu by ${state.platform.platformName}.` : ''}`),
    h('div', { id: 'cart-bar', class: 'cart-bar' }));
  renderChips();
  renderList();
  renderCart();
  if (hadFocus) search.focus();
}

async function start() {
  renderPage();
  if (!rid) { state.restaurant = null; return renderPage(); }
  const api = await getApi();
  const unavailable = (e) => {
    if (String(e.code).includes('permission-denied')) { state.restaurant = null; renderPage(); }
    else mount(root, failed(e));
  };
  let subscribed = false;
  api.watchPlatform((p) => { state.platform = p; renderPage(); }, () => {});
  api.watchRestaurant(rid, (r) => {
    state.restaurant = r;
    renderPage();
    if (r?.status === 'active' && !subscribed) {
      subscribed = true;
      api.watchCategories(rid, (rows) => { state.categories = rows; renderChips(); renderList(); renderDetail(); }, unavailable);
      api.watchItems(rid, (rows) => {
        const first = !state.items;
        const lost = rows.filter((i) => cart[i.id] && !available(i));
        state.items = rows;
        lost.forEach((i) => { delete cart[i.id]; if (!first) toast(`${i.name} just went out of stock and was removed from your order.`, 'error'); });
        renderList(); renderDetail(); renderCart();
      }, unavailable);
    }
  }, unavailable);
  setInterval(() => { if (!openItem && !cartView && document.activeElement?.type !== 'search' && !document.querySelector('.hours[open]')) renderPage(); }, 60000);
}
start().catch((e) => mount(root, failed(e)));
