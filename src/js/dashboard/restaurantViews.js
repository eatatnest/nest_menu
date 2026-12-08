// Screens for one restaurant. Used by its manager, and by the Super Admin
// when working inside any restaurant.
import QRCode from 'qrcode';
import { h, mount } from '../ui/dom.js';
import { empty, failed, dialog, formDialog, buildForm, confirmDialog, badge, switchControl, thumb, run, toast } from '../ui/components.js';
import { compress, withImage } from '../ui/image.js';
import { live, pageHead, stats, table } from './shell.js';
import { STOCK } from '../data/api.js';
import { money, dateTime, DAYS, DAY_NAMES, defaultHours } from '../lib/format.js';
import * as v from '../lib/validate.js';

const FOOD = [['veg', 'Veg'], ['nonveg', 'Non-veg'], ['vegan', 'Vegan']];
const foodLabel = Object.fromEntries(FOOD);
const stockLabel = (s) => (s === STOCK.IN ? 'In stock' : 'Out of stock');
const menuUrl = (rid) => `${location.origin}/m/${rid}`;
const stockSwitch = (api, item) =>
  h('div', { class: 'stock-cell' },
    switchControl(item.stockStatus === STOCK.IN, `${item.name} in stock`, (on) => run(() => api.setStock(item, on ? STOCK.IN : STOCK.OUT), `${item.name}: ${on ? 'in stock' : 'out of stock'}`)),
    h('span', { class: item.stockStatus === STOCK.IN ? 'in' : 'sold' }, stockLabel(item.stockStatus)));

const data = (api, rid) => ({
  items: (n, e) => api.watchItems(rid, n, e),
  categories: (n, e) => api.watchCategories(rid, n, e),
});

export function overview(el, ctx, rid, base) {
  const { api } = ctx;
  const body = h('div');
  mount(el, pageHead('Overview',
    h('a', { class: 'btn ghost', href: `${base}/photo-menu` }, 'Upload photo menu'),
    h('a', { class: 'btn ghost', href: `/m/${rid}`, target: '_blank' }, 'View customer menu')), body);
  live(ctx, body, { ...data(api, rid), restaurant: (n, e) => api.watchRestaurant(rid, n, e) }, ({ items, categories, restaurant }) => {
    if (!restaurant) return mount(body, empty('Restaurant not found'));
    const recent = [...items].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
    const names = Object.fromEntries(categories.map((c) => [c.id, c.name]));
    mount(body,
      restaurant.status !== 'active' && h('p', { class: 'notice' }, 'This restaurant is deactivated. Customers cannot see the menu.'),
      stats([
        ['Menu items', items.length],
        ['Available', items.filter((i) => i.stockStatus === STOCK.IN).length],
        ['Out of stock', items.filter((i) => i.stockStatus === STOCK.OUT).length],
        ['Categories', categories.length],
      ]),
      h('h2', {}, 'Recently updated'),
      recent.length
        ? table(['Item', 'Category', 'Price', 'Stock', 'Updated'], recent.map((i) => [i.name, names[i.categoryId] || '—', money(i.price), stockSwitch(api, i), dateTime(i.updatedAt)]))
        : empty('No items yet', 'Create a category, then add your first dish.', h('a', { class: 'btn', href: `${base}/categories` }, 'Add a category')));
  });
}

export function items(el, ctx, rid, base) {
  const { api } = ctx;
  let current = { items: [], categories: [] };
  const filter = { q: '', category: '' };

  const edit = (item) => {
    if (!current.categories.length) return toast('Create a category first.', 'error');
    formDialog(item ? 'Edit item' : 'Add item', [
      { name: 'name', label: 'Food name', value: item?.name, validate: v.required('the food name'), wide: true },
      { name: 'image', label: 'Food photo', type: 'image', value: item?.imageUrl, hint: 'JPG, PNG or WebP. Resized automatically.', wide: true },
      { name: 'description', label: 'Description', type: 'textarea', value: item?.description, validate: v.maxLen(600), wide: true },
      { name: 'price', label: 'Price (₹)', value: item?.price, inputmode: 'decimal', validate: v.price },
      { name: 'categoryId', label: 'Category', type: 'select', value: item?.categoryId || filter.category || current.categories[0].id, options: current.categories.map((c) => [c.id, c.name]) },
      { name: 'foodType', label: 'Food type', type: 'select', value: item?.foodType || 'veg', options: FOOD },
      { name: 'stockStatus', label: 'Stock status', type: 'select', value: item?.stockStatus || STOCK.IN, options: [[STOCK.IN, 'In stock'], [STOCK.OUT, 'Out of stock']] },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox', value: item?.isFeatured },
      { name: 'isBestseller', label: 'Bestseller', type: 'checkbox', value: item?.isBestseller },
      { name: 'isNewArrival', label: 'New arrival', type: 'checkbox', value: item?.isNewArrival },
    ], {
      submitLabel: item ? 'Update item' : 'Save item',
      success: item ? 'Item updated' : 'Item added',
      onSubmit: (values) => withImage(api, rid, 'items', values.image, item?.imageUrl, (imageUrl) => api.saveItem(rid, item, { ...values, imageUrl })),
    });
  };

  const list = h('div');
  const search = h('input', { type: 'search', placeholder: 'Search items', 'aria-label': 'Search items' });
  const select = h('select', { 'aria-label': 'Filter by category' });
  const draw = () => {
    const names = Object.fromEntries(current.categories.map((c) => [c.id, c.name]));
    mount(select, h('option', { value: '' }, 'All categories'), current.categories.map((c) => h('option', { value: c.id }, c.name)));
    select.value = filter.category;
    const shown = current.items.filter((i) => (!filter.category || i.categoryId === filter.category) && i.name.toLowerCase().includes(filter.q));
    if (!current.items.length) return mount(list, empty('No items yet', current.categories.length ? 'Add your first dish.' : 'Create a category first.',
      current.categories.length ? h('button', { class: 'btn', type: 'button', onClick: () => edit() }, 'Add item') : h('a', { class: 'btn', href: `${base}/categories` }, 'Add a category')));
    if (!shown.length) return mount(list, empty('No items match', 'Change the search or category.'));
    mount(list, table(['Item', 'Category', 'Price', 'Stock', 'Actions'], shown.map((i) => [
      h('div', { class: 'item-cell' }, thumb(i.imageUrl, i.name), h('div', {}, h('strong', {}, i.name),
        h('div', { class: 'tags' }, badge(foodLabel[i.foodType], i.foodType), i.isBestseller && badge('Bestseller', 'gold'), i.isNewArrival && badge('New', 'accent'), i.isFeatured && badge('Featured')))),
      names[i.categoryId] || '—',
      money(i.price),
      stockSwitch(api, i),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn ghost', type: 'button', onClick: () => edit(i) }, 'Edit'),
        h('button', { class: 'btn ghost danger-text', type: 'button', onClick: () => confirmDialog('Delete item', `Delete "${i.name}" from the menu? This cannot be undone.`, 'Delete item', () => api.deleteItem(i), 'Item deleted') }, 'Delete')),
    ])));
  };
  search.addEventListener('input', () => { filter.q = search.value.trim().toLowerCase(); draw(); });
  select.addEventListener('change', () => { filter.category = select.value; draw(); });
  mount(el, pageHead('Menu items', h('button', { class: 'btn', type: 'button', onClick: () => edit() }, 'Add item')),
    h('div', { class: 'filters' }, search, select), list);
  live(ctx, list, data(api, rid), (next) => { current = next; draw(); });
}

export function stock(el, ctx, rid) {
  const { api } = ctx;
  const current = h('div');
  const history = h('div');
  mount(el, pageHead('Stock'), current, h('h2', {}, 'Stock change history'), history);
  live(ctx, current, data(api, rid), ({ items: rows }) => {
    if (!rows.length) return mount(current, empty('No items yet', 'Items appear here once added.'));
    const sorted = [...rows].sort((a, b) => (a.stockStatus === b.stockStatus ? a.name.localeCompare(b.name) : a.stockStatus === STOCK.OUT ? -1 : 1));
    mount(current, h('ul', { class: 'stock-grid' }, sorted.map((i) => h('li', {}, h('strong', {}, i.name), stockSwitch(api, i)))));
  });
  live(ctx, history, { logs: (n, e) => api.watchLogs({ restaurantId: rid, action: 'stock_change', limit: 50 }, n, e) }, ({ logs }) => {
    if (!logs.length) return mount(history, empty('No changes yet', 'Each stock change is recorded with the time and who made it.'));
    mount(history, table(['Date and time', 'Item', 'From', 'To', 'Changed by'],
      logs.map((l) => [dateTime(l.timestamp), l.itemName, stockLabel(l.oldValue), stockLabel(l.newValue), l.userName])));
  });
}

export function categories(el, ctx, rid) {
  const { api } = ctx;
  let current = { items: [], categories: [] };
  const edit = (category) =>
    formDialog(category ? 'Edit category' : 'Add category', [
      { name: 'name', label: 'Category name', value: category?.name, validate: v.required('a category name', 50), wide: true },
      { name: 'subtitle', label: 'Subtitle (optional)', value: category?.subtitle, validate: v.maxLen(120), wide: true },
      { name: 'layout', label: 'Menu layout', type: 'select', value: category?.layout || 'list', options: [['list', 'Standard list'], ['grid', 'Card grid (2-column showcase)']], wide: true },
      { name: 'image', label: 'Category image (optional)', type: 'image', value: category?.imageUrl, wide: true },
      { name: 'status', label: 'Visibility', type: 'select', value: category?.status || 'active', options: [['active', 'Shown on menu'], ['hidden', 'Hidden']], wide: true },
    ], {
      success: category ? 'Category updated' : 'Category added',
      onSubmit: (values) => withImage(api, rid, 'categories', values.image, category?.imageUrl,
        (imageUrl) => api.saveCategory(rid, category, { ...values, imageUrl, displayOrder: current.categories.reduce((m, c) => Math.max(m, c.displayOrder + 1), 0) }), 400),
    });
  const move = (index, step) => {
    const next = [...current.categories];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    run(() => api.reorderCategories(next), 'Order saved');
  };
  const list = h('div');
  mount(el, pageHead('Categories', h('button', { class: 'btn', type: 'button', onClick: () => edit() }, 'Add category')), list);
  live(ctx, list, data(api, rid), (nextData) => {
    current = nextData;
    if (!current.categories.length) return mount(list, empty('No categories yet', 'Categories group your menu, such as Starters or Drinks.'));
    mount(list, h('ol', { class: 'category-list' }, current.categories.map((c, i) => h('li', {},
      thumb(c.imageUrl, c.name),
      h('div', { class: 'grow' }, h('strong', {}, c.name), h('span', {}, `${current.items.filter((x) => x.categoryId === c.id).length} items${c.layout === 'grid' ? ', card grid' : ''}${c.status === 'hidden' ? ', hidden' : ''}`)),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn ghost', type: 'button', 'aria-label': `Move ${c.name} up`, disabled: i === 0, onClick: () => move(i, -1) }, '↑'),
        h('button', { class: 'btn ghost', type: 'button', 'aria-label': `Move ${c.name} down`, disabled: i === current.categories.length - 1, onClick: () => move(i, 1) }, '↓'),
        h('button', { class: 'btn ghost', type: 'button', onClick: () => edit(c) }, 'Edit'),
        h('button', { class: 'btn ghost danger-text', type: 'button', onClick: () => confirmDialog('Delete category', `Delete "${c.name}"?`, 'Delete category', () => api.deleteCategory(c), 'Category deleted') }, 'Delete'))))));
  });
}

export function restaurantFields(r) {
  const hours = r?.openingHours || defaultHours();
  return [
    { name: 'name', label: 'Restaurant name', value: r?.name, validate: v.required('the restaurant name'), wide: true },
    { name: 'logo', label: 'Logo', type: 'image', value: r?.logoUrl, wide: true },
    { name: 'description', label: 'Short description', value: r?.description, validate: v.maxLen(300), wide: true },
    { name: 'address', label: 'Address', type: 'textarea', value: r?.address, validate: v.maxLen(300), wide: true },
    { name: 'phone', label: 'Phone', value: r?.phone, validate: v.optionalPhone },
    { name: 'whatsapp', label: 'WhatsApp number', value: r?.whatsapp, validate: (x, all) => v.optionalPhone(x) || (all.orderingEnabled && !x.trim() ? 'Ordering needs a WhatsApp number.' : '') },
    { name: 'email', label: 'Email', value: r?.email, validate: v.optionalEmail },
    { name: 'accent', label: 'Menu colour', type: 'color', value: r?.theme?.accent || '#0f5c4a' },
    { name: 'mode', label: 'Menu appearance', type: 'select', value: r?.theme?.mode || 'light', options: [['light', 'Light'], ['dark', 'Dark']] },
    { name: 'orderingEnabled', label: 'Let customers send orders on WhatsApp', type: 'checkbox', value: r?.orderingEnabled, wide: true },
    ...DAYS.flatMap((d) => [
      { name: `${d}_open`, label: `${DAY_NAMES[d]} opens`, type: 'time', value: hours[d].open, validate: (x, all) => (all[`${d}_closed`] || x ? '' : 'Set a time.') },
      { name: `${d}_close`, label: `${DAY_NAMES[d]} closes`, type: 'time', value: hours[d].close, validate: (x, all) => (all[`${d}_closed`] || x ? '' : 'Set a time.') },
      { name: `${d}_closed`, label: `Closed on ${DAY_NAMES[d]}`, type: 'checkbox', value: hours[d].closed },
    ]),
  ];
}
export const restaurantData = (values, logoUrl) => ({
  name: values.name.trim(),
  logoUrl,
  description: values.description.trim(),
  address: values.address.trim(),
  phone: values.phone.trim(),
  whatsapp: values.whatsapp.trim(),
  email: values.email.trim(),
  theme: { accent: values.accent, mode: values.mode },
  orderingEnabled: values.orderingEnabled,
  openingHours: Object.fromEntries(DAYS.map((d) => [d, { open: values[`${d}_open`] || '09:00', close: values[`${d}_close`] || '22:00', closed: values[`${d}_closed`] }])),
});

export function settings(el, ctx, rid) {
  const { api } = ctx;
  const body = h('div');
  mount(el, pageHead('Restaurant settings'), body);
  let built = false;
  const stop = api.watchRestaurant(rid, (r) => {
    if (!r) return mount(body, empty('Restaurant not found'));
    // Build once so a live update never wipes what is being typed.
    if (built) return;
    built = true;
    let logoUrl = r.logoUrl;
    const { form } = buildForm(restaurantFields(r), {
      submitLabel: 'Save settings',
      onSubmit: async (values) => {
        await withImage(api, rid, 'logo', values.logo, logoUrl, async (url) => {
          await api.updateRestaurant(rid, restaurantData(values, url));
          logoUrl = url;
          values.logo.url = url;
          values.logo.file = null;
        }, 400);
        toast('Settings saved');
      },
    });
    mount(body, h('div', { class: 'panel' }, form));
  }, (e) => mount(body, failed(e)));
  ctx.onCleanup(stop);
}

export function qr(el, ctx, rid) {
  const { api } = ctx;
  const url = menuUrl(rid);
  const body = h('div');
  mount(el, pageHead('QR code'), body);
  const options = { width: 1024, margin: 2, errorCorrectionLevel: 'M' };
  let name = rid;
  ctx.onCleanup(api.watchRestaurant(rid, (r) => { name = r?.name || rid; }, () => {}));
  Promise.all([QRCode.toDataURL(url, options), QRCode.toString(url, { ...options, type: 'svg' })]).then(([png, svg]) => {
    mount(body, h('div', { class: 'panel qr' },
      h('img', { src: png, alt: `QR code for ${url}` }),
      h('div', {},
        h('p', {}, 'Customers scan this to open your menu:'),
        h('p', {}, h('a', { href: url, target: '_blank' }, url)),
        h('div', { class: 'actions start' },
          h('a', { class: 'btn', href: png, download: `${rid}-menu-qr.png` }, 'Download PNG'),
          h('a', { class: 'btn ghost', href: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, download: `${rid}-menu-qr.svg` }, 'Download SVG for print'),
          h('button', { class: 'btn ghost', type: 'button', onClick: () => run(() => navigator.clipboard.writeText(url), 'Link copied') }, 'Copy link')),
        h('p', { class: 'hint' }, 'Print the code only after the site is on its final domain, because the address is built into it.'))));
  }).catch((e) => mount(body, failed(e)));
}

export function photoMenu(el, ctx, rid) {
  const { api } = ctx;
  let current = [];
  const list = h('div');

  const previewPhoto = (photo) => {
    const d = dialog(photo.title || 'Menu photo');
    mount(d.body, h('img', { class: 'photo-preview-full', src: photo.imageUrl, alt: photo.title || 'Menu photo' }));
  };

  const editTitle = (photo, index) => {
    formDialog('Rename menu page', [
      { name: 'title', label: 'Page title', value: photo.title, validate: v.maxLen(60), wide: true },
    ], {
      submitLabel: 'Save title',
      success: 'Title updated',
      onSubmit: ({ title }) => {
        const next = current.map((p, i) => (i === index ? { ...p, title: title.trim() } : p));
        return api.saveMenuPhotos(rid, next);
      },
    });
  };

  const move = (index, step) => {
    const next = [...current];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    return run(() => api.saveMenuPhotos(rid, next), 'Order saved');
  };

  const remove = (photo, index) => {
    confirmDialog('Delete menu photo', `Remove "${photo.title || `Page ${index + 1}`}" from your photo menu?`, 'Delete photo', async () => {
      const next = current.filter((_, i) => i !== index);
      await api.saveMenuPhotos(rid, next);
      if (photo.imageUrl) await api.store.removeFile(photo.imageUrl).catch(() => {});
    }, 'Photo deleted');
  };

  const openUpload = () => {
    let selected = [];
    let urls = [];
    const clearUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
    const d = dialog('Upload photo menu', { onClose: clearUrls });
    const titleInput = h('input', { id: 'pm-title', type: 'text', maxlength: 60, placeholder: 'e.g. Main Menu, Drinks, Specials (optional)' });
    const fileInput = h('input', { id: 'pm-files', type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, class: 'dropzone-input' });
    const err = h('p', { class: 'field-error', role: 'alert' });
    const previews = h('div', { class: 'multi-preview-grid' });
    const countLabel = h('span', { class: 'dropzone-count' }, 'Drag & drop menu pages here, or click to browse');
    const dropzone = h('label', { class: 'dropzone', for: 'pm-files' },
      h('span', { class: 'dropzone-icon', 'aria-hidden': 'true' }, '📷'),
      countLabel,
      h('small', {}, 'JPG, PNG or WebP up to 10 MB · Select 1 or multiple pages'));
    const saveBtn = h('button', { class: 'btn', type: 'submit', disabled: true }, 'Upload photos');

    const renderPreviews = () => {
      clearUrls();
      saveBtn.disabled = !selected.length;
      saveBtn.textContent = selected.length ? `Upload ${selected.length} photo${selected.length === 1 ? '' : 's'}` : 'Upload photos';
      countLabel.textContent = selected.length
        ? `${selected.length} photo${selected.length === 1 ? '' : 's'} ready to upload`
        : 'Drag & drop menu pages here, or click to browse';
      mount(previews, selected.map((file, idx) => {
        const u = URL.createObjectURL(file);
        urls.push(u);
        return h('div', { class: 'multi-preview-item' },
          h('img', { src: u, alt: file.name }),
          h('button', {
            type: 'button',
            class: 'multi-preview-remove',
            'aria-label': `Remove ${file.name}`,
            onClick: () => { selected = selected.filter((_, j) => j !== idx); renderPreviews(); },
          }, '×'));
      }));
    };

    const addFiles = (fileList) => {
      err.textContent = '';
      const incoming = [...fileList];
      const valid = incoming.filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= 10 * 1024 * 1024);
      if (valid.length !== incoming.length) {
        err.textContent = 'Only JPG, PNG or WebP photos under 10 MB were kept.';
      }
      if (valid.length) selected = [...selected, ...valid];
      renderPreviews();
    };

    fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
    });

    const form = h('form', { class: 'form', novalidate: true },
      h('div', { class: 'fields' },
        h('div', { class: 'field wide' },
          h('label', { for: 'pm-title' }, 'Page title (optional)'),
          titleInput,
          h('p', { class: 'hint' }, 'Leave blank to auto-number as Page 1, Page 2, etc.')),
        h('div', { class: 'field wide' },
          h('span', { class: 'field-label' }, 'Menu photos'),
          dropzone,
          fileInput,
          err,
          previews)),
      h('div', { class: 'actions' },
        h('button', { class: 'btn ghost', type: 'button', onClick: d.close }, 'Cancel'),
        saveBtn));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selected.length) return;
      const titleErr = v.maxLen(60)(titleInput.value);
      if (titleErr) { err.textContent = titleErr; return titleInput.focus(); }
      saveBtn.disabled = true;
      const baseTitle = titleInput.value.trim();
      const uploadedUrls = [];
      const ok = await run(async () => {
        const added = [];
        for (let i = 0; i < selected.length; i += 1) {
          const blob = await compress(selected[i], 1200);
          const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
          const url = await api.store.upload(`restaurants/${rid}/photo-menu/${crypto.randomUUID()}.${ext}`, blob);
          uploadedUrls.push(url);
          const pageNo = current.length + i + 1;
          const title = baseTitle
            ? (selected.length > 1 ? `${baseTitle} (${i + 1})` : baseTitle)
            : `Page ${pageNo}`;
          added.push({ id: api.store.newId('menuPhotos'), title, imageUrl: url, createdAt: Date.now() });
        }
        try {
          await api.saveMenuPhotos(rid, [...current, ...added]);
        } catch (saveErr) {
          await Promise.all(uploadedUrls.map((u) => api.store.removeFile(u).catch(() => {})));
          throw saveErr;
        }
      }, `${selected.length} menu photo${selected.length === 1 ? '' : 's'} uploaded`);
      if (ok) d.close();
      else saveBtn.disabled = false;
    });
    d.body.append(form);
  };

  mount(el, pageHead('Photo menu',
    h('a', { class: 'btn ghost', href: `/m/${rid}`, target: '_blank' }, 'View customer menu'),
    h('button', { class: 'btn', type: 'button', onClick: openUpload }, 'Upload photo menu')), list);

  live(ctx, list, { restaurant: (n, e) => api.watchRestaurant(rid, n, e) }, ({ restaurant }) => {
    if (!restaurant) return mount(list, empty('Restaurant not found'));
    current = Array.isArray(restaurant.menuPhotos) ? restaurant.menuPhotos : [];
    if (!current.length) {
      return mount(list, empty(
        'No photo menu uploaded yet',
        'Upload photos of your printed menu pages so customers can browse them right from your QR menu.',
        h('button', { class: 'btn', type: 'button', onClick: openUpload }, 'Upload photo menu')));
    }
    mount(list, h('ul', { class: 'photo-menu-grid' }, current.map((p, i) =>
      h('li', { class: 'photo-menu-card' },
        h('button', { type: 'button', class: 'photo-menu-thumb', onClick: () => previewPhoto(p), 'aria-label': `Preview ${p.title || `Page ${i + 1}`}` },
          h('img', { src: p.imageUrl, alt: p.title || `Menu page ${i + 1}`, loading: 'lazy' })),
        h('div', { class: 'photo-menu-body' },
          h('strong', {}, p.title || `Page ${i + 1}`),
          h('div', { class: 'row-actions' },
            h('button', { class: 'btn ghost', type: 'button', 'aria-label': `Move ${p.title || `Page ${i + 1}`} left`, disabled: i === 0, onClick: () => move(i, -1) }, '←'),
            h('button', { class: 'btn ghost', type: 'button', 'aria-label': `Move ${p.title || `Page ${i + 1}`} right`, disabled: i === current.length - 1, onClick: () => move(i, 1) }, '→'),
            h('button', { class: 'btn ghost', type: 'button', onClick: () => editTitle(p, i) }, 'Rename'),
            h('button', { class: 'btn ghost danger-text', type: 'button', onClick: () => remove(p, i) }, 'Delete')))))));
  });
}

export const RESTAURANT_PAGES = {
  '': ['Overview', overview],
  items: ['Menu items', items],
  'photo-menu': ['Photo menu', photoMenu],
  categories: ['Categories', categories],
  stock: ['Stock', stock],
  settings: ['Settings', settings],
  qr: ['QR code', qr],
};
