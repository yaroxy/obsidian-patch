import { mountCoverEditor } from './cover-editor.js';
import { CENTERED_CROP } from './properties.js';

/** Preview the same PNG bytes that are copied or exported. Render only nearby cards. */
export class CardGallery {
  constructor(stage, book, changed, failed, cropChanged) {
    this.cropChanged = cropChanged; this.stage = stage; this.book = book; this.changed = changed; this.failed = failed;
    this.current = -1;
    this.slots = [];
    this.observer = new stage.ownerDocument.defaultView.IntersectionObserver(entries => {
      for (const entry of entries) {
        const index = Number(entry.target.dataset.page);
        if (entry.isIntersecting || index === this.current) this.load(index);
        // A cover scrolled out of view can still have a pending drag or wheel commit.
        else if (!(index === 0 && this.slots[index].stopEditor)) this.clear(index);
      }
    }, { root: stage, rootMargin: '240px 0px' });
    stage.replaceChildren();
    for (let i = 0; i < book.count; i++) {
      const label = book.hasCover && i === 0 ? 'Cover' : 'Page ' + (book.hasCover ? i : i + 1);
      const figure = stage.createEl('figure', { cls: 'obsidian-patch-publisher-card-sheet', attr: { 'data-page': i } });
      const box = figure.createDiv({ cls: 'obsidian-patch-publisher-card-page' });
      const caption = figure.createEl('figcaption', { text: label });
      if (i === 0 && book.editableCover) {
        caption.addClass('obsidian-patch-publisher-crop-caption');
        caption.createSpan({ text: 'Drag to position · Scroll to zoom', cls: 'obsidian-patch-publisher-crop-hint' });
        const reset = caption.createEl('button', { text: 'Reset crop', attr: { type: 'button' } });
        reset.onclick = event => { event.stopPropagation(); cropChanged(CENTERED_CROP, true); };
      }
      figure.onclick = () => this.select(i);
      this.slots.push({ figure, box, label });
      this.observer.observe(figure);
    }
    this.scrolled = () => {
      const top = stage.getBoundingClientRect().top + 20;
      let index = this.slots.findIndex(x => x.figure.getBoundingClientRect().bottom > top);
      if (stage.scrollTop > 0 && stage.scrollTop + stage.clientHeight >= stage.scrollHeight - 2) index = book.count - 1;
      if (index >= 0) this.select(index);
    };
    stage.addEventListener('scroll', this.scrolled, { passive: true });
  }
  go(index) {
    const slot = this.slots[index];
    if (!slot) return;
    this.stage.scrollTop += slot.figure.getBoundingClientRect().top - this.stage.getBoundingClientRect().top - 12;
    this.select(index);
  }
  select(index) {
    if (index === this.current) return;
    this.current = index;
    this.changed(index, this.slots[index].blob);
    this.load(index);
  }
  load(index) {
    const slot = this.slots[index];
    if (!slot || slot.blob || slot.pending || this.closed) return;
    const request = this.book.png(index);
    slot.pending = request;
    void request.then(blob => {
      if (this.closed || slot.pending !== request) return;
      slot.blob = blob; slot.url = URL.createObjectURL(blob);
      slot.box.createEl('img', { cls: 'obsidian-patch-publisher-card', attr: { src: slot.url, alt: slot.label } });
      if (index === 0 && this.book.editableCover) slot.stopEditor = mountCoverEditor(slot.box, this.book.editableCover, this.cropChanged);
      if (this.current === index) this.changed(index, blob);
    }).catch(err => { if (!this.closed && this.current === index) this.failed(err); })
      .finally(() => { if (slot.pending === request) slot.pending = null; });
  }
  clear(index) {
    const slot = this.slots[index];
    if (!slot) return;
    slot.pending = null;
    slot.stopEditor?.(); slot.stopEditor = null;
    if (slot.url) URL.revokeObjectURL(slot.url);
    slot.url = null; slot.blob = null; slot.box.replaceChildren();
  }
  close() {
    this.closed = true;
    this.observer.disconnect();
    this.stage.removeEventListener('scroll', this.scrolled);
    this.slots.forEach((_, i) => this.clear(i));
  }
}
