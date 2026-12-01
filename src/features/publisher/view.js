import { readCheckSource } from '../note-check-source';
import { buildPanel, updatePanel } from './panel.js';
import { CardGallery } from './gallery.js';
import { FuzzySuggestModal, ItemView, MarkdownView, Notice } from 'obsidian';
import { CENTERED_CROP, COVER_FIELDS, formatCoverCrop, PREFIX } from './properties.js';
import { PLATFORMS } from './settings.js';
import { createMedia, isRasterFile } from './media.js';
import { copyOutput, saveOutput } from './output.js';

export const VIEW_ID = 'patches-publisher';

class CoverPicker extends FuzzySuggestModal {
  constructor(app, select) { super(app); this.select = select; this.setPlaceholder('Choose a cover image'); }
  getItems() { return this.app.vault.getFiles().filter(isRasterFile); }
  getItemText(file) { return file.path; }
  onChooseItem(file) { this.select(file); }
}

export class PublisherView extends ItemView {
  constructor(leaf, publisher) {
    super(leaf);
    this.publisher = publisher;
    this.page = 0;
    this.covers = new Map();
    this.coverEdits = {};
    this.overrides = { wechat: {}, rednote: {} };
    this.busy = false;
    this.closed = false;
  }
  get prefs() { return this.publisher.preferences; }
  get coverText() {
    const props = this.properties || {};
    return { title: props.title || this.fallbackTitle || '', author: props.author || '', date: props.date || '', excerpt: props.excerpt || '', ...this.coverEdits };
  }
  refillCover() {
    if (!this.properties) return;
    this.coverEdits = {};
    for (const key of Object.keys(COVER_FIELDS)) {
      const suggestion = this.properties.coverSuggestions[key];
      if (!this.properties[key] && suggestion) this.coverEdits[key] = suggestion;
    }
    this.updateOptions();
    this.schedule();
  }
  get format() {
    const id = this.prefs.platform;
    const effective = { ...this.prefs.formats[id] };
    for (const [key, value] of Object.entries(this.properties?.[id] || {})) if (value) effective[key] = value;
    return Object.assign(effective, this.overrides[id]);
  }
  setFormat(key, value) {
    const id = this.prefs.platform;
    if (this.properties?.[id]?.[key]) this.overrides[id][key] = value;
    else this.prefs.formats[id][key] = value;
    this.changed();
  }
  applyProperties(next) {
    for (const key of Object.keys(this.coverEdits)) {
      if (this.properties && this.properties[key] !== next[key]) delete this.coverEdits[key];
    }
    for (const id of Object.keys(PLATFORMS)) {
      for (const key of Object.keys(this.overrides[id])) {
        if (next[id][key] !== this.properties?.[id]?.[key]) delete this.overrides[id][key];
      }
    }
    if (this.properties && next.cover !== this.properties.cover) {
      this.covers.delete(this.file.path);
      this.cropOverride = undefined;
    } else if (this.properties && ['zoom', 'x', 'y'].some(key => next.crop[key] !== this.properties.crop[key])) {
      this.cropOverride = undefined;
    }
    this.properties = next; this.updateOptions();
  }
  async saveLayout() {
    const file = this.file, source = this.source;
    if (!file || !this.result) return;
    const id = this.prefs.platform;
    const format = this.format, cover = this.covers.get(file.path), crop = this.crop, coverEdits = { ...this.coverEdits };
    try {
      if (source.file === file && source.getMode() === 'source') await source.save();
      await this.app.fileManager.processFrontMatter(file, data => {
        data[PREFIX + id + '-theme'] = format.theme;
        if (id === 'wechat') data[PREFIX + 'wechat-color'] = format.accent;
        if (id === 'rednote') {
          for (const [key, value] of Object.entries(coverEdits)) {
            if (value.trim()) data[PREFIX + key] = value.trim();
            else delete data[PREFIX + key];
          }
          data[PREFIX + 'rednote-ratio'] = format.ratio;
          data[PREFIX + 'rednote-cover-mode'] = format.coverMode;
          if (crop.zoom !== 1 || crop.x !== 50 || crop.y !== 50) data[PREFIX + 'rednote-cover-crop'] = formatCoverCrop(crop);
          else delete data[PREFIX + 'rednote-cover-crop'];
          if (cover?.mode === 'vault') data[PREFIX + 'cover'] = '[[' + cover.path + ']]';
          else if (cover?.mode === 'auto') delete data[PREFIX + 'cover'];
        }
      });
      new Notice('Layout saved to note properties.');
    } catch (e) { new Notice('Could not save note properties: ' + e.message); }
  }
  get cards() { return PLATFORMS[this.prefs.platform].cards; }
  get crop() { return this.cropOverride ?? this.properties?.crop ?? CENTERED_CROP; }
  get cover() { return this.covers.get(this.file?.path) || (this.properties?.cover ? { mode: 'vault', path: this.properties.cover } : { mode: 'auto', path: '' }); }
  getViewType() { return VIEW_ID; }
  getDisplayText() { return 'Patch Publisher'; }
  getIcon() { return 'panels-left-right'; }

  async onOpen() {
    const el = this.contentEl;
    buildPanel(this);
    this.updateOptions();
    const { workspace, vault } = this.app;
    const followActive = () => {
      const active = workspace.getActiveViewOfType(MarkdownView);
      if (active?.file) this.follow(active);
      else if (!this.source?.file || !workspace.getLeavesOfType('markdown').includes(this.source.leaf) || this.source.file !== this.file) {
        const leaf = workspace.getLeavesOfType('markdown').find(l => l.view instanceof MarkdownView && l.view.file);
        this.follow(leaf?.view);
      }
    };
    this.registerEvent(workspace.on('active-leaf-change', followActive));
    this.registerEvent(workspace.on('file-open', followActive));
    this.registerEvent(workspace.on('layout-change', followActive));
    this.registerEvent(workspace.on('editor-change', (_editor, info) => {
      if (this.selection === undefined && info.file === this.file && this.source?.getMode() === 'source') this.schedule(250);
    }));
    this.registerEvent(vault.on('modify', f => {
      if (f.path === this.prefs.cssPath || this.media?.files.has(f.path) || (f === this.file && this.source?.getMode() === 'preview')) this.schedule(180);
    }));
    this.registerEvent(vault.on('rename', (f, old) => {
      if (f === this.file || this.media?.files.has(old) || old === this.prefs.cssPath) this.schedule();
    }));
    this.registerEvent(vault.on('delete', f => {
      if (f === this.file) this.follow(null);
      else if (this.media?.files.has(f.path) || f.path === this.prefs.cssPath) this.schedule();
    }));
    this.registerEvent(vault.on('create', f => {
      const missingImage = isRasterFile(f) && Array.from(this.media?.missing ?? []).some(link =>
        this.app.metadataCache.getFirstLinkpathDest(link, this.file?.path ?? '') === f);
      if (missingImage || f.path === this.prefs.cssPath) this.schedule(200);
    }));
    this.registerDomEvent(el.ownerDocument, 'scroll', e => this.syncScroll(e), { capture: true, passive: true });
    this.schedule();
    followActive();
  }

  pickCover() {
    const path = this.file?.path;
    if (path) new CoverPicker(this.app, file => {
      this.covers.set(path, { mode: 'vault', path: file.path });
      if (this.file?.path === path) { this.cropOverride = CENTERED_CROP; this.updateOptions(); this.schedule(); }
    }).open();
  }
  persist() { void this.publisher.persist().catch(e => new Notice('Could not save settings: ' + e.message)); }
  changed() { this.persist(); this.updateOptions(); this.schedule(); }
  toggleSettings(open) {
    this.drawer.hidden = !open;
    this.contentEl.toggleAttribute('data-settings-open', open);
    this.settingsBtn.toggleClass('active', open);
    this.settingsBtn.setAttribute('aria-expanded', String(open));
    (open ? this.doneBtn : this.settingsBtn).focus({ preventScroll: true });
  }
  updateOptions() { updatePanel(this); this.controls(); }
  controls() {
    const n = this.result?.book?.count || 0;
    this.pager.hidden = !this.cards || !n;
    this.prev.disabled = this.page <= 0; this.next.disabled = this.page + 1 >= n;
    this.counter.textContent = n ? (this.page + 1) + ' / ' + n : '';
    this.saveLayoutBtn.disabled = !this.result || this.adjustingCrop;
    this.copyBtn.disabled = !this.result;
    this.imageBtn.hidden = !this.cards;
    this.imageBtn.disabled = !n || !this.displayed || this.adjustingCrop;
    this.saveBtn.disabled = !this.result || this.busy || this.adjustingCrop || (this.cards && !n);
  }
  follow(view, selection, explicit = false) {
    if (view && !view.file) view = null;
    if (view === this.source && view?.file === this.file) {
      if (!explicit) selection = this.selection;
      if (this.mode === view?.getMode() && selection === this.selection) return;
    }
    if (view?.file !== this.file || this.selection !== selection) { this.coverEdits = {}; this.fallbackTitle = ''; }
    this.selection = selection;
    if (view?.file !== this.file) { this.overrides = { wechat: {}, rednote: {} }; this.properties = null; this.cropOverride = undefined; }
    this.source = view; this.file = view?.file; this.mode = view?.getMode(); this.page = 0;
    this.discard(); this.updateOptions(); this.schedule();
  }
  discard() {
    this.result?.book?.release();
    this.result = null; this.displayed = null;
    this.gallery?.close(); this.gallery = null; this.adjustingCrop = false;
    this.stage.replaceChildren(); this.stage.scrollTop = 0;
  }
  schedule(delay = 0) {
    if (this.closed) return;
    this.gallery?.close(); this.gallery = null; this.adjustingCrop = false;
    this.controller?.abort(); this.controller = new AbortController();
    this.result?.book?.release(); this.result = null;
    this.displayed = null;
    this.controls();
    window.clearTimeout(this.timer);
    this.sourceLabel.textContent = (this.file?.basename || 'Preview') + (this.selection === undefined ? '' : ' · Selected excerpt');
    this.sourceLabel.title = this.file?.path || '';
    this.warning.textContent = '';
    if (!this.file) { this.discard(); this.status.textContent = 'Open a Markdown note'; return; }
    this.status.textContent = 'Rendering…';
    const { signal } = this.controller;
    this.timer = window.setTimeout(() => { void this.render(signal); }, delay);
  }
  async render(signal) {
    const file = this.file;
    const platform = this.prefs.platform;
    const doc = this.contentEl.ownerDocument;
    let book;
    try {
      const markdown = this.selection ?? await readCheckSource(this.source, file);
      const media = createMedia(this.app, file.path, signal);
      this.media = media;
      const { prepareNote, renderArticle } = await import('./article.js');
      signal.throwIfAborted();
      const note = await prepareNote(markdown, media, file.basename);
      signal.throwIfAborted();
      this.fallbackTitle = note.fallbackTitle;
      this.applyProperties(note.properties);
      if (!note.tokens.length && !note.properties.title && !note.properties.images.length && !note.properties.cover && !(this.cards && (this.coverEdits.title?.trim() || this.covers.get(file.path)?.path))) {
        this.discard(); this.status.textContent = 'Add content to preview'; return;
      }
      let article, coverImage;
      if (this.cards) {
        const { createCardBook } = await import('./cards.js');
        signal.throwIfAborted();
        book = await createCardBook(note, doc, this.format, this.cover, this.crop, this.coverText, signal);
      } else {
        let css = this.prefs.css;
        if (this.prefs.cssPath) {
          const f = this.app.vault.getAbstractFileByPath(this.prefs.cssPath);
          if (f && ['css', 'md'].includes(f.extension)) {
            const sheet = await this.app.vault.cachedRead(f);
            css += '\n' + (/^```css[^\n]*\n([\s\S]*?)^```/im.exec(sheet)?.[1] || sheet);
          } else media.warnings.add('Vault stylesheet not found.');
        }
        signal.throwIfAborted();
        const bodyImages = [...media.images.values()];
        const coverKey = note.properties.cover ? await media.resolve(note.properties.cover) : null;
        coverImage = (media.images.get(coverKey) || bodyImages[0])?.data;
        let imagePost = null;
        if (this.prefs.wechatMode === 'images') {
          imagePost = [];
          if (note.properties.images.length) {
            for (const path of note.properties.images) {
              const key = await media.resolve(path, path.split('/').pop());
              if (key) imagePost.push(media.images.get(key));
            }
          } else {
            if (coverKey) imagePost.push(media.images.get(coverKey));
            imagePost.push(...bodyImages.filter(item => !imagePost.includes(item)));
          }
        }
        signal.throwIfAborted();
        article = renderArticle(note, doc, this.format, css, imagePost);
      }
      signal.throwIfAborted();
      this.result = { book, article, file, platform, text: note.text, title: note.title, author: note.properties.author, excerpt: note.excerpt, coverImage };
      book = null; // owned by this.result until the next revision
      this.warning.textContent = [...media.warnings].join(' ');
      if (article) {
        this.stage.replaceChildren(article.firstElementChild.cloneNode(true));
        this.status.textContent = 'Ready';
      } else {
        this.contentEl.dataset.ratio = this.format.ratio;
        this.gallery = new CardGallery(this.stage, this.result.book, (index, blob) => {
          this.page = index; this.displayed = blob;
          this.status.textContent = blob ? 'Ready' : 'Rendering card…'; this.controls();
        }, error => { this.status.textContent = 'Card preview failed: ' + error.message; }, (crop, commit) => {
          this.cropOverride = crop;
          if (commit) this.schedule();
          else { this.adjustingCrop = true; this.controls(); }
        });
        this.showPage(Math.min(this.page, this.result.book.count - 1));
      }
    } catch (error) {
      book?.release();
      if (!signal.aborted) { this.discard(); this.status.textContent = 'Preview failed: ' + error.message; }
    } finally { if (!signal.aborted) this.controls(); }
  }
  showPage(index) { this.gallery?.go(index); }
  async copy(image) {
    const result = this.result;
    if (!result || (image && !this.displayed)) return;
    try {
      await copyOutput(this.contentEl.ownerDocument, result.text, result.article?.innerHTML, image ? this.displayed : null);
      new Notice(image ? 'Image copied' : result.book ? 'Caption copied' : 'Rich text copied');
    } catch (e) { new Notice('Copy failed: ' + e.message); }
  }
  async save() {
    const result = this.result;
    if (!result || this.busy) return;
    this.busy = true; result.book?.retain(); this.controls();
    const report = message => { if (!this.closed && this.result === result) this.status.textContent = message; };
    try {
      const path = await saveOutput(this.app.vault, result, this.prefs.folder, report);
      report('Saved to ' + path); new Notice('Saved to ' + path);
    } catch (e) { report('Export failed: ' + e.message); new Notice('Export failed: ' + e.message); }
    finally { result.book?.release(); this.busy = false; if (!this.closed) this.controls(); }
  }
  syncScroll(event) {
    if (this.prefs.platform !== 'wechat' || !this.result?.article || !this.source) return;
    const editor = this.source.contentEl.querySelector(this.source.getMode() === 'source' ? '.cm-scroller' : '.markdown-preview-view');
    const from = event.target;
    if (!editor || (from !== editor && from !== this.stage)) return;
    if (from === this.scrolled && Math.abs(from.scrollTop - this.scrollTarget) < 2) return;
    const to = from === this.stage ? editor : this.stage;
    const limit = from.scrollHeight - from.clientHeight;
    if (limit <= 0 || to.scrollHeight <= to.clientHeight) return;
    const target = (from.scrollTop / limit) * (to.scrollHeight - to.clientHeight);
    this.scrolled = to; this.scrollTarget = Math.round(target); to.scrollTop = target;
  }
  async onClose() {
    this.closed = true; window.clearTimeout(this.timer); this.controller?.abort(); this.discard();
  }
}
