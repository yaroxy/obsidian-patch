# Review unused images

Available in the 0.10.0 release candidate. Run **Patches: Review unused images** to see vault images with no references found. Each row shows the filename, vault path and a thumbnail. Click a thumbnail to inspect it at full size.

1. Select the images you want to remove. Every row starts unchecked. **Close** leaves the files in place.
2. Choose **Move to trash**. Patches checks the selection again and keeps images that have been linked, edited, renamed or replaced since the preview.
3. Read the counts of moved and kept images. Choose **Refresh** to scan again with an empty selection.

## Recover an image

The destination follows **Settings → Files and links → Deleted files**. For system trash, use your operating system’s restore command. For Obsidian trash, show hidden files in your file manager and move the image from the vault’s `.trash` folder back to its original path. With **Permanently delete** selected, cleanup stops and keeps the images.

## What the preview can find

The scan covers Obsidian links, saved Markdown, Canvas and other supported vault text files, plus open editor buffers. A cover image linked from a Publisher property counts as used. Images used by external tools or hidden plugin settings can still appear in the list. Exported card PNGs can also appear if no note links to them. Leave those rows unchecked to keep them.
