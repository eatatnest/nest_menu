/** Resize to at most 1200px and re-encode, which also strips photo metadata. */
export async function compress(file, max = 1200) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const type = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not read that photo.'))), type, 0.82));
}

/** Upload a form image field around a save, cleaning up whichever file ends up unused. */
export async function withImage(api, restaurantId, kind, field, previousUrl, save, max) {
  let url = field.url;
  let uploaded = null;
  if (field.file) {
    const blob = await compress(field.file, max);
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    url = uploaded = await api.store.upload(`restaurants/${restaurantId}/${kind}/${crypto.randomUUID()}.${ext}`, blob);
  }
  try {
    await save(url);
  } catch (e) {
    if (uploaded) await api.store.removeFile(uploaded).catch(() => {});
    throw e;
  }
  if (previousUrl && previousUrl !== url) await api.store.removeFile(previousUrl).catch(() => {});
}
