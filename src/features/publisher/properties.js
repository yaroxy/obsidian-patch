import { parseYaml } from 'obsidian';
import { isAccent, RATIOS, themesFor } from './settings.js';

export const PREFIX = 'patch-publisher-';
export const COVER_MODES = { adaptive: 'Adaptive', mixed: 'Mixed', 'full-bleed': 'Full bleed', none: 'Text only' };

export const CENTERED_CROP = Object.freeze({ zoom: 1, x: 50, y: 50 });
export const COVER_FIELDS = { title: 'Title', author: 'Author', date: 'Date', excerpt: 'Summary' };

function isoDate(value) {
  const day = value instanceof Date && Number.isFinite(value.valueOf()) ? value.toISOString().slice(0, 10) : value;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))) return '';
  return new Date(day).toISOString().startsWith(day) ? day : '';
}

export function formatCoverCrop({ zoom, x, y }) {
  return `${zoom}x ${x}% ${y}%`;
}

function readCrop(value, warnings) {
  if (value == null || value === '') return CENTERED_CROP;
  // Older notes store the same three components as a YAML sequence of numbers.
  const parts = typeof value === 'string' ? /^(\S+)[x×]\s+(\S+)%\s+(\S+)%$/i.exec(value.trim())?.slice(1) : value;
  if (Array.isArray(parts) && parts.length === 3 && parts.every(n =>
    (typeof n === 'number' || (typeof n === 'string' && n.trim())) && Number.isFinite(Number(n)))) {
    const [zoom, x, y] = parts.map(Number);
    if (zoom >= 1 && zoom <= 3 && x >= 0 && x <= 100 && y >= 0 && y <= 100) return { zoom, x, y };
  }
  warnings.add('Enter the RedNote cover crop as zoom, horizontal position and vertical position, for example 1.5x 40% 65%.');
  return CENTERED_CROP;
}

export function splitNote(markdown) {
  const normalized = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!normalized.startsWith('---')) return { body: normalized, header: '' };
  const match = /^---[ \t]*\n([\s\S]*?)^(?:---|\.\.\.)[ \t]*(?:\n|$)/m.exec(normalized);
  return match?.index === 0 ? { body: normalized.slice(match[0].length), header: match[1] } : { body: normalized, header: '' };
}

export function readProperties(header, warnings) {
  let raw = {};
  if (header.trim()) {
    try { raw = parseYaml(header) || {}; }
    catch { warnings.add('Could not read note properties. Using the defaults.'); }
  }
  const string = key => typeof raw[PREFIX + key] === 'string' ? raw[PREFIX + key].trim() : '';
  function choice(key, allowed) {
    const value = string(key);
    if (!value || allowed.includes(value)) return value;
    warnings.add('Unknown value for ' + PREFIX + key + '. Using the default.');
    return '';
  }
  function local(value) {
    // An unquoted [[path]] in YAML is parsed as two nested single-item sequences.
    if (Array.isArray(value) && value.length === 1 && Array.isArray(value[0]) && value[0].length === 1 && typeof value[0][0] === 'string') value = '[[' + value[0][0] + ']]';
    if (typeof value !== 'string') return '';
    const path = value.trim().replace(/^!?\[\[([^|\]]+)(?:\|[^\]]*)?\]\]$/, '$1').trim();
    if (/^(?:[a-z][\w+.-]*:|[\\/])/i.test(path)) { warnings.add('Publishing images must be vault attachments.'); return ''; }
    return path;
  }
  const value = raw[PREFIX + 'date'];
  const date = isoDate(value);
  if (value && !date) warnings.add('Use YYYY-MM-DD for the publishing date.');
  const images = raw[PREFIX + 'wechat-images'];
  const singleImage = local(images);
  const refs = singleImage ? [singleImage] : Array.isArray(images) ? images.map(local) : [];
  const accent = string('wechat-color');
  if (accent && !isAccent(accent)) warnings.add('Use a preset color name or #RRGGBB for the WeChat theme color.');
  const text = value => typeof value === 'string' ? value.trim() : '';
  return {
    title: string('title'), author: string('author'), excerpt: string('excerpt'), date,
    // Read ordinary note fields only for an explicit "Fill from note" action.
    coverSuggestions: { title: text(raw.title), author: text(raw.author), date: isoDate(raw.date), excerpt: text(raw.description) || text(raw.excerpt) },
    crop: readCrop(raw[PREFIX + 'rednote-cover-crop'], warnings),
    cover: local(raw[PREFIX + 'cover']), images: [...new Set(refs.filter(Boolean))],
    wechat: { theme: choice('wechat-theme', themesFor('wechat').map(([id]) => id)), accent: isAccent(accent) ? accent : '' },
    rednote: { theme: choice('rednote-theme', themesFor('rednote').map(([id]) => id)),
      ratio: choice('rednote-ratio', Object.keys(RATIOS)), coverMode: choice('rednote-cover-mode', Object.keys(COVER_MODES)) },
  };
}
