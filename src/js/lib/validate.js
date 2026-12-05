// Shared by the browser forms and the Node API. Each returns '' when valid.
export const required = (label, max = 80) => (v) => {
  const s = String(v ?? '').trim();
  if (!s) return `Enter ${label}.`;
  return s.length > max ? `Keep it under ${max} characters.` : '';
};
export const maxLen = (max) => (v) => (String(v ?? '').length > max ? `Keep it under ${max} characters.` : '');
export const price = (v) => {
  const s = String(v ?? '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return 'Enter a price such as 180 or 180.50.';
  const n = Number(s);
  return n > 0 && n <= 100000 ? '' : 'Price must be between ₹0.01 and ₹1,00,000.';
};
export const email = (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v ?? '').trim()) ? '' : 'Enter a valid email address.');
export const optionalEmail = (v) => (String(v ?? '').trim() ? email(v) : '');
export const phone = (v) => (/^\+?[\d\s-]{8,16}$/.test(String(v ?? '').trim()) ? '' : 'Enter a valid phone number.');
export const optionalPhone = (v) => (String(v ?? '').trim() ? phone(v) : '');
export const password = (v) => (String(v ?? '').length >= 8 ? '' : 'Use at least 8 characters.');
export const slug = (v) => (/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(v ?? '') ? '' : 'Use 3–40 lowercase letters, numbers or hyphens.');
export const wholeNumber = (v) => (/^\d+$/.test(String(v ?? '').trim()) ? '' : 'Enter a whole number.');
