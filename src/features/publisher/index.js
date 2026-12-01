import { EditorView } from '@codemirror/view';
import { editorInfoField, MarkdownView, Notice, Platform } from 'obsidian';
import { openPublisherGuide } from './guide.js';
import { normalizeSettings } from './settings.js';
import { PublisherView, VIEW_ID } from './view.js';

const PREFERENCES = 'obsidian-patch-publisher-preferences';
const COMMAND = 'Open Patch Publisher';

export function registerPatchPublisher(plugin) {
  const { app } = plugin;
  const { workspace } = app;
  const publisher = {
    preferences: normalizeSettings(app.loadLocalStorage(PREFERENCES)),
    openGuide() { openPublisherGuide(app); },
    setPreference(key, value) {
      this.preferences[key] = value;
      app.saveLocalStorage(PREFERENCES, this.preferences);
      if (key !== 'folder') {
        for (const leaf of workspace.getLeavesOfType(VIEW_ID)) {
          if (leaf.view instanceof PublisherView && !leaf.view.cards) leaf.view.schedule(150);
        }
      }
    },
    async persist() { app.saveLocalStorage(PREFERENCES, this.preferences); },
  };
  plugin.registerView(VIEW_ID, leaf => new PublisherView(leaf, publisher));
  plugin.registerEditorExtension(EditorView.updateListener.of(update => {
    if (!update.docChanged) return;
    const info = update.state.field(editorInfoField, false);
    for (const leaf of workspace.getLeavesOfType(VIEW_ID)) {
      const view = leaf.view;
      if (view instanceof PublisherView && view.selection === undefined && info?.file === view.file
          && view.source?.contentEl.contains(update.view.dom)) view.schedule(250);
    }
  }));

  let opening;
  let revision = 0;
  async function open(source = workspace.getActiveViewOfType(MarkdownView), selection) {
    const request = ++revision;
    try {
      let leaf = workspace.getLeavesOfType(VIEW_ID)[0];
      if (!leaf && !opening) {
        leaf = !Platform.isMobile && source ? workspace.createLeafBySplit(source.leaf, 'vertical') : workspace.getLeaf('tab');
        opening = leaf.setViewState({ type: VIEW_ID }).then(() => leaf).finally(() => { opening = undefined; });
      }
      leaf = await (opening ?? leaf);
      if (request !== revision || !leaf) return;
      await workspace.revealLeaf(leaf);
      if (request !== revision || !(leaf.view instanceof PublisherView)) return;
      if (source?.file) {
        leaf.view.follow(source, selection, true);
        if (!Platform.isMobile && source.leaf.parent && source.leaf.parent !== leaf.parent) {
          workspace.setActiveLeaf(source.leaf, { focus: true });
        }
      }
    } catch (error) { new Notice('Could not open Patch Publisher: ' + error.message); }
  }
  plugin.addCommand({ id: 'open-patch-publisher', name: COMMAND, icon: 'panels-left-right', callback: () => open() });
  plugin.addRibbonIcon('panels-left-right', COMMAND, () => open());
  plugin.registerEvent(workspace.on('editor-menu', (menu, editor, info) => {
    const source = info instanceof MarkdownView ? info : workspace.getActiveViewOfType(MarkdownView);
    if (source?.file && source.file === info.file) menu.addItem(item => item.setTitle(COMMAND)
      .setIcon('panels-left-right').onClick(() => open(source, editor.getSelection() || undefined)));
  }));
  plugin.register(() => { revision++; });
  return publisher;
}
