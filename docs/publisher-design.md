# Patch Publisher

Open a Markdown note and run **Patches: Open Patch Publisher**, or use the ribbon button. The preview opens beside the editor on desktop and in a tab on mobile. It follows edits and note switches. To work on one passage, select it and use **Open Patch Publisher** in the editor context menu. That preview holds the selected text until you switch notes or run the command again.

| Platform | Preview | Output |
| --- | --- | --- |
| WeChat | Eight themes, phone or article width, Article or Image post layout | **Copy rich text** supplies both HTML and plain text. **Save HTML** writes a self-contained article with inline styles, local images and SVG formulas. |
| RedNote | Seventeen themes, optional cover, automatic and manual pagination | **Copy caption**, **Copy current image** and **Export all PNGs** use the current preview. PNGs are 1080 px wide and 1440, 1800 or 1920 px high. |

Select **Layout settings** in the preview to change the current platform’s theme, typography, page or cover. In wide panes the settings sit beside the preview. In panes narrower than 640 px they occupy the pane until you choose **Done**. The document icon in the toolbar opens the English user guide offline.

In WeChat, choose one of eight **Theme color** swatches or a **Custom color**. **Section headings** styles level-two headings as numbered sections, badges or Zen dividers. **Typography spacing** adjusts line height, paragraph gap and letter spacing. Clear a spacing field to follow the current theme again. **Advanced options** controls quotes, colored headings, justification, code styling, line numbers and image captions. Preview, rich-text copy and HTML export use these settings.

In RedNote, **Layout settings → Cover** contains the image source and the cover title, author, date and summary. You can edit these fields for the current preview. **Fill from note** discards manual edits, reads the publishing fields and fills missing values from the note’s ordinary title, author, ISO date, description or excerpt. A leading H1 or the filename supplies a fallback title. **Save layout to note** writes edited cover text to the shared publishing properties. An empty author, date or summary removes that property on save.

Open **Settings → Patches → Patch Publisher** to set the vault export folder, select a WeChat stylesheet, enter custom CSS or open the same guide. Each export gets a new file or folder beside the source note unless you choose an export folder. RedNote numbers the files starting at `001.png`, including the cover when enabled.

On a RedNote cover photo, drag to reposition or use the wheel to zoom between 100% and 300%. On a touchscreen, hold and drag to pan or pinch to zoom. With keyboard focus on the image, use the arrow keys to move, + or − to zoom and Enter to apply. **Reset crop** below the cover centers it at its original scale. The crop applies to the cover image in preview, clipboard and PNG export. Select **Save layout to note** to keep it when you reopen the note.

## Note properties

All properties are optional. Note properties take precedence over the device’s vault defaults. **Save layout to note** writes the current platform’s theme, the WeChat accent color, or the RedNote ratio, cover mode, chosen attachment, crop and edited cover text. Other WeChat typography and advanced options are remembered for this vault on this device.

| Property | Value |
| --- | --- |
| `patch-publisher-title` | Publishing title. Defaults to a leading H1, then the note filename. |
| `patch-publisher-author` | Public byline. |
| `patch-publisher-excerpt` | WeChat HTML description and RedNote cover summary. |
| `patch-publisher-cover` | Vault image path or quoted image wikilink. |
| `patch-publisher-date` | RedNote cover date in `YYYY-MM-DD` format. |
| `patch-publisher-wechat-theme` | Article theme ID, such as `wechat` or `serif`. |
| `patch-publisher-wechat-color` | A preset (`blue`, `green`, `purple`, `orange`, `teal`, `rose`, `ruby` or `slate`) or a quoted hex color such as `"#136947"`. |
| `patch-publisher-wechat-images` | Ordered YAML list of vault images for **WeChat layout → Image post**. |
| `patch-publisher-rednote-theme` | Card theme ID, such as `simple-white` or `dark-gold`. |
| `patch-publisher-rednote-ratio` | `"3:4"` (default), `"3:5"` or `"9:16"`. |
| `patch-publisher-rednote-cover-mode` | `adaptive`, `mixed`, `full-bleed` or `none`. The last option makes a text cover. Turn off **Include cover page** to omit the cover. |
| `patch-publisher-rednote-cover-crop` | Text, for example `1x 49% 100%`. Enter zoom (1–3x), horizontal position (0–100%) and vertical position (0–100%) in that order. **Save layout to note** converts an existing numeric list to text with the same crop. Saving a reset crop removes the property. |

In the Obsidian Properties editor, enter image links as `[[02-Areas/Social/posts/assets/elon-rumor.png]]`. In Markdown source, quote each wikilink so YAML preserves it as text. The cover picker saves this format.

```yaml
patch-publisher-cover: "[[02-Areas/Social/posts/assets/elon-rumor.png]]"
patch-publisher-wechat-images:
  - "[[02-Areas/Social/posts/assets/elon-rumor.png]]"
```

## Page breaks

Place a break on a line of its own with a blank line on either side. Use `===` for a short RedNote break or `<!-- card:break -->` for a break hidden in regular Markdown previews. The HTML form below starts a new RedNote card and also sets a print break in exported WeChat HTML. A standalone `---` in the body draws a thematic rule. Code blocks preserve these markers as literal text.

```md
First card.

<hr style="break-after: page">

Next card.
```

## Rendering and privacy

Patch Publisher reads the active editor buffer or the saved file in Reading View. It resolves raster images against the note’s vault path. External or missing images become text placeholders. Local reads are limited to 10 MiB per image and 30 MiB per render. The parser omits private Obsidian and HTML comments outside code. WeChat renders formulas using bundled MathJax and code using Highlight.js. Card layouts retain formulas and code as text. The clipboard contains only the rendered selection or article. Receiving apps may adjust formatting when pasting.

The feature lives in `src/features/publisher/`. The article renderer compiles and filters CSS before adopting its output into the preview. Card pagination measures the document in an isolated frame and captures pages locally. Preview, copy and export share the same PNG renderer. The Patches view owns editor subscriptions and cancels superseded renders. Export retains the chosen layout until all files have been written.

Keep the sample note and image together in your vault. [Sample Markdown](examples/离线排版测试.md) · [Local image](examples/河岸路线.png) · [Native validation](integration-testing.md)
