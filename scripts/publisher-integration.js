(async (app, { leaf, report, wait, checkpoint }) => {
  const electron = require('electron');
  const clipboard = electron.clipboard ?? electron.remote?.clipboard;
  const folder = 'Patch Publisher Tests';
  const key = 'obsidian-patch-publisher-preferences';
  const previousPrefs = app.loadLocalStorage(key);
  const panes = () => app.workspace.getLeavesOfType('patches-publisher');
  const check = (condition, label) => { if (!condition) throw Error(label); report.checks.push(label); };
  if (panes().length) throw Error('Close Patch Publisher in the development vault before running this test.');
  const source = app.vault.getFileByPath(folder + '/Article.md');
  const original = await app.vault.read(source);
  const cropNote = app.vault.getFileByPath(folder + '/Crop.md');
  const originalCropNote = await app.vault.read(cropNote);
  const cropProperty = 'patch-publisher-rednote-cover-crop';
  const outputs = [];
  let view, clip, network;
  const requests = [];
  const onNetwork = (_, name, data) => {
    if (name === 'Network.requestWillBeSent' && /^https?:/.test(data.request.url)) requests.push(data.request.url);
  };
  async function until(predicate, label) {
    const deadline = Date.now() + 16000;
    while (!predicate()) {
      checkpoint();
      const status = view?.status?.textContent || '';
      if (Date.now() > deadline || /failed:/i.test(status)) throw Error(label + ' — ' + status);
      await wait(30);
    }
  }
  const ready = () => until(() => view?.result && view.status.textContent === 'Ready', 'Ready preview');
  const change = (dropdown, value) => {
    dropdown.selectEl.value = value;
    dropdown.selectEl.dispatchEvent(new Event('change'));
  };
  function checkSettingsLayout(platform) {
    // Exercise the mounted controls at fixed widths without resizing the user's splits.
    const panel = view.contentEl;
    const drawer = view.drawer;
    const originalStyle = panel.style.cssText;
    const marker = panel.ownerDocument.createComment('Publisher panel');
    panel.before(marker);
    const frame = panel.querySelector('.obsidian-patch-publisher-phone-frame');
    const preview = frame.parentElement;
    panel.style.cssText = 'position:fixed;inset:0 auto auto 0;height:620px;z-index:9999;';
    panel.ownerDocument.body.append(panel);
    try {
      for (const width of [734, 390]) {
        panel.style.width = width + 'px';
        view.settingsBtn.click();
        const settings = drawer.getBoundingClientRect();
        const phone = frame.getBoundingClientRect();
        const stage = preview.getBoundingClientRect();
        const fits = width === 734 ? stage.right <= settings.left && phone.width > 0 : stage.width === 0 && settings.width >= width - 1;
        const theme = drawer.querySelector('[data-theme]');
        const button = theme.getBoundingClientRect();
        const hit = panel.ownerDocument.elementFromPoint(button.x + button.width / 2, button.y + button.height / 2);
        check(fits && settings.height > 200 && theme.contains(hit),
          platform + ' layout settings are visible and clickable at ' + width + ' px');
        view.doneBtn.click();
        const expanded = preview.getBoundingClientRect();
        check(width === 734 ? expanded.width > stage.width : expanded.height > stage.height,
          platform + ' preview reclaims the settings space at ' + width + ' px');
      }
    } finally {
      if (!drawer.hidden) view.doneBtn.click();
      panel.style.cssText = originalStyle;
      marker.replaceWith(panel);
    }
  }
  const save = async () => {
    view.saveBtn.click();
    await until(() => view.status.textContent.startsWith('Saved to '), 'Saved output');
    const file = app.vault.getAbstractFileByPath(view.status.textContent.slice(9));
    if (!file || file.parent?.path !== folder) throw Error('Unexpected output path');
    outputs.push(file);
    return file;
  };
  try {
    if (clipboard && clipboard.availableFormats().every(f => ['image/png', 'text/html', 'text/rtf', 'text/plain'].includes(f))) {
      clip = {};
      for (const [type, prop, method] of [['image/png','image','readImage'], ['text/html','html','readHTML'], ['text/rtf','rtf','readRTF'], ['text/plain','text','readText']]) {
        if (clipboard.availableFormats().includes(type)) clip[prop] = clipboard[method]();
      }
    } else report.skipped.push('Clipboard contains formats that cannot be restored.');
    const debuggerApi = electron.remote.getCurrentWebContents().debugger;
    if (!debuggerApi.isAttached()) {
      debuggerApi.attach('1.3');
      network = debuggerApi;
      network.on('message', onNetwork);
      await network.sendCommand('Network.enable');
      await network.sendCommand('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    } else report.skipped.push('Network emulation: debugger already in use.');

    await leaf.setViewState({ type: 'markdown', state: { file: source.path, mode: 'source', source: true } });
    await until(() => leaf.view.editor?.getValue().includes('First stop'), 'Source loaded');
    app.workspace.setActiveLeaf(leaf, { focus: true });
    check(app.commands.executeCommandById('patches:open-patch-publisher'), 'Open Patch Publisher from the Patches command');
    await until(() => (view = panes()[0]?.view)?.platformButtons, 'Publisher mounted');
    view.prefs.folder = folder;
    view.prefs.wechatMode = 'article';
    view.prefs.css = ''; view.prefs.cssPath = '';
    view.platformButtons.get('wechat').click(); view.schedule();
    await ready();
    checkSettingsLayout('WeChat');
    view.guideBtn.click();
    const guide = document.querySelector('.obsidian-patch-publisher-guide');
    check(guide?.getBoundingClientRect().height > 0 && guide.textContent.includes('Manual page breaks'), 'Toolbar document icon opens the bundled user guide offline');
    guide.closest('.modal').querySelector('.modal-header-button, .modal-close-button').click();

    check(view.getDisplayText() === 'Patch Publisher' && [...view.platformButtons.keys()].join() === 'wechat,rednote', 'Named Patches view has exactly two platforms');
    check(view.result.title === 'Morning walk' && view.stage.querySelectorAll('h1').length === 1 && view.themes.children.length === 8 && view.format.theme === 'serif', 'Note title and WeChat theme override');
    check(view.stage.querySelector('img')?.src.startsWith('data:image/png;') && view.stage.querySelector('mjx-container svg') && view.stage.querySelector('hr[style*="break-after"]'), 'WeChat embeds images, SVG math and the print page break');
    check(view.result.text.includes('Fourth stop') && !view.result.text.includes('PRIVATE_') && view.warning.textContent.includes('External'), 'Plain content excludes private metadata and marks external images');
    view.swatches.get('purple').click(); await ready();
    check(view.format.accent === 'purple' && view.swatches.get('purple').getAttribute('aria-pressed') === 'true', 'The WeChat palette selects a preset');
    view.customColor.value = '#136947'; view.customColor.dispatchEvent(new Event('change')); await ready();
    change(view.articleControls.sectionHeading, 'badge'); await ready();
    view.spacingInputs.lineHeight.value = '2.1'; view.spacingInputs.lineHeight.dispatchEvent(new Event('change')); await ready();
    check(view.stage.querySelector('h2 > span')?.style.backgroundColor === 'rgb(19, 105, 71)' && view.stage.querySelector('p[style*="2.1"]'), 'Custom accent, badge and line height reach the live article');
    view.articleToggles.justifyText.checked = false;
    view.articleToggles.justifyText.dispatchEvent(new Event('change')); await ready();
    check(view.stage.querySelector('section').style.textAlign === 'left', 'The advanced text alignment control updates the article');
    if (clip) {
      view.copyBtn.click();
      await until(() => clipboard.readHTML().includes('Morning walk') && clipboard.readText().includes('First stop'), 'Rich clipboard');
      check(clipboard.readHTML().includes('rgb(19, 105, 71)'), 'Native clipboard contains the styled HTML and plain text');
    }
    const html = await app.vault.read(await save());
    check(html.includes('rgb(19, 105, 71)'), 'Saved HTML retains the custom heading accent');
    await view.saveLayout();
    await until(() => app.metadataCache.getFileCache(source)?.frontmatter?.['patch-publisher-wechat-color'] === '#136947', 'Custom accent saved');
    await ready();
    check(html.includes('default-src') && html.includes('name="author" content="River"') && html.includes('name="description" content="Four stops"') && !html.includes('PRIVATE_'), 'Saved standalone HTML has article metadata and omits private fields');
    view.themes.querySelector('[data-theme="paper"]').click(); await ready();
    check(view.format.theme === 'paper' && (await app.vault.read(source)).includes('wechat-theme: serif'), 'WeChat theme switch is local to the preview');
    view.publisher.setPreference('css', 'h1 { color: rgb(11, 22, 33) !important; }'); await ready();
    check(view.stage.querySelector('h1').style.color === 'rgb(11, 22, 33)', 'Local CSS is inlined into the article');
    view.publisher.setPreference('css', ''); await ready();
    change(view.wechatMode, 'images'); await ready();
    const path = folder + '/02-Areas/Social/posts/assets/elon-rumor.png';
    const expectedImage = Buffer.from(await app.vault.readBinary(app.vault.getFileByPath(path))).toString('base64');
    check(view.stage.querySelectorAll('img').length === 1 && view.stage.querySelector('img').src === 'data:image/png;base64,' + expectedImage, 'WeChat image post resolves the full-path property wikilink');
    change(view.wechatMode, 'article'); await ready();
    const editor = leaf.view.editor;
    editor.replaceRange(' Unsaved marker', editor.offsetToPos(editor.getValue().length));
    await until(() => view.result?.text.includes('Unsaved marker'), 'Editor update');
    check(true, 'Preview follows a live editor edit');

    view.platformButtons.get('rednote').click(); await ready();
    checkSettingsLayout('RedNote');
    check(view.themes.children.length === 17 && view.format.ratio === '3:5' && view.format.theme === 'dark-gold' && view.format.coverMode === 'mixed', 'RedNote reads the theme, ratio and cover properties');
    check(view.result.book.hasCover && view.result.book.count === 5, 'Three explicit breaks produce a cover and four body pages');
    view.categories.lastElementChild.click();
    check(view.coverInputs.date.value === '2026-12-01' && view.coverInputs.title.value === 'Morning walk' && !view.coverGroup.hidden, 'Cover settings display public text and date');
    function fillCover(key, value) {
      const input = view.coverInputs[key]; input.value = value; input.dispatchEvent(new Event('input'));
    }
    fillCover('title', 'Temporary title'); await ready();
    view.refill.click(); await ready();
    check(view.coverInputs.title.value === 'Morning walk', 'Fill from note restores the original cover title');
    fillCover('author', 'Local author'); fillCover('date', '2026-11-28'); fillCover('excerpt', 'Updated summary'); await ready();
    const cover = view.result.book.editableCover;
    check(cover.querySelector('.icard-cover-meta').textContent.includes('Local author') && cover.querySelector('.icard-cover-kicker').textContent === '2026-11-28' && cover.querySelector('.icard-cover-excerpt').textContent === 'Updated summary' && !(await app.vault.read(source)).includes('Local author'), 'Editing cover text changes the rendered cover before writing any note metadata');
    view.categories.firstElementChild.click();
    const coverBefore = Buffer.from(await view.displayed.arrayBuffer());
    const getSurface = () => view.stage.querySelector('.obsidian-patch-publisher-cover-editor')?.shadowRoot?.querySelector('.icard-cover-interactive-image-wrap');
    await until(getSurface, 'Cover image gesture surface');
    let surface = getSurface();
    const imageBounds = surface.getBoundingClientRect();
    const stageBounds = view.stage.getBoundingClientRect();
    const hitX = (Math.max(imageBounds.left, stageBounds.left) + Math.min(imageBounds.right, stageBounds.right)) / 2;
    const hitY = (Math.max(imageBounds.top, stageBounds.top) + Math.min(imageBounds.bottom, stageBounds.bottom)) / 2;
    const shadow = surface.getRootNode();
    check(document.elementFromPoint(hitX, hitY) === shadow.host && surface.contains(shadow.elementFromPoint(hitX, hitY)), 'The visible cover image receives pointer input');
    surface.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true }));
    check(view.imageBtn.disabled && view.saveBtn.disabled, 'A pending cover adjustment cannot copy or export stale pixels');
    await until(() => view.crop.zoom > 1 && view.displayed && !view.imageBtn.disabled, 'Zoomed cover PNG');
    surface = getSurface();
    surface.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 110, clientY: 100, bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 140, clientY: 120, cancelable: true }));
    window.dispatchEvent(new MouseEvent('mouseup'));
    await ready();
    check(view.crop.x < 50 && view.crop.y < 50 && !coverBefore.equals(Buffer.from(await view.displayed.arrayBuffer())), 'Dragging and zooming change the cover PNG');
    view.stage.querySelector('figcaption button').click();
    await ready();
    check(view.crop.zoom === 1 && view.crop.x === 50 && view.crop.y === 50 && coverBefore.equals(Buffer.from(await view.displayed.arrayBuffer())), 'Reset crop restores the original cover bytes');
    getSurface().dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true }));
    await until(() => view.crop.zoom > 1 && view.displayed && !view.imageBtn.disabled, 'Zoomed export');
    const exportFolder = await save();
    const files = [...exportFolder.children].sort((a,b) => a.name.localeCompare(b.name));
    check(files.map(f => f.name).join() === '001.png,002.png,003.png,004.png,005.png', 'RedNote exports five numbered PNGs');
    for (const [i, file] of files.entries()) {
      view.showPage(i); await until(() => view.page === i && view.displayed, 'Card preview');
      const bytes = Buffer.from(await app.vault.readBinary(file));
      if (bytes.readUInt32BE(16) !== 1080 || bytes.readUInt32BE(20) !== 1800 || !bytes.equals(Buffer.from(await view.displayed.arrayBuffer()))) throw Error('PNG mismatch: ' + file.name);
    }
    check(true, 'All five 1080 × 1800 files match their preview bytes');
    if (clip) {
      view.copyBtn.click(); await until(() => clipboard.readText().includes('Fourth stop') && !clipboard.readHTML(), 'Caption clipboard');
      view.imageBtn.click(); await until(() => clipboard.readImage().getSize().width === 1080, 'Image clipboard');
      check(true, 'RedNote copies a caption and the selected PNG');
    }
    change(view.ratio, '9:16'); await ready();
    view.covers.set(source.path, { mode: 'vault', path });
    check(view.format.ratio === '9:16' && app.metadataCache.getFileCache(source)?.frontmatter?.['patch-publisher-rednote-ratio'] === '3:5', 'Adjusting the panel preserves note properties');
    await view.saveLayout();
    await until(() => app.metadataCache.getFileCache(source)?.frontmatter?.['patch-publisher-rednote-ratio'] === '9:16', 'Explicit save');
    check(app.metadataCache.getFileCache(source)?.frontmatter?.[cropProperty] === view.crop.zoom + 'x ' + view.crop.x + '% ' + view.crop.y + '%', 'Save layout to note preserves the adjusted RedNote crop as text');
    const saved = app.metadataCache.getFileCache(source)?.frontmatter;
    check(saved['patch-publisher-author'] === 'Local author' && saved['patch-publisher-date'] === '2026-11-28' && saved['patch-publisher-cover'] === '[[' + path + ']]', 'Explicit save writes the cover date, author and a full vault wikilink');
    view.platformButtons.get('wechat').click();
    await leaf.openFile(app.vault.getFileByPath(folder + '/Second.md'));
    await until(() => view.result?.text.includes('Another live document') && !view.result.text.includes('First stop'), 'Live note switch');
    check(true, 'Preview follows a second note in the same editor pane');
    view.platformButtons.get('rednote').click(); await ready();
    check(view.coverInputs.author.value === '' && view.coverInputs.title.value === 'Next note', 'Changing notes clears draft cover text and keeps ordinary metadata private');
    view.refill.click(); await ready();
    check(view.coverInputs.title.value === 'Working title' && view.coverInputs.author.value === 'Archive author' && view.coverInputs.date.value === '2026-11-27' && view.coverInputs.excerpt.value === 'Archive summary', 'Fill from note explicitly imports the four standard note fields');
    view.platformButtons.get('wechat').click(); await ready();
    const secondEditor = leaf.view.editor;
    const passage = 'Another live document.';
    const offset = secondEditor.getValue().indexOf(passage);
    secondEditor.setSelection(secondEditor.offsetToPos(offset), secondEditor.offsetToPos(offset + passage.length));
    let activate;
    app.workspace.trigger('editor-menu', { addSeparator() {}, addItem(build) {
      let title;
      const item = { setTitle(value) { title = value; return item; }, setIcon() { return item; }, setSection() { return item; },
        setDisabled() { return item; }, onClick(action) { if (title === 'Open Patch Publisher') activate = action; return item; } };
      build(item);
    } }, secondEditor, leaf.view);
    if (!activate) throw Error('Publisher missing from editor menu');
    activate();
    await until(() => view.selection === passage && view.result && !view.result.text.includes('Next note'), 'Selected passage');
    check(view.result.text.includes(passage), 'Editor context menu previews only the selected passage');
    app.commands.executeCommandById('patches:open-patch-publisher');
    await until(() => view.selection === undefined && view.result?.text.includes('Next note'), 'Whole note preview');
    check(true, 'Reopening the command resumes the full live note');
    // Use a local-only note for Live Preview so Obsidian itself never requests the external image fixture.
    await leaf.setViewState({ type: 'markdown', state: { file: cropNote.path, mode: 'source', source: false } });
    await until(() => view.result?.file === cropNote, 'Crop example opened');
    view.platformButtons.get('rednote').click(); await ready();
    const savedCrop = () => app.metadataCache.getFileCache(cropNote)?.frontmatter?.[cropProperty];
    check(Array.isArray(savedCrop()) && view.crop.zoom === 1 && view.crop.x === 49 && view.crop.y === 100, 'The existing numeric list opens with the original crop');
    const oldPng = Buffer.from(await view.displayed.arrayBuffer());
    await view.saveLayout();
    await until(() => savedCrop() === '1x 49% 100%', 'Crop saved as text');
    leaf.view.editor.scrollTo(null, 0);
    await until(() => {
      const row = leaf.view.contentEl.querySelector('.metadata-property[data-property-key="' + cropProperty + '"]');
      const text = row?.querySelector('.metadata-property-value [contenteditable="true"]');
      const warning = row?.querySelector('.metadata-property-warning-icon');
      return text?.textContent === savedCrop() && text.getBoundingClientRect().height > 0 && !warning?.getClientRects().length;
    }, 'Editable crop in Obsidian Properties');
    view.schedule(); await ready();
    check(oldPng.equals(Buffer.from(await view.displayed.arrayBuffer())), 'Properties shows editable crop text without a type warning and the rendered PNG stays identical');
    view.stage.querySelector('figcaption button').click(); await ready();
    await view.saveLayout();
    await until(() => savedCrop() === undefined, 'Reset crop removed');
    await ready();
    check(view.crop.zoom === 1 && view.crop.x === 50 && view.crop.y === 50, 'Saving a reset removes the crop property and uses the centered framing');
    if (network) check(requests.length === 0, 'Both platforms complete with networking disabled and no HTTP(S) requests');
  } finally {
    if (network) { network.off('message', onNetwork); if (network.isAttached()) network.detach(); }
    for (const pane of panes()) pane.detach();
    await leaf.view.save?.();
    if (source && await app.vault.read(source) !== original) await app.vault.modify(source, original);
    if (await app.vault.read(cropNote) !== originalCropNote) await app.vault.modify(cropNote, originalCropNote);
    for (const file of outputs) await app.vault.delete(file, true);
    app.saveLocalStorage(key, previousPrefs ?? null);
    if (clip) { clipboard.clear(); if (Object.keys(clip).length) clipboard.write(clip); }
  }
})
