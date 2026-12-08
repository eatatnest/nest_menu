import '../css/base.css';
import '../css/home.css';
import { h, mount } from './ui/dom.js';
import { dialog, toast } from './ui/components.js';
import { waNumber } from './lib/format.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const BAG_KEY = 'qahwa-home-bag';

function svgEl(tag, attrs = {}, children = []) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) el.setAttribute(k, String(v));
  }
  for (const c of children) el.append(c);
  return el;
}

const CATEGORIES = [
  { id: 'loaded-fries', label: 'LOADED FRIES', defaultIndex: 1 },
  { id: 'shakes', label: 'SHAKES', defaultIndex: 1 },
  { id: 'mojito', label: 'MOJITO & FIZZ', defaultIndex: 0 },
  { id: 'rolls-burger', label: 'ROLLS & BURGER', defaultIndex: 0 },
];

const MENU_ITEMS = {
  'loaded-fries': [
    { id: 'lf-lays', name: 'Lays Loaded', price: 60, image: '/images/croissant.svg', desc: 'Crispy Lays topped with signature Nest sauces.' },
    { id: 'lf-cheese', name: 'Cheese Inferno Fries', price: 180, image: '/images/croissant.svg', desc: 'Molten cheese and fiery peri-peri loaded fries.' },
    { id: 'lf-chicken', name: 'Extra Chicken Fries', price: 150, image: '/images/croissant.svg', desc: 'Loaded fries piled high with crispy seasoned chicken.' },
    { id: 'lf-peri', name: 'Peri-Peri Loaded Fries', price: 140, image: '/images/croissant.svg', desc: 'Tangy peri-peri fries with signature cheese sauce.' },
  ],
  shakes: [
    { id: 'sh-coffee', name: 'Cold Coffee', price: 80, image: '/images/latte-bottle.png', desc: 'Smooth iced coffee shake blended chilled.' },
    { id: 'sh-boost', name: 'Cold Boost', price: 80, image: '/images/caramel-frappuccino.svg', desc: 'Chilled malted chocolate Boost shake topped with cream.' },
    { id: 'sh-mocha', name: 'Chikku & Mocha', price: 80, image: '/images/mocha-bottle.png', desc: 'Thick creamy shake served chilled.' },
    { id: 'sh-mango', name: 'Mango Shake', price: 80, image: '/images/matcha-frappe.svg', desc: 'Thick Alphonso mango milkshake.' },
  ],
  mojito: [
    { id: 'mj-lemon', name: 'Lemon Mint Mojito', price: 80, image: '/images/matcha-frappe.svg', desc: 'Classic lemon and garden mint sparkling mojito.' },
    { id: 'mj-lime', name: 'Fresh Lime', price: 25, image: '/images/masala-chai.svg', desc: 'Classic chilled fresh lime.' },
    { id: 'mj-blue', name: 'Blue Curaçao Mojito', price: 80, image: '/images/matcha-frappe.svg', desc: 'Sparkling mint & blue curaçao mojito.' },
    { id: 'mj-soda', name: 'Lime Soda', price: 25, image: '/images/masala-chai.svg', desc: 'Sparkling fresh lime soda.' },
  ],
  'rolls-burger': [
    { id: 'rb-zinger', name: 'Zinger Roll', price: 120, image: '/images/croissant.svg', desc: 'Crispy zinger fillet wrapped in soft flatbread.' },
    { id: 'rb-platter', name: 'Nest Special Platter', price: 209, image: '/images/croissant.svg', desc: '2 Fried Momos, 2 Nuggets, 2 Crispy Crabs, 1 Mini Burger, Fries, Dip & 2 Tea / 1 Lime.' },
    { id: 'rb-burger', name: 'Zinger Cheesy Burger', price: 120, image: '/images/croissant.svg', desc: 'Melted cheese slice over crispy zinger fillet.' },
    { id: 'rb-momos', name: 'Fried Momos (5 pcs)', price: 100, image: '/images/croissant.svg', desc: 'Crispy golden fried momos served with spicy dip.' },
  ],
};

const ALL_ITEMS = Object.values(MENU_ITEMS).flat();
const usd = (n) => `₹${Number(n)}`;

let bag = {};
try { bag = JSON.parse(sessionStorage.getItem(BAG_KEY)) || {}; } catch { /* ignore */ }

const state = {
  category: 'shakes',
  index: 1,
};

let activeDetail = null;
let activeBag = null;

function saveBag() {
  try { sessionStorage.setItem(BAG_KEY, JSON.stringify(bag)); } catch { /* ignore */ }
}

function bagCount() {
  return Object.values(bag).reduce((s, q) => s + q, 0);
}

function setBagQty(id, qty) {
  if (qty > 0) bag[id] = Math.min(qty, 25);
  else delete bag[id];
  saveBag();
  updateBagBadge();
  renderDetailSheet();
  renderBagSheet();
}

function cupBrandIcon() {
  return svgEl('svg', { viewBox: '0 0 24 24', class: 'brand-cup', fill: 'none', 'aria-hidden': 'true' }, [
    svgEl('path', { d: 'M5 8h14l-1.4 10.2A2 2 0 0 1 15.6 20H8.4a2 2 0 0 1-2-1.8L5 8Z', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linejoin': 'round' }),
    svgEl('path', { d: 'M4 8h16M7 8l1-2.5A1.5 1.5 0 0 1 9.4 4.5h5.2A1.5 1.5 0 0 1 16 5.5L17 8', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round' }),
    svgEl('circle', { cx: '12', cy: '13.5', r: '2.2', stroke: 'currentColor', 'stroke-width': '1.4' }),
  ]);
}

function bagIcon() {
  return svgEl('svg', { viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' }, [
    svgEl('path', { d: 'M6.5 9h11l1 10.2A1.8 1.8 0 0 1 16.7 21H7.3a1.8 1.8 0 0 1-1.8-1.8L6.5 9Z', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linejoin': 'round' }),
    svgEl('path', { d: 'M9 9V7a3 3 0 0 1 6 0v2', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round' }),
    svgEl('path', { d: 'M9 13h6', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round' }),
  ]);
}

function categoryIcon(id) {
  if (id === 'loaded-fries') {
    return svgEl('svg', { viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': 'true' }, [
      svgEl('rect', { x: '9', y: '10', width: '18', height: '5', rx: '2.5', fill: '#E79654' }),
      svgEl('rect', { x: '8', y: '16.5', width: '20', height: '5', rx: '2.5', fill: '#F1B27A' }),
      svgEl('rect', { x: '9.5', y: '23', width: '17', height: '5', rx: '2.5', fill: '#D97E3B' }),
      svgEl('path', { d: 'M13 7c0-1.5 1.5-2 1.5-3.2M18 7c0-1.5 1.5-2 1.5-3.2M23 7c0-1.5 1.5-2 1.5-3.2', stroke: '#D97E3B', 'stroke-width': '1.6', 'stroke-linecap': 'round' }),
    ]);
  }
  if (id === 'shakes') {
    return svgEl('svg', { viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': 'true' }, [
      svgEl('path', { d: 'M19.5 6.5L22.5 12', stroke: '#D88440', 'stroke-width': '2', 'stroke-linecap': 'round' }),
      svgEl('path', { d: 'M11 12.5h14l-1.8 16a2 2 0 0 1-2 1.8h-6.4a2 2 0 0 1-2-1.8L11 12.5Z', fill: '#F4C697' }),
      svgEl('path', { d: 'M11.6 17h12.8l-1.1 10.5H12.7L11.6 17Z', fill: '#DF8B49' }),
      svgEl('rect', { x: '10', y: '10.5', width: '16', height: '3', rx: '1.5', fill: '#E8A569' }),
    ]);
  }
  if (id === 'mojito') {
    return svgEl('svg', { viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': 'true' }, [
      svgEl('path', { d: 'M24.5 16.5h2.2a2.8 2.8 0 0 1 0 5.6h-2.5', stroke: '#DF8E4E', 'stroke-width': '2', 'stroke-linecap': 'round' }),
      svgEl('path', { d: 'M8.5 14h16.5v5.8a8.25 8.25 0 0 1-16.5 0V14Z', fill: '#F0AF74' }),
      svgEl('ellipse', { cx: '16.75', cy: '14', rx: '8.25', ry: '2.4', fill: '#CC7636' }),
      svgEl('path', { d: 'M14 9.5c0-1.4 1.4-1.8 1.4-3M18.5 9.5c0-1.4 1.4-1.8 1.4-3', stroke: '#DF8E4E', 'stroke-width': '1.6', 'stroke-linecap': 'round' }),
    ]);
  }
  return svgEl('svg', { viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': 'true' }, [
    svgEl('path', { d: 'M11.5 19h13l-1.4 9.2a1.8 1.8 0 0 1-1.8 1.5h-6.6a1.8 1.8 0 0 1-1.8-1.5L11.5 19Z', fill: '#D97E3B' }),
    svgEl('path', { d: 'M10 17.8c0-2.4 2-4 4.2-3.8 1-2.5 4.8-3.8 6.6-2 1.8 1.2 4.8 1.8 5.2 4.8.2 1.8-1.2 2.8-3 2.8H12.2c-1.4 0-2.2-.8-2.2-1.8Z', fill: '#F2B880' }),
    svgEl('circle', { cx: '18', cy: '10', r: '1.8', fill: '#C86426' }),
  ]);
}

function domeBackgroundSvg() {
  const grad = svgEl('linearGradient', { id: 'qahwaDomeGrad', x1: '0.5', y1: '0', x2: '0.5', y2: '1' }, [
    svgEl('stop', { offset: '0%', 'stop-color': '#23865C' }),
    svgEl('stop', { offset: '55%', 'stop-color': '#1B7951' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#146946' }),
  ]);
  const defs = svgEl('defs', {}, [grad]);
  // Smooth arch dome across width 390, height 600 + subtle champagne gold accent arc kissing upper-left edge
  const dome = svgEl('path', {
    d: 'M -10 86 Q 195 -40 400 86 L 400 620 L -10 620 Z',
    fill: 'url(#qahwaDomeGrad)',
  });
  const goldArc = svgEl('path', {
    d: 'M 42 56 Q 112 24 172 22',
    stroke: '#CBB684',
    'stroke-width': '3.5',
    'stroke-linecap': 'round',
    fill: 'none',
    opacity: '0.92',
  });
  return svgEl('svg', {
    class: 'dome-svg-bg',
    viewBox: '0 0 390 600',
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
  }, [defs, dome, goldArc]);
}

function currentList() {
  return MENU_ITEMS[state.category] || MENU_ITEMS.drinks;
}

function wrapIndex(idx, len) {
  return ((idx % len) + len) % len;
}

function setSlide(nextIdx) {
  const list = currentList();
  state.index = wrapIndex(nextIdx, list.length);
  updateCarousel();
}

function selectCategory(catId) {
  if (state.category === catId) return;
  state.category = catId;
  const cat = CATEGORIES.find((c) => c.id === catId);
  state.index = cat?.defaultIndex ?? 0;
  renderCategories();
  renderCarousel();
}

function updateBagBadge() {
  const dot = document.getElementById('bag-dot');
  if (!dot) return;
  const count = bagCount();
  dot.textContent = count > 0 ? String(count) : '';
  dot.classList.toggle('has-count', count > 0);
}

function openItemSheet(item) {
  const view = dialog('Drink details', {
    className: 'sheet qahwa-sheet',
    onClose: () => { activeDetail = null; },
  });
  activeDetail = { item, view };
  renderDetailSheet();
}

function renderDetailSheet() {
  if (!activeDetail) return;
  const { item, view } = activeDetail;
  const qty = bag[item.id] || 0;
  const catLabel = CATEGORIES.find((c) => c.id === state.category)?.label || 'FEATURED';

  mount(view.body,
    h('div', { class: 'sheet-hero' },
      h('div', { class: 'sheet-thumb' }, h('img', { src: item.image, alt: item.name })),
      h('div', { class: 'sheet-meta' },
        h('span', { class: 'badge accent' }, catLabel),
        h('h3', {}, item.name),
        h('p', { class: 'sheet-price' }, usd(item.price)))),
    h('p', { class: 'sheet-desc' }, item.desc),
    h('div', { class: 'sheet-actions' },
      qty === 0
        ? h('button', {
            type: 'button',
            class: 'btn',
            onClick: () => {
              setBagQty(item.id, 1);
              toast(`${item.name} added to bag`);
            },
          }, 'Add to bag')
        : h('div', { class: 'sheet-stepper' },
            h('button', { type: 'button', 'aria-label': 'Decrease quantity', onClick: () => setBagQty(item.id, qty - 1) }, '−'),
            h('span', {}, String(qty)),
            h('button', { type: 'button', 'aria-label': 'Increase quantity', onClick: () => setBagQty(item.id, qty + 1) }, '+')),
      h('a', { class: 'btn ghost', href: '/m/eat-at-nest' }, 'Full Digital Menu')));
}

function openBagSheet(focusNav = false) {
  const view = dialog(focusNav ? 'Qahwa Space Menu' : 'Your Bag', {
    className: 'sheet qahwa-sheet',
    onClose: () => { activeBag = null; },
  });
  activeBag = { view };
  renderBagSheet();
}

function renderBagSheet() {
  if (!activeBag) return;
  const lines = Object.entries(bag)
    .map(([id, qty]) => ({ item: ALL_ITEMS.find((i) => i.id === id), qty }))
    .filter((l) => l.item && l.qty > 0);
  const total = lines.reduce((sum, l) => sum + l.item.price * l.qty, 0);

  const note = h('input', {
    type: 'text',
    maxlength: 80,
    placeholder: 'Table number or pickup name',
    'aria-label': 'Table number or pickup name',
  });

  const bagSection = lines.length
    ? [
        h('ul', { class: 'bag-list' }, lines.map(({ item, qty }) =>
          h('li', {},
            h('div', {}, h('strong', {}, item.name), h('small', {}, `${usd(item.price)} each`)),
            h('div', { class: 'sheet-stepper' },
              h('button', { type: 'button', 'aria-label': `Remove one ${item.name}`, onClick: () => setBagQty(item.id, qty - 1) }, '−'),
              h('span', {}, String(qty)),
              h('button', { type: 'button', 'aria-label': `Add one ${item.name}`, onClick: () => setBagQty(item.id, qty + 1) }, '+'))))),
        h('div', { class: 'bag-total' }, h('span', {}, 'Total'), h('span', {}, usd(total))),
        note,
        h('button', {
          type: 'button',
          class: 'btn full',
          onClick: () => {
            const summary = [
              'Qahwa Space Order',
              ...lines.map((l) => `${l.qty}x ${l.item.name} (${usd(l.item.price * l.qty)})`),
              `Total: ${usd(total)}`,
              note.value.trim() && `Guest / Table: ${note.value.trim()}`,
            ].filter(Boolean).join('\n');
            window.open(`https://wa.me/${waNumber('9495201401')}?text=${encodeURIComponent(summary)}`, '_blank', 'noopener');
            toast('Order ready in WhatsApp');
          },
        }, 'Send order on WhatsApp'),
      ]
    : [
        h('p', { class: 'hint' }, 'Your bag is empty. Tap any featured drink on the home screen to add it.'),
      ];

  mount(activeBag.view.body,
    ...bagSection,
    h('div', { class: 'quick-nav' },
      h('p', { class: 'quick-nav-label' }, 'Explore Smart Digital Menu'),
      h('a', { href: '/m/eat-at-nest' }, h('span', {}, 'eat@nest — Full QR & Photo Menu'), h('span', {}, '→')),
      h('a', { href: '/m/spice-garden' }, h('span', {}, 'Spice Garden — Demo Menu'), h('span', {}, '→')),
      h('a', { href: '/login' }, h('span', {}, 'Restaurant Staff Sign In'), h('span', {}, '→'))));
}

function renderCategories() {
  const row = document.getElementById('cat-arc');
  if (!row) return;
  mount(row, CATEGORIES.map((cat, slot) =>
    h('button', {
      type: 'button',
      class: 'cat-pill',
      'data-slot': String(slot),
      'aria-pressed': String(state.category === cat.id),
      onClick: () => selectCategory(cat.id),
    },
    h('span', { class: 'cat-circle' }, categoryIcon(cat.id)),
    h('span', { class: 'cat-label' }, cat.label))));
}

function slideClass(idx, active, len) {
  if (idx === active) return 'pos-center';
  if (idx === wrapIndex(active - 1, len)) return 'pos-prev';
  if (idx === wrapIndex(active + 1, len)) return 'pos-next';
  const diff = wrapIndex(idx - active, len);
  return diff <= len / 2 ? 'pos-hidden-right' : 'pos-hidden-left';
}

function renderCarousel() {
  const track = document.getElementById('carousel-track');
  const dots = document.getElementById('carousel-dots');
  if (!track || !dots) return;
  const list = currentList();

  mount(track, list.map((item, idx) =>
    h('button', {
      type: 'button',
      class: `slide-card ${slideClass(idx, state.index, list.length)}`,
      'data-index': String(idx),
      'aria-label': `${item.name}, ${usd(item.price)}`,
      onClick: () => {
        if (idx === state.index) openItemSheet(item);
        else setSlide(idx);
      },
    },
    h('span', { class: 'slide-halo', 'aria-hidden': 'true' }),
    h('img', { class: 'slide-img', src: item.image, alt: item.name, draggable: 'false' }))));

  mount(dots, list.map((item, idx) =>
    h('button', {
      type: 'button',
      class: 'dot-btn',
      'aria-label': `Show ${item.name}`,
      'aria-current': idx === state.index ? 'true' : 'false',
      onClick: () => setSlide(idx),
    })));

  renderCaption();
}

function updateCarousel() {
  const track = document.getElementById('carousel-track');
  const dots = document.getElementById('carousel-dots');
  if (!track || !dots) return;
  const list = currentList();
  const cards = track.querySelectorAll('.slide-card');
  cards.forEach((el, idx) => {
    el.className = `slide-card ${slideClass(idx, state.index, list.length)}`;
  });
  dots.querySelectorAll('.dot-btn').forEach((btn, idx) => {
    btn.setAttribute('aria-current', idx === state.index ? 'true' : 'false');
  });
  renderCaption();
}

function renderCaption() {
  const cap = document.getElementById('slide-caption');
  if (!cap) return;
  const item = currentList()[state.index];
  if (!item) return;
  mount(cap,
    h('button', {
      type: 'button',
      class: 'slide-title-btn',
      onClick: () => openItemSheet(item),
    },
    h('span', { class: 'slide-title' }, item.name),
    h('span', { class: 'slide-price' }, usd(item.price))));
}

function attachSwipe(stage) {
  let startX = null;
  let startY = null;
  stage.addEventListener('pointerdown', (e) => {
    startX = e.clientX;
    startY = e.clientY;
  });
  stage.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    startX = startY = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      setSlide(state.index + (dx < 0 ? 1 : -1));
    }
  });
  stage.addEventListener('pointercancel', () => { startX = startY = null; });
}

function renderHome() {
  const root = document.getElementById('app');
  if (!root) return;

  const stage = h('div', { class: 'carousel-stage' },
    h('div', { id: 'carousel-track', class: 'carousel-track' }),
    h('div', { id: 'slide-caption', class: 'slide-caption' }),
    h('div', { id: 'carousel-dots', class: 'carousel-dots', role: 'tablist', 'aria-label': 'Featured items' }));
  attachSwipe(stage);

  mount(root,
    h('div', { class: 'home-shell' },
      h('main', { class: 'qahwa-frame' },
        h('header', { class: 'qahwa-header' },
          h('button', {
            type: 'button',
            class: 'brand-btn',
            'aria-label': 'Qahwa Space menu links',
            onClick: () => openBagSheet(true),
          },
          cupBrandIcon(),
          h('span', { class: 'brand-text' },
            h('span', { class: 'brand-name' }, 'Qahwa'),
            h('span', { class: 'brand-sub' }, 'Space'))),
          h('button', {
            type: 'button',
            class: 'bag-btn',
            'aria-label': 'Open order bag and menu links',
            onClick: () => openBagSheet(false),
          },
          bagIcon(),
          h('span', { id: 'bag-dot', class: 'bag-dot' }))),
        h('section', { class: 'qahwa-hero' },
          h('h1', {}, 'Smooth Out', h('br'), 'Your Everyday')),
        h('section', { class: 'qahwa-dome', 'aria-label': 'Menu showcase' },
          domeBackgroundSvg(),
          h('nav', { id: 'cat-arc', class: 'cat-arc', 'aria-label': 'Drink and bakery categories' }),
          stage)),
      h('nav', { class: 'desktop-links', 'aria-label': 'Quick links' },
        h('a', { href: '/m/eat-at-nest' }, 'eat@nest Menu'),
        h('a', { href: '/m/spice-garden' }, 'Spice Garden'),
        h('a', { href: '/login' }, 'Staff Sign In'))));

  renderCategories();
  renderCarousel();
  updateBagBadge();
}

window.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowLeft') setSlide(state.index - 1);
  if (e.key === 'ArrowRight') setSlide(state.index + 1);
});

renderHome();
