Patches 0.10.0 lets you use the same Obsidian note for a WeChat article and a set of RedNote image cards. Open the note and run **Patches: Open Patch Publisher**. Choose **WeChat → Copy rich text** to copy the styled article. Choose **RedNote → Export all PNGs** to save a numbered set of cards. Both work offline with images from your vault.

To start a new RedNote card at a particular paragraph, place this comment on a line of its own with a blank line on either side.

```md
The first card ends here.

<!-- card:break -->

The next card starts here.
```

There’s also a separate **Patches: Review unused images** command. Click a thumbnail for the full-size image, select the files you want to move, then choose **Move to trash**. Patches checks the references again and uses your configured system or Obsidian trash. If permanent deletion is enabled, the files stay in place.

Thanks to 林小卫 (DavidLam), whose MIT-licensed Obsidian WeChat Converter provided the article and card rendering adapted for Patch Publisher. [Original project](https://github.com/DavidLam-oss/obsidian-wechat-converter)

[0.10.0 release notes and downloads](https://github.com/yaroxy/obsidian-patch/releases/tag/0.10.0) · [Patch Publisher guide](https://yaroxy.github.io/obsidian-patch/features/publisher.html) · [Image cleanup guide](https://yaroxy.github.io/obsidian-patch/features/image-cleanup.html)
