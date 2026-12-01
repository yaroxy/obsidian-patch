import { Modal } from 'obsidian';

export function openPublisherGuide(app) {
  const guide = new Modal(app);
  guide.setTitle('Patch Publisher user guide');
  const body = guide.contentEl;
  body.addClass('obsidian-patch-publisher-guide');
  const section = (title, content) => {
    body.createEl('h3', { text: title });
    body.createEl('p', { text: content });
  };
  section('Start with a note', 'Open a Markdown note and run Open Patch Publisher. The preview follows your edits. To copy just a passage, select it and open Patch Publisher from the editor context menu.');
  section('WeChat articles', 'In Layout settings, choose a preset or custom theme color, font and section heading style. Open Typography spacing or Advanced options to adjust paragraphs, quotes, headings, code blocks and image captions. Copy rich text and Save HTML use the styles in the preview.');
  section('RedNote covers', 'Open Layout settings → Cover to choose a local image and edit the title, author, date and summary. Fill from note restores publishing properties and fills missing fields from the current note. Save layout to note writes the edited text to its publishing properties.');
  section('RedNote cards', 'Use Style to choose a theme and aspect ratio. On the cover photo, drag to reposition and scroll to zoom from 100% to 300%. On touchscreens, hold and drag or pinch. Save layout to note stores the crop as text, for example 1x 49% 100% (zoom, horizontal position, vertical position). Use Reset crop beneath the cover to center it again.');
  section('Manual page breaks', 'Put one of these markers on its own line between paragraphs. The HTML rule also adds a print break in WeChat HTML.');
  body.createEl('pre').createEl('code', { text: '===\n<!-- card:break -->\n<hr style="break-after: page">' });
  section('Copy and export', 'Copy caption copies the text. Copy current image copies the visible card. Export all PNGs writes numbered 1080 px-wide images to a new folder, starting with the cover when enabled.');
  section('Settings for this vault', 'Open Settings → Patches → Patch Publisher to set the export folder and WeChat CSS. An empty export folder saves beside the note. Use local vault images for offline output.');
  section('Settings for one note', 'Set optional patch-publisher- properties in the note. A leading H1 supplies the default title, followed by the filename. Save layout to note writes the current platform’s layout and any RedNote cover crop.');
  body.createEl('pre').createEl('code', { text: '---\npatch-publisher-title: Morning walk\npatch-publisher-cover: "[[Photos/cover.png]]"\npatch-publisher-wechat-images:\n  - "[[Photos/cover.png]]"\npatch-publisher-wechat-theme: serif\npatch-publisher-wechat-color: "#136947"\npatch-publisher-rednote-theme: dark-gold\npatch-publisher-rednote-ratio: "3:4"\npatch-publisher-date: "2026-12-01"\n---' });
  guide.open();
}
