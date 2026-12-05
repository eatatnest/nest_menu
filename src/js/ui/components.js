import { h, mount } from './dom.js';

export function toast(message, kind = 'ok') {
  let region = document.getElementById('toasts');
  if (!region) document.body.append((region = h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' })));
  const el = h('div', { class: `toast ${kind}` }, message);
  region.append(el);
  // A popover sits above open dialogs.
  if (region.showPopover) { region.popover = 'manual'; if (region.matches(':popover-open')) region.hidePopover(); region.showPopover(); }
  setTimeout(() => el.remove(), kind === 'error' ? 6000 : 3000);
}

export const friendly = (e) => {
  const code = e?.code || '';
  if (code.includes('permission-denied')) return 'You do not have permission to do that.';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Email or password is incorrect.';
  if (code.includes('user-disabled')) return 'This account has been deactivated.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Try again in a few minutes.';
  if (code.includes('unavailable') || code.includes('network')) return 'Cannot reach the server. Check your connection.';
  return e?.message || 'Something went wrong.';
};

/** Run an async action from a button or switch, reporting failures. */
export async function run(task, success) {
  try {
    await task();
    if (success) toast(success);
    return true;
  } catch (e) {
    console.error(e);
    toast(friendly(e), 'error');
    return false;
  }
}

export const loading = (label = 'Loading') => h('div', { class: 'state' }, h('span', { class: 'spinner' }), h('p', {}, `${label}…`));
export const empty = (title, text, action) => h('div', { class: 'state' }, h('h3', {}, title), text && h('p', {}, text), action);
export const failed = (e) =>
  h('div', { class: 'state error', role: 'alert' }, h('h3', {}, 'Could not load this'), h('p', {}, friendly(e)),
    h('button', { class: 'btn', type: 'button', onClick: () => location.reload() }, 'Try again'));

export function dialog(title, { className = '', onClose } = {}) {
  const body = h('div', { class: 'dialog-body' });
  const el = h('dialog', { class: `dialog ${className}`, 'aria-label': title },
    h('header', {}, h('h2', {}, title), h('button', { class: 'close', type: 'button', 'aria-label': 'Close', onClick: () => el.close() }, '×')),
    body);
  el.addEventListener('click', (e) => { if (e.target === el) el.close(); });
  el.addEventListener('close', () => { el.remove(); onClose?.(); });
  document.body.append(el);
  el.showModal();
  return { el, body, close: () => el.close() };
}

export function confirmDialog(title, message, confirmLabel, task, success) {
  const d = dialog(title, { className: 'small' });
  const yes = h('button', {
    class: 'btn danger', type: 'button',
    onClick: async () => { yes.disabled = true; if (await run(task, success)) d.close(); else yes.disabled = false; },
  }, confirmLabel);
  mount(d.body, h('p', {}, message), h('div', { class: 'actions' }, h('button', { class: 'btn ghost', type: 'button', onClick: d.close }, 'Cancel'), yes));
}

/**
 * Declarative form. Field: { name, label, type, value, options, validate, hint, wide }.
 * Types: text email password number date time color textarea select checkbox image.
 */
export function buildForm(fields, { submitLabel = 'Save', onSubmit, onCancel }) {
  const controls = {};
  const errors = {};
  const rows = fields.map((f) => {
    const id = `f-${f.name}-${Math.random().toString(36).slice(2, 7)}`;
    const error = h('p', { class: 'field-error', id: `${id}-e` });
    errors[f.name] = error;
    let input;
    let extra = null;
    if (f.type === 'textarea') input = h('textarea', { id, rows: 3, value: f.value ?? '' });
    else if (f.type === 'select')
      input = h('select', { id, value: f.value ?? '' }, f.options.map(([value, label]) => h('option', { value }, label)));
    else if (f.type === 'checkbox') input = h('input', { id, type: 'checkbox', checked: !!f.value });
    else if (f.type === 'image') {
      const preview = h('img', { class: 'preview', alt: '', src: f.value || null });
      preview.hidden = !f.value;
      const state = { url: f.value || '', file: null };
      input = h('input', { id, type: 'file', accept: 'image/jpeg,image/png,image/webp' });
      const remove = h('button', { class: 'link', type: 'button', onClick: () => { state.url = ''; state.file = null; input.value = ''; preview.hidden = true; remove.hidden = true; } }, 'Remove photo');
      remove.hidden = !f.value;
      input.addEventListener('change', () => {
        const file = input.files[0];
        error.textContent = '';
        if (!file) return;
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
          error.textContent = 'Choose a JPG, PNG or WebP photo under 10 MB.';
          input.value = '';
          return;
        }
        state.file = file;
        preview.src = URL.createObjectURL(file);
        preview.hidden = remove.hidden = false;
      });
      extra = [preview, remove];
      controls[f.name] = { get: () => state };
    } else {
      input = h('input', { id, type: f.type || 'text', value: f.value ?? '', inputmode: f.inputmode, autocomplete: f.type === 'password' ? 'new-password' : 'off', readonly: f.readonly });
    }
    input.setAttribute('aria-describedby', `${id}-e`);
    controls[f.name] ??= { get: () => (f.type === 'checkbox' ? input.checked : input.value), input };
    return h('div', { class: `field ${f.type || 'text'} ${f.wide ? 'wide' : ''}` },
      h('label', { for: id }, f.label), extra, input, f.hint && h('p', { class: 'hint' }, f.hint), error);
  });

  const submit = h('button', { class: 'btn', type: 'submit' }, submitLabel);
  const form = h('form', { class: 'form', novalidate: true }, h('div', { class: 'fields' }, rows),
    h('div', { class: 'actions' }, onCancel && h('button', { class: 'btn ghost', type: 'button', onClick: onCancel }, 'Cancel'), submit));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(Object.entries(controls).map(([k, c]) => [k, c.get()]));
    let first;
    for (const f of fields) {
      const message = f.validate?.(values[f.name], values) || '';
      errors[f.name].textContent = message;
      controls[f.name].input?.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (message) first ??= controls[f.name].input;
    }
    if (first) return first.focus();
    submit.disabled = true;
    await run(() => onSubmit(values));
    submit.disabled = false;
  });
  return { form, controls };
}

export function formDialog(title, fields, { submitLabel, onSubmit, success }) {
  const d = dialog(title);
  const built = buildForm(fields, {
    submitLabel,
    onCancel: d.close,
    onSubmit: async (values) => { await onSubmit(values); d.close(); if (success) toast(success); },
  });
  d.body.append(built.form);
  return built;
}

export const badge = (text, kind = '') => h('span', { class: `badge ${kind}` }, text);
export const switchControl = (checked, label, onChange) => {
  const input = h('input', { type: 'checkbox', role: 'switch', checked, 'aria-label': label });
  input.addEventListener('change', async () => {
    input.disabled = true;
    if (!(await onChange(input.checked))) input.checked = !input.checked;
    input.disabled = false;
  });
  return h('label', { class: 'switch' }, input, h('span', {}));
};
export const thumb = (url, name, className = 'thumb') =>
  url ? h('img', { class: className, src: url, alt: name, loading: 'lazy' })
      : h('span', { class: `${className} placeholder`, 'aria-hidden': 'true' }, (name || '?').trim().charAt(0).toUpperCase());
