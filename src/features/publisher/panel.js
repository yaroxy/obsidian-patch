import { CENTERED_CROP, COVER_FIELDS, COVER_MODES } from './properties.js';
import { DropdownComponent, setIcon } from 'obsidian';
import { mountPhoneFrame } from './phone-frame.js';
import { ACCENTS, ARTICLE_SPACING, PLATFORMS, RATIOS, SECTION_HEADINGS, themesFor } from './settings.js';
import AppleTheme from './themes/apple-theme.js';

function iconButton(parent, icon, label, action) {
  const button = parent.createEl('button', { cls: 'obsidian-patch-publisher-icon-btn', attr: { type: 'button', 'aria-label': label, title: label } });
  setIcon(button, icon);
  button.onclick = action;
  return button;
}

function field(parent, label) {
  const wrap = parent.createEl('label', { cls: 'obsidian-patch-publisher-field' });
  wrap.createSpan({ text: label });
  return wrap;
}

function dropdown(parent, label, options, changed) {
  const select = new DropdownComponent(field(parent, label));
  select.selectEl.setAttribute('aria-label', label);
  return select.addOptions(options).onChange(changed);
}

const icons = { wechat: 'messages-square', rednote: 'book-open' };

export function buildPanel(v) {
  const el = v.contentEl;
  el.addClass('obsidian-patch-publisher-panel');
  const header = el.createDiv({ cls: 'obsidian-patch-publisher-preview-header' });
  const top = header.createDiv({ cls: 'obsidian-patch-publisher-preview-header-top' });
  const title = top.createDiv({ cls: 'obsidian-patch-publisher-toolbar-title' });
  title.createSpan({ cls: 'obsidian-patch-publisher-toolbar-plugin-name', text: v.getDisplayText() });
  v.sourceLabel = title.createDiv({ cls: 'obsidian-patch-publisher-toolbar-doc-name' });
  v.status = top.createSpan({ cls: 'obsidian-patch-publisher-status', attr: { role: 'status' } });
  v.guideBtn = iconButton(top, 'file-text', 'Open user guide', () => v.publisher.openGuide());
  const row = header.createDiv({ cls: 'obsidian-patch-publisher-preview-header-bottom' });
  const group = row.createDiv({ cls: 'obsidian-patch-publisher-preview-mode-segment', attr: { role: 'group', 'aria-label': 'Platform' } });
  v.platformButtons = new Map();
  for (const [id, p] of Object.entries(PLATFORMS)) {
    const button = iconButton(group, icons[id], p.label, () => {
      if (v.prefs.platform === id) return;
      v.prefs.platform = id; v.page = 0; v.discard(); v.changed();
    });
    button.addClass('obsidian-patch-publisher-mode-btn'); button.dataset.platform = id;
    button.createSpan({ text: p.short });
    v.platformButtons.set(id, button);
  }
  const actions = row.createDiv({ cls: 'obsidian-patch-publisher-toolbar-actions' });
  v.settingsBtn = iconButton(actions, 'sliders-horizontal', 'Layout settings', () => v.toggleSettings(v.drawer.hidden));
  v.widthBtn = iconButton(actions, 'smartphone', 'Change preview width', () => {
    v.prefs.phone = !v.prefs.phone; v.persist(); v.updateOptions();
  });
  v.copyBtn = iconButton(actions, 'copy', 'Copy rich text', () => void v.copy(false));
  v.imageBtn = iconButton(actions, 'image', 'Copy current image', () => void v.copy(true));
  v.saveBtn = iconButton(actions, 'download', 'Save HTML', () => void v.save());

  const body = el.createDiv({ cls: 'obsidian-patch-publisher-workspace' });
  const canvas = body.createDiv({ cls: 'obsidian-patch-publisher-preview-wrapper' });
  v.stage = mountPhoneFrame(canvas);
  v.stage.addClass('obsidian-patch-publisher-stage');
  v.phoneTitle = canvas.querySelector('.obsidian-patch-publisher-phone-header .title');
  v.registerDomEvent(v.stage, 'click', event => { if (event.target.closest?.('a')) event.preventDefault(); });
  v.registerDomEvent(v.stage, 'auxclick', event => { if (event.target.closest?.('a')) event.preventDefault(); });

  v.pager = el.createDiv({ cls: 'obsidian-patch-publisher-pager', attr: { 'aria-label': 'Card navigation' } });
  v.prev = iconButton(v.pager, 'chevron-left', 'Previous card', () => void v.showPage(v.page - 1));
  v.counter = v.pager.createSpan({ attr: { 'aria-live': 'polite' } });
  v.next = iconButton(v.pager, 'chevron-right', 'Next card', () => void v.showPage(v.page + 1));
  v.warning = el.createDiv({ cls: 'obsidian-patch-publisher-warning' });

  v.drawer = body.createEl('section', { cls: 'obsidian-patch-publisher-drawer', attr: { hidden: '' } });
  const head = v.drawer.createDiv({ cls: 'obsidian-patch-publisher-drawer-head' });
  head.createEl('strong', { text: 'Layout settings' });
  v.doneBtn = head.createEl('button', { text: 'Done', attr: { type: 'button' } });
  v.doneBtn.onclick = () => v.toggleSettings(false);
  v.categories = v.drawer.createDiv({ cls: 'obsidian-patch-publisher-categories', attr: { role: 'group', 'aria-label': 'RedNote settings' } });
  for (const label of ['Style', 'Cover']) {
    const button = v.categories.createEl('button', { text: label, attr: { type: 'button' } });
    button.onclick = () => { v.editingCover = label === 'Cover'; v.updateOptions(); v.drawer.scrollTop = 0; };
  }
  v.stylePage = v.drawer.createDiv({ cls: 'obsidian-patch-publisher-settings-page' });
  v.stylePage.createDiv({ cls: 'obsidian-patch-publisher-section-label', text: 'Theme' });
  v.themes = v.stylePage.createDiv({ cls: 'obsidian-patch-publisher-theme-list', attr: { role: 'group', 'aria-label': 'Theme' } });
  function settingsGroup(label, parent = v.stylePage) {
    const group = parent.createEl('fieldset', { cls: 'obsidian-patch-publisher-fields' });
    group.createEl('legend', { text: label });
    return group;
  }
  const grid = settingsGroup('Page layout');
  v.wechatMode = dropdown(grid, 'WeChat layout', { article: 'Article', images: 'Image post' }, value => { v.prefs.wechatMode = value; v.changed(); });
  const checkbox = (parent, label, key) => {
    const input = field(parent, label).createEl('input', { attr: { type: 'checkbox' } });
    input.onchange = () => v.setFormat(key, input.checked);
    return input;
  };
  v.pageNumbers = checkbox(grid, 'Show page numbers', 'pageNumbers');
  v.watermark = field(grid, 'Watermark').createEl('input', { type: 'text' });
  v.watermark.onchange = () => v.setFormat('watermark', v.watermark.value.trim());
  v.ratio = dropdown(grid, 'Aspect ratio', RATIOS, id => v.setFormat('ratio', id));
  const cover = v.coverGroup = settingsGroup('Cover', v.drawer);
  v.includeCover = checkbox(cover, 'Include cover page', 'coverEnabled');
  v.coverLayout = dropdown(cover, 'Cover layout', COVER_MODES, value => v.setFormat('coverMode', value));
  v.coverSelect = dropdown(cover, 'Image source', { auto: 'First image', vault: 'Vault image' }, mode => {
    if (mode === 'vault') {
      v.coverSelect.setValue(v.cover.mode); v.pickCover();
    } else if (v.file) { v.covers.set(v.file.path, { mode, path: '' }); v.cropOverride = CENTERED_CROP; v.updateOptions(); v.schedule(); }
  });
  v.pick = cover.createEl('button', { text: 'Choose cover image' });
  v.pick.onclick = () => v.pickCover();
  v.coverInputs = {};
  for (const [key, label] of Object.entries(COVER_FIELDS)) {
    const row = field(cover, label);
    const input = key === 'excerpt' ? row.createEl('textarea', { attr: { rows: 2 } })
      : row.createEl('input', { type: key === 'date' ? 'date' : 'text' });
    input.oninput = () => {
      v.coverEdits[key] = input.value;
      v.schedule(180);
    };
    v.coverInputs[key] = input;
  }
  v.refill = cover.createEl('button', { text: 'Fill from note', attr: { type: 'button', title: 'Restore cover text from the current note' } });
  v.refill.onclick = () => v.refillCover();
  function number(name, key, min, max) {
    const input = field(grid, name).createEl('input', { attr: { type: 'number', min, max, 'aria-label': name } });
    input.onchange = () => {
      const value = input.valueAsNumber;
      if (Number.isInteger(value) && value >= min && value <= max) { v.setFormat(key, value); }
      else v.updateOptions();
    };
    return input;
  }
  v.font = number('Font size (px)', 'fontSize', 12, 22);
  v.padding = number('Page padding (px)', 'padding', 0, 40);
  v.wechatStyle = settingsGroup('Article style');
  const colors = v.wechatStyle.createDiv({ cls: 'obsidian-patch-publisher-colors', attr: { role: 'group', 'aria-label': 'Theme color' } });
  colors.createSpan({ text: 'Theme color' });
  v.swatches = new Map();
  for (const [id, hex] of Object.entries(ACCENTS)) {
    const label = id[0].toUpperCase() + id.slice(1);
    const button = colors.createEl('button', { attr: { type: 'button', title: label, 'aria-label': label } });
    button.style.setProperty('--obsidian-patch-publisher-swatch', hex);
    button.onclick = () => v.setFormat('accent', id);
    v.swatches.set(id, button);
  }
  v.customColor = field(v.wechatStyle, 'Custom color').createEl('input', { type: 'color' });
  v.customColor.onchange = () => v.setFormat('accent', v.customColor.value);
  v.articleControls = {
    fontFamily: dropdown(v.wechatStyle, 'Font family', { 'sans-serif': 'Sans serif', serif: 'Serif', monospace: 'Monospace' }, value => v.setFormat('fontFamily', value)),
    sectionHeading: dropdown(v.wechatStyle, 'Section headings', SECTION_HEADINGS, value => v.setFormat('sectionHeading', value)),
  };
  const details = label => {
    const group = v.wechatStyle.createEl('details', { cls: 'obsidian-patch-publisher-details' });
    group.createEl('summary', { text: label });
    return group.createDiv({ cls: 'obsidian-patch-publisher-fields' });
  };
  const spacing = details('Typography spacing');
  v.spacingInputs = {};
  for (const [key, { label, min, max, step }] of Object.entries(ARTICLE_SPACING)) {
    const input = field(spacing, label).createEl('input', { attr: { type: 'number', min, max, step, title: 'Leave empty to use theme spacing' } });
    input.onchange = () => {
      if (input.validity.valid) v.setFormat(key, input.value === '' ? null : input.valueAsNumber);
      else v.updateOptions();
    };
    v.spacingInputs[key] = input;
  }
  const advanced = details('Advanced options');
  v.articleControls.quoteCalloutStyleMode = dropdown(advanced, 'Quotes and callouts', { theme: 'Follow theme', neutral: 'Neutral' }, value => v.setFormat('quoteCalloutStyleMode', value));
  v.articleToggles = {};
  for (const [key, label] of Object.entries({ coloredHeader: 'Color heading text', justifyText: 'Justify text', macCodeBlock: 'Mac-style code blocks', codeLineNumber: 'Code line numbers', imageCaptions: 'Image captions' })) {
    v.articleToggles[key] = checkbox(advanced, label, key);
  }
  v.saveLayoutBtn = v.drawer.createEl('button', { text: 'Save layout to note' });
  v.saveLayoutBtn.onclick = () => void v.saveLayout();
  v.registerDomEvent(el, 'keydown', event => {
    if (event.key === 'Escape' && !v.drawer.hidden) { event.preventDefault(); v.toggleSettings(false); }
  });
}

export function updatePanel(v) {
  const { platform, phone } = v.prefs;
  const card = v.cards;
  const spec = PLATFORMS[platform];
  v.contentEl.dataset.platform = platform;
  v.contentEl.dataset.width = card || (platform === 'wechat' && phone) ? 'phone' : 'article';
  for (const [id, button] of v.platformButtons) {
    button.toggleClass('active', id === platform);
    button.setAttribute('aria-pressed', String(id === platform));
  }
  v.phoneTitle.textContent = spec.label;
  v.widthBtn.hidden = platform !== 'wechat';
  setIcon(v.widthBtn, phone ? 'smartphone' : 'monitor');
  v.widthBtn.title = phone ? 'Use article width' : 'Use phone width';
  v.widthBtn.setAttribute('aria-label', v.widthBtn.title);
  const copy = card ? 'Copy caption' : 'Copy rich text';
  const save = card ? 'Export all PNGs' : 'Save HTML';
  v.copyBtn.setAttribute('aria-label', copy); v.copyBtn.title = copy;
  v.saveBtn.setAttribute('aria-label', save); v.saveBtn.title = save;
  v.imageBtn.hidden = !card;
  v.settingsBtn.setAttribute('aria-expanded', String(!v.drawer.hidden));
  if (v.themes.dataset.platform !== platform) {
    v.themes.replaceChildren(); v.themes.dataset.platform = platform;
    for (const [id, name] of themesFor(platform)) {
      const button = v.themes.createEl('button', { text: name, attr: { type: 'button' } });
      button.dataset.theme = id;
      button.onclick = () => { v.setFormat('theme', id); };
    }
  }
  for (const button of v.themes.children) button.setAttribute('aria-pressed', String(button.dataset.theme === v.format.theme));
  v.ratio.selectEl.parentElement.hidden = v.coverSelect.selectEl.parentElement.hidden = !card;
  v.pick.hidden = !card || v.cover.mode !== 'vault';
  v.pick.title = v.cover.path; v.coverSelect.setValue(v.cover.mode);
  v.wechatMode.selectEl.parentElement.hidden = card;
  v.wechatMode.setValue(v.prefs.wechatMode);
  for (const input of [v.coverLayout.selectEl, v.includeCover, v.pageNumbers, v.watermark]) input.parentElement.hidden = !card;
  if (card) {
    v.ratio.setValue(v.format.ratio); v.coverLayout.setValue(v.format.coverMode);
    v.includeCover.checked = v.format.coverEnabled; v.pageNumbers.checked = v.format.pageNumbers;
    v.watermark.value = v.format.watermark;
    const text = v.coverText;
    for (const [key, input] of Object.entries(v.coverInputs)) {
      if (input.value !== text[key]) input.value = text[key];
      input.disabled = !v.format.coverEnabled || !v.file;
    }
    v.refill.disabled = !v.format.coverEnabled || !v.properties;
  } else {
    const format = v.format;
    for (const [id, button] of v.swatches) button.setAttribute('aria-pressed', String(id === format.accent));
    v.customColor.value = ACCENTS[format.accent] || format.accent;
    for (const [key, select] of Object.entries(v.articleControls)) select.setValue(format[key]);
    const theme = AppleTheme.THEME_CONFIGS[format.theme];
    for (const [key, input] of Object.entries(v.spacingInputs)) {
      input.value = format[key] ?? '';
      input.placeholder = String(theme[key] ?? 0);
    }
    for (const [key, input] of Object.entries(v.articleToggles)) input.checked = format[key];
  }
  v.font.value = v.format.fontSize; v.padding.value = v.format.padding;
  v.wechatStyle.hidden = card;
  v.categories.hidden = !card;
  const coverOpen = card && Boolean(v.editingCover);
  for (const button of v.categories.children) button.setAttribute('aria-pressed', String((button.textContent === 'Cover') === coverOpen));
  v.stylePage.hidden = coverOpen;
  v.coverGroup.hidden = !coverOpen;
}
