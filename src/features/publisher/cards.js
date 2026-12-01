import { createCardDocument } from './services/card-document.js';
import { RATIO_PRESETS } from './services/card-render-assembly.js';
import { renderCardPages } from './services/card-render-engine.js';
import { capturePage, readPngSize } from './services/card-render-capture.js';
import { resolveInlineImages } from './markdown.js';

const escapeText = text => String(text).replace(/([\\`*_[\]~!<>])/g, '\\$1');

function codeSpan(text) {
  const longest = Math.max(0, ...Array.from(text.matchAll(/`+/g), m => m[0].length));
  const delimiter = '`'.repeat(longest + 1);
  return delimiter + ' ' + text + ' ' + delimiter;
}

// Re-parse each inline with the full note's link definitions. The card engine then sees
// short local image ids for wiki embeds, reference-style images and ordinary attachments alike.
async function cardInline(text, note) {
  const tokens = note.md.parseInline(text, note.env)[0]?.children || [];
  await resolveInlineImages(tokens, note.media);
  return tokens.map(token => {
    switch (token.type) {
      case 'image': return '![' + escapeText(token.content) + '](' + token.attrGet('src') + ')';
      case 'code_inline': case 'math_inline': return codeSpan(token.content);
      case 'softbreak': case 'hardbreak': return '\n';
      case 'em_open': case 'em_close': return '*';
      case 'strong_open': case 'strong_close': return '**';
      case 's_open': case 's_close': return '~~';
      case 'text': return escapeText(token.content);
      default: return '';
    }
  }).join('');
}

async function makeCardDocument(note) {
  const cardDoc = createCardDocument(note.cardSource);
  const lines = note.cardSource.split('\n');
  const visit = async block => {
    if (block.disposition === 'omit') {
      const raw = lines.slice(block.sourceStart - 1, block.sourceEnd);
      const literal = ['codeBlock', 'mermaid', 'blockFormula'].includes(block.omitReason);
      if (literal && raw.length && /^\s*(`{3,}|~{3,})/.test(raw[0])) {
        raw.shift();
        if (/^\s*(`{3,}|~{3,})\s*$/.test(raw.at(-1) || '')) raw.pop();
      }
      block.text = literal ? raw.map(line => codeSpan(line)).join('\n') : await cardInline(block.text || raw.join('\n'), note);
      block.disposition = 'render';
      block.type = 'paragraph';
    } else if (block.text) block.text = await cardInline(block.text, note);
    if (block.rows) {
      for (const row of block.rows) {
        for (let i = 0; i < row.length; i++) row[i] = await cardInline(row[i], note);
      }
    }
    block.images = [];
    for (const item of block.items || []) await visit(item);
    if (block.childList) await visit(block.childList);
  };
  for (const block of cardDoc.blocks) await visit(block);
  return cardDoc;
}

/** Keep a layout alive while saving its pages, even if the editor advances to the next revision. */
export async function createCardBook(note, ownerDoc, format, cover, crop, coverText, signal) {
  const model = await makeCardDocument(note);
  const firstImage = note.media.images.keys().next().value;
  const key = cover.mode === 'vault' ? await note.media.resolve(cover.path) : firstImage;
  const coverImage = cover.mode === 'text' || format.coverMode === 'none' ? '' : note.media.images.get(key || firstImage)?.data || '';
  if (note.leadingH1 && format.coverEnabled && model.blocks[0]?.level === 1) model.blocks.shift();
  signal.throwIfAborted();
  const size = RATIO_PRESETS[format.ratio];
  const frame = ownerDoc.createElement('iframe');
  frame.className = 'obsidian-patch-publisher-layout-frame';
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  ownerDoc.body.append(frame);
  let refs = 1;
  try {
    const doc = frame.contentDocument;
    const policy = doc.createElement('meta');
    policy.httpEquiv = 'Content-Security-Policy';
    policy.content = "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; frame-src about:; font-src data:";
    doc.head.append(policy);
    const base = doc.createElement('style');
    base.textContent = 'html,body{margin:0;color:#202124;background:white}*,*::before,*::after{box-sizing:border-box}.icard-offscreen{position:absolute;left:0;top:0;pointer-events:none}';
    doc.head.append(base);
    const layout = await renderCardPages(model, {
      document: doc, size, themeId: format.theme,
      typography: { fontSize: format.fontSize, pagePadding: format.padding },
      resolveImageSrc: key => note.media.images.get(key)?.data || null,
      pageNumberEnabled: format.pageNumbers, watermarkText: format.watermark,
      cover: format.coverEnabled ? { fields: { ...coverText, title: coverText.title.trim() || note.fallbackTitle,
        coverImage, coverMode: coverImage ? format.coverMode : 'none',
        coverImageScale: crop.zoom, coverImagePosition: { x: crop.x, y: crop.y } } } : undefined,
    });
    signal.throwIfAborted();
    if (!layout.ok) throw Error('Could not paginate the note.');
    const pages = [layout.coverPage, ...layout.pages].filter(Boolean);
    const cached = new Map();
    const pending = new Map();
    const release = () => {
      if (--refs === 0) { cached.clear(); layout.detach(); frame.remove(); }
    };
    return { count: pages.length, hasCover: !!layout.coverPage, editableCover: coverImage && layout.coverPage, release, retain() { refs++; }, async png(index) {
      if (!pages[index]) throw Error('Invalid card number.');
      if (cached.has(index)) return cached.get(index);
      if (!pending.has(index)) {
        refs++;
        const promise = capturePage(pages[index], { pixelRatio: 1080 / size.width, size })
          .then(async blob => {
            const dims = readPngSize(new Uint8Array(await blob.slice(0, 24).arrayBuffer()));
            const expectedHeight = Math.round(size.heightExact * 1080 / size.width);
            if (dims.width !== 1080 || dims.height !== expectedHeight) {
              throw Error('Expected 1080 × ' + expectedHeight + ' pixels, received ' + dims.width + ' × ' + dims.height + '.');
            }
            cached.set(index, blob);
            if (cached.size > 3) cached.delete(cached.keys().next().value);
            return blob;
          }).finally(() => { pending.delete(index); release(); });
        pending.set(index, promise);
      }
      return await pending.get(index);
    } };
  } catch (error) { frame.remove(); throw error; }
}
