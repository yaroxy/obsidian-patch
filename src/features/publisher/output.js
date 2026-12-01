import { TFolder, normalizePath } from 'obsidian';

export function standalone(article, title, details = {}) {
  const doc = article.ownerDocument;
  const titleEl = doc.createElement('title');
  titleEl.textContent = title;
  const tags = [];
  for (const [name, content] of [['description', details.excerpt], ['author', details.author], ['og:image', details.coverImage]]) {
    if (!content) continue;
    const meta = doc.createElement('meta');
    meta.setAttribute(name === 'og:image' ? 'property' : 'name', name);
    meta.setAttribute('content', content);
    tags.push(meta.outerHTML);
  }
  return '<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">' +
    tags.join('') + titleEl.outerHTML + '</head><body>' + article.innerHTML + '</body></html>\n';
}

export async function copyOutput(doc, text, html, png) {
  const win = doc.defaultView;
  if (png) {
    await win.navigator.clipboard.write([new win.ClipboardItem({ 'image/png': png })]);
    return;
  }
  try {
    if (html) await win.navigator.clipboard.write([new win.ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }),
    })]);
    else await win.navigator.clipboard.writeText(text);
    return;
  } catch {
    let written = false;
    const handler = event => {
      event.preventDefault();
      if (!event.clipboardData) return;
      event.clipboardData.setData('text/plain', text);
      if (html) event.clipboardData.setData('text/html', html);
      written = true;
    };
    doc.addEventListener('copy', handler);
    try { if (!doc.execCommand('copy') || !written) throw Error('System clipboard unavailable.'); }
    finally { doc.removeEventListener('copy', handler); }
  }
}

async function outputFolder(vault, file, requested) {
  const raw = requested.trim();
  if (!raw) return file.parent?.isRoot() ? '' : file.parent?.path || '';
  if (/^[\\/]|[\\:\u0000-\u001f]|(?:^|\/)\.{1,2}(?:\/|$)/.test(raw)) throw Error('Choose a folder relative to this vault.');
  let path = '';
  for (const part of normalizePath(raw).split('/').filter(Boolean)) {
    path = path ? path + '/' + part : part;
    if (!vault.getAbstractFileByPath(path)) {
      try { await vault.createFolder(path); }
      catch (error) { if (!(vault.getAbstractFileByPath(path) instanceof TFolder)) throw error; }
    }
    if (!(vault.getAbstractFileByPath(path) instanceof TFolder)) throw Error('The export folder name is already used by a file.');
  }
  return path;
}

export async function saveOutput(vault, result, folder, progress) {
  const dir = await outputFolder(vault, result.file, folder);
  const base = (dir ? dir + '/' : '') + result.file.basename + '-' + result.platform + '-' + Date.now();
  const ext = result.book ? '' : '.html';
  let path = base + ext;
  for (let n = 2; vault.getAbstractFileByPath(path); n++) path = base + '-' + n + ext;
  if (result.book) {
    await vault.createFolder(path);
    let saved = 0;
    try {
      for (let i = 0; i < result.book.count; i++) {
        progress('Exporting ' + (i + 1) + ' / ' + result.book.count);
        const blob = await result.book.png(i);
        await vault.createBinary(path + '/' + String(i + 1).padStart(3, '0') + '.png', await blob.arrayBuffer());
        saved++;
      }
    } catch (error) { throw Error('Saved ' + saved + ' cards to ' + path + '. ' + error.message); }
  } else await vault.create(path, standalone(result.article, result.title || result.file.basename, result));
  return path;
}
