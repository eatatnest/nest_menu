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
let photoViewer = null; // { index, zoomed, view }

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

function flameIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M12.5 2c.3 2.5-.9 4.2-2.2 5.6-1.1 1.2-1.8 2.4-1.8 3.9 0 .9.4 1.7 1 2.2-.4-.8-.3-1.8.3-2.5.4-.5.9-.9 1.3-1.4.2 1.1.8 1.9 1.6 2.6.8.7 1.3 1.5 1.3 2.7 0 1.7-1.3 3.1-3 3.1-1.9 0-3.3-1.5-3.3-3.5 0-1.5.7-2.9 1.5-4.1-.3.1-.6.3-.9.5C6.5 12.1 5.5 14 5.5 16c0 3.6 2.9 6.5 6.5 6.5s6.5-2.9 6.5-6.5c0-2.8-1.4-5.1-3-7.1-1-1.2-2-2.7-2.2-4.6-.1-.8-.1-1.5-.8-2.3Z');
  svg.append(path);
  return h('span', { class: 'flame-badge', title: 'Popular', 'aria-label': 'Popular' }, svg);
}

function gridCard(item) {
  return h('li', { class: `showcase-card ${available(item) ? '' : 'out'}` },
    h('button', { class: 'showcase-open', type: 'button', onClick: () => showItem(item.id) },
      h('span', { class: 'showcase-media' },
        item.imageUrl
          ? h('img', { class: 'showcase-photo', src: item.imageUrl, alt: item.name, loading: 'lazy' })
          : h('span', { class: 'showcase-photo is-empty', 'aria-hidden': 'true' }),
        (item.isBestseller || item.isFeatured) && flameIcon(),
        !available(item) && h('span', { class: 'showcase-sold' }, 'Out of stock')),
      h('span', { class: 'showcase-title' }, item.name),
      h('span', { class: 'showcase-price' }, money(item.price))));
}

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

function showPhotoMenu(startIndex = 0) {
  const photos = state.restaurant?.menuPhotos || [];
  if (!photos.length) return;
  const view = dialog('Photo Menu', {
    className: 'sheet photo-viewer-dialog',
    onClose: () => { photoViewer = null; },
  });
  photoViewer = { index: Math.max(0, Math.min(startIndex, photos.length - 1)), zoomed: false, view };
  renderPhotoViewer();
}

function renderPhotoViewer() {
  if (!photoViewer) return;
  const photos = state.restaurant?.menuPhotos || [];
  if (!photos.length) return photoViewer.view.close();
  const idx = Math.max(0, Math.min(photoViewer.index, photos.length - 1));
  photoViewer.index = idx;
  const current = photos[idx];
  const stage = h('div', { class: `photo-viewer-stage ${photoViewer.zoomed ? 'is-zoomed' : ''}` },
    h('button', {
      type: 'button',
      class: 'photo-zoom-wrap',
      'aria-label': photoViewer.zoomed ? 'Zoom out menu photo' : 'Zoom in menu photo',
      onClick: () => { photoViewer.zoomed = !photoViewer.zoomed; renderPhotoViewer(); },
    }, h('img', { src: current.imageUrl, alt: current.title || `Menu page ${idx + 1}` })));

  mount(photoViewer.view.body,
    stage,
    h('div', { class: 'photo-viewer-bar' },
      h('div', { class: 'photo-viewer-meta' },
        h('strong', {}, current.title || `Page ${idx + 1}`),
        h('span', {}, `${idx + 1} / ${photos.length} · Tap photo to ${photoViewer.zoomed ? 'fit' : 'zoom'}`)),
      photos.length > 1 && h('div', { class: 'photo-viewer-nav' },
        h('button', {
          type: 'button',
          class: 'btn ghost',
          disabled: idx === 0,
          onClick: () => { photoViewer.index = idx - 1; photoViewer.zoomed = false; renderPhotoViewer(); },
        }, '← Prev'),
        h('button', {
          type: 'button',
          class: 'btn',
          disabled: idx === photos.length - 1,
          onClick: () => { photoViewer.index = idx + 1; photoViewer.zoomed = false; renderPhotoViewer(); },
        }, 'Next →'))));
}

function renderPhotoGallery() {
  const host = document.getElementById('photo-menu');
  if (!host) return;
  const photos = state.restaurant?.menuPhotos || [];
  host.hidden = !photos.length;
  if (!photos.length) return mount(host);
  mount(host,
    h('div', { class: 'photo-strip-head' },
      h('div', {},
        h('h2', {}, 'Photo Menu'),
        h('p', { class: 'category-subtitle' }, 'Tap any menu page to view full screen and zoom.')),
      h('button', { type: 'button', class: 'btn ghost photo-open-all', onClick: () => showPhotoMenu(0) }, `View all (${photos.length})`)),
    h('ul', { class: 'photo-strip' }, photos.map((p, i) =>
      h('li', {},
        h('button', { type: 'button', class: 'photo-strip-card', onClick: () => showPhotoMenu(i) },
          h('span', { class: 'photo-strip-media' },
            h('img', { src: p.imageUrl, alt: p.title || `Menu page ${i + 1}`, loading: 'lazy' }),
            h('span', { class: 'photo-page-pill' }, `${i + 1} / ${photos.length}`)),
          h('span', { class: 'photo-strip-title' }, p.title || `Page ${i + 1}`))))));
}

function renderHighlightsSlider() {
  const host = document.getElementById('highlights-slider');
  if (!host) return;
  const highlights = (state.items || []).filter((i) => i.isFeatured || i.isNewArrival || i.isBestseller);
  host.hidden = !highlights.length;
  if (!highlights.length) return mount(host);

  const track = h('ul', { class: 'highlights-track' }, highlights.map((item) => {
    const tag = item.isNewArrival ? 'New Update' : item.isFeatured ? 'Special Dish' : 'Combo / Offer';
    const tagClass = item.isNewArrival ? 'accent' : item.isFeatured ? 'gold' : 'veg';
    return h('li', { class: 'highlight-slide' },
      h('button', { type: 'button', class: 'highlight-open', onClick: () => showItem(item.id) },
        h('span', { class: 'highlight-media' },
          item.imageUrl
            ? h('img', { src: item.imageUrl, alt: item.name, loading: 'lazy' })
            : h('span', { class: 'highlight-empty', 'aria-hidden': 'true' }, item.name.trim().charAt(0).toUpperCase()),
          h('span', { class: `badge ${tagClass} highlight-tag` }, tag)),
        h('span', { class: 'highlight-body' },
          h('strong', { class: 'highlight-title' }, item.name),
          item.description && h('span', { class: 'highlight-desc' }, item.description),
          h('span', { class: 'highlight-foot' },
            h('span', { class: 'highlight-price' }, money(item.price)),
            h('span', { class: 'highlight-cta' }, available(item) ? 'View →' : 'Out of stock')))));
  }));

  const scrollByCard = (dir) => {
    const step = Math.max(240, track.clientWidth * 0.78);
    track.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  mount(host,
    h('div', { class: 'highlights-head' },
      h('div', {},
        h('h2', {}, 'Offers, Combos & Specials'),
        h('p', { class: 'category-subtitle' }, 'New updates and chef specials')),
      highlights.length > 1 && h('div', { class: 'highlights-nav' },
        h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'Previous slide', onClick: () => scrollByCard(-1) }, '←'),
        h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'Next slide', onClick: () => scrollByCard(1) }, '→'))),
    track);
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
  const hasPhotoMenu = Boolean(state.restaurant?.menuPhotos?.length);
  if (!groups.length) {
    if (!state.items.length && hasPhotoMenu) return mount(list);
    return mount(list, state.items.length
      ? empty('No dishes match', 'Try another word or clear the filters.')
      : empty('Menu coming soon', 'This restaurant has not added any dishes yet.'));
  }
  const focused = document.activeElement?.getAttribute?.('aria-label');
  mount(list, groups.map(({ category, items }) => {
    const isGrid = category.layout === 'grid';
    const ordered = isGrid
      ? [...items].sort((a, b) => Number(!!(b.isBestseller || b.isFeatured)) - Number(!!(a.isBestseller || a.isFeatured)))
      : items;
    return h('section', { class: isGrid ? 'menu-section showcase-section' : 'menu-section' },
      h('h2', {}, category.imageUrl && thumb(category.imageUrl, '', 'category-photo'), category.name),
      category.subtitle && h('p', { class: 'category-subtitle' }, category.subtitle),
      isGrid
        ? h('ul', { class: 'showcase-grid' }, ordered.map((i) => gridCard(i)))
        : h('ul', { class: 'dishes' }, ordered.map((i) => card(i, category.name))));
  }));
  if (focused) list.querySelector(`[aria-label="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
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
        r.menuPhotos?.length ? h('button', { type: 'button', class: 'contact-pill', onClick: () => showPhotoMenu(0) }, `Photo Menu (${r.menuPhotos.length})`) : null,
        r.phone && h('a', { href: `tel:${r.phone.replace(/[^\d+]/g, '')}` }, 'Call'),
        r.whatsapp && h('a', { href: `https://wa.me/${waNumber(r.whatsapp)}`, target: '_blank', rel: 'noopener' }, 'WhatsApp'),
        r.email && h('a', { href: `mailto:${r.email}` }, 'Email'),
        r.address && h('a', { href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.address)}`, target: '_blank', rel: 'noopener' }, 'Directions'))),
    state.platform?.announcement && h('p', { class: 'notice' }, state.platform.announcement),
    h('section', { id: 'photo-menu', class: 'photo-menu-section', hidden: true }),
    h('section', { id: 'highlights-slider', class: 'highlights-section', hidden: true }),
    h('div', { class: 'tools' }, search),
    h('main', { id: 'menu-list' }),
    h('footer', {}, `Prices in Indian rupees. ${state.platform?.platformName ? `Menu by ${state.platform.platformName}.` : ''}`),
    h('div', { id: 'cart-bar', class: 'cart-bar' }));
  renderPhotoGallery();
  renderHighlightsSlider();
  renderList();
  renderCart();
  renderPhotoViewer();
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
      api.watchCategories(rid, (rows) => { state.categories = rows; renderList(); renderDetail(); }, unavailable);
      api.watchItems(rid, (rows) => {
        const first = !state.items;
        const lost = rows.filter((i) => cart[i.id] && !available(i));
        state.items = rows;
        lost.forEach((i) => { delete cart[i.id]; if (!first) toast(`${i.name} just went out of stock and was removed from your order.`, 'error'); });
        renderHighlightsSlider(); renderList(); renderDetail(); renderCart();
      }, unavailable);
    }
  }, unavailable);
  setInterval(() => { if (!openItem && !cartView && document.activeElement?.type !== 'search' && !document.querySelector('.hours[open]')) renderPage(); }, 60000);
}
start().catch((e) => mount(root, failed(e)));
