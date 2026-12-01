import { arrayBufferToBase64 } from 'obsidian';

const MIMES = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', webp: 'webp', avif: 'avif', bmp: 'bmp' };
const LIMIT = 10 * 1024 * 1024;
export const isRasterData = value => /^data:image\/(?:png|jpeg|gif|webp|avif|bmp);base64,[a-z0-9+/]+={0,2}$/i.test(value);
export const isRasterFile = file => file && Object.hasOwn(MIMES, file.extension?.toLowerCase());

/** Resolve bytes from this vault only. Short image keys keep data URLs out of card text/layout. */
export function createMedia(app, sourcePath, signal) {
  const sources = new Map();
  const images = new Map();
  const warnings = new Set();
  const files = new Set();
  const missing = new Set();
  let total = 0;
  async function load(ref, alt) {
    signal.throwIfAborted();
    let data = null;
    let bytes = 0;
    if (ref.length <= Math.ceil(LIMIT * 4 / 3) + 64 && isRasterData(ref)) {
      data = ref;
      bytes = Math.ceil(ref.length * .75);
    } else {
      let path = ref.trim();
      try { path = decodeURIComponent(path); } catch { /* A literal percent can be a filename. */ }
      if (!/^(?:[a-z][\w+.-]*:|[/\\]{2}|\/)/i.test(path) && !/[\u0000-\u001f]/.test(path)) {
        const link = path.split('#')[0];
        const file = app.metadataCache.getFirstLinkpathDest(link, sourcePath);
        if (!file && link) missing.add(link);
        if (isRasterFile(file)) {
          files.add(file.path);
          if (file.stat.size <= LIMIT && total + file.stat.size <= LIMIT * 3) {
            const content = await app.vault.readBinary(file);
            signal.throwIfAborted();
            bytes = content.byteLength;
            if (bytes <= LIMIT && total + bytes <= LIMIT * 3) {
              data = 'data:image/' + MIMES[file.extension.toLowerCase()] + ';base64,' + arrayBufferToBase64(content);
            }
          }
        }
      }
    }
    if (!data || total + bytes > LIMIT * 3) {
      warnings.add('External, missing, unsupported or oversized images are shown as text.');
      return null;
    }
    total += bytes;
    const key = 'offline-image-' + (images.size + 1) + '.png';
    images.set(key, { data, alt });
    return key;
  }
  return { images, warnings, files, missing,
    async resolve(ref, alt = '') {
      if (!sources.has(ref)) sources.set(ref, load(ref, alt));
      return await sources.get(ref);
    } };
}
