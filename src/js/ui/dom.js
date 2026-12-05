// Tiny DOM builder. Text is always inserted as text, never as HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'value') el.value = value;
    else if (['checked', 'selected', 'disabled', 'required'].includes(key)) el[key] = !!value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  // <select> needs its value set after the options exist.
  if (tag === 'select' && props?.value !== undefined) el.value = props.value;
  return el;
}
export const mount = (el, ...children) => el.replaceChildren(...children.flat(Infinity).filter(Boolean));
