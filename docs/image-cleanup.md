# Review unused images

Run **Patches: Review unused images** from the command palette. The review shows each candidate’s thumbnail, filename and vault path. Click the thumbnail to inspect the image at full size. Tick individual rows or use **Select all**, then untick the images you want to keep. **Close** dismisses the review. **Refresh** scans again and clears the selection.

**Move to trash** rechecks references for the selected images and skips files that have been linked, replaced, renamed or modified since the preview. If a reference source cannot be read, the scan stops before moving any files. If source documents change during the operation, the remaining files stay in place. The result reports how many selected images moved and how many were kept.

The destination follows **Settings → Files and links → Deleted files**. Use your operating system’s restore command for system trash. For Obsidian trash, show hidden files in your file manager and move the image from the vault’s `.trash` folder back to its original path. If the preference is **Permanently delete** or a recoverable destination cannot be confirmed, the command stops and keeps the remaining images.

## Reference coverage

The command reviews the image formats supported by Patch Banner, including PNG, JPEG, WebP, GIF, APNG, AVIF, BMP and SVG. It uses Obsidian’s resolved links and checks saved Markdown, Canvas, Bases, HTML, CSS, SVG, JSON, Excalidraw and plain text files in the vault. It also reads open text editors and protects images open in a workspace pane.

Filename matching includes vault paths, wiki embeds, percent-encoded filenames and plain property values such as `patch-publisher-cover`, `patch-publisher-wechat-images` and `patch-banner`. An ambiguous filename protects every matching image. The review covers files visible to Obsidian. Hidden plugin data, external tools, dynamic queries and intended future uses can reference an image that appears unused. Exported RedNote cards may therefore appear in the review. Keeping a row unchecked preserves it for this run.
