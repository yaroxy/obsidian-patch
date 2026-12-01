# Patch Publisher

Available in development builds. Open a Markdown note and run **Patches: Open Patch Publisher**. The preview follows the note as you edit it. To preview one passage, select it and choose **Open Patch Publisher** from the editor context menu.

## Copy a WeChat article

Choose **WeChat**, open **Layout settings**, then select a theme and accent color. You can also change section headings and paragraph spacing. Choose **Copy rich text** to paste the styled article into your editor, or **Save HTML** to keep a standalone file. The receiving editor can change how pasted content looks.

## Export RedNote cards

Choose **RedNote** for a paginated preview. In **Layout settings → Cover**, set the title, author and date, and choose a vault image if you want one. Drag the cover photo to reposition it and scroll to zoom. **Save layout to note** keeps the crop and cover settings for the next time you open the note.

Publisher paginates long passages automatically. Try this short note to start the second passage on a new card. With the cover enabled, the export contains a cover followed by the two body cards.

```md
---
patch-publisher-title: A walk by the river
patch-publisher-rednote-ratio: "3:4"
---

The morning market opens at eight.

<!-- card:break -->

Cross the bridge for a view of the river.
```

**Copy caption** copies the text. **Copy current image** copies the selected card. **Export all PNGs** saves numbered files starting with `001.png`. At the 3:4 ratio, each card is 1080 × 1440 px. Exports go beside the note unless you set an export folder under **Settings → Patches → Patch Publisher**. [Per-note settings](../reference/properties.md#publishing-properties-in-development)

## Local images and offline help

Use images from your vault. External images appear as placeholders. To try the illustrated sample, save the Markdown file and its PNG in the same vault folder. The document button in the Publisher toolbar opens the guide offline. [Sample note and PNG](https://github.com/yaroxy/obsidian-patch/tree/f796e27dde1575d8b040c7a6e44f12420162ce69/docs/examples)

Patch Publisher adapts the article themes, Markdown rendering, card layouts, cover cropping and phone preview from Obsidian WeChat Converter by 林小卫 (DavidLam), licensed under MIT. [Original project](https://github.com/DavidLam-oss/obsidian-wechat-converter) · [Upstream license](https://github.com/DavidLam-oss/obsidian-wechat-converter/blob/317a083e22b1fc5b35a0105f44fa0ad19bc945ac/LICENSE)
