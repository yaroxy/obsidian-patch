# Note properties

Properties let a note opt into a feature or override a global setting. Add them in Obsidian’s Properties interface or YAML frontmatter.

| Property | Accepted value | Effect |
| --- | --- | --- |
| `patch-heading-numbering` (0.8.0) | `decimal`, `zh-report`, `en-outline`, `continuous` or `false` | Selects [section numbering](../features/heading-levels.md#heading-numbering) for this note. Omit it to inherit the vault preference. |
| `patch-heading-numbering` (0.9.0) | One text value, e.g. `decimal start=10 level=2 depth=1` | Set the style and optionally the first number, starting heading level and maximum depth. Omitted options inherit the vault defaults. [Examples](../features/heading-levels.md#per-note-numbering-options) |
| `patch-line-width` | Whole number from 500–2000, or a string such as `"1100px"` | Overrides the readable width for the pane showing this note. |
| `patch-banner` | A quoted vault link, such as `"[[assets/kyoto-cover.jpg]]"` | Uses that vault image, animation, or video as the note cover. |
| `patch-banner-width` (0.5.0) | Whole percentage from 10 to 100, such as `65` or `"65%"` | Centers this note’s cover at that percentage of the pane. Omitted or invalid values use the vault cover width. |
| `github` | `true` | Includes the note in GitHub callout compatibility counting. |

## One note, two appearance choices

```yaml
---
patch-line-width: 1100
patch-banner: "[[assets/kyoto-cover.jpg]]"
patch-banner-width: 65
---
```

Enable **Settings → Editor → Readable line length** for a text column up to 1100 px wide. In 0.5.0, the cover independently uses 65% of the pane in Reading view and Live Preview.

## Preparing a note for GitHub

```yaml
---
github: true
---
```

This enables compatibility feedback. It does not publish or upload the note. You can opt in entire folders through **Callouts → GitHub folders** instead.

## Publishing properties

These properties are available in the 0.10.0 release candidate.

All publishing properties are optional. In the Properties editor, enter an image as `[[assets/cover.png]]`. In YAML source, quote the wikilink to keep it as text. **Save layout to note** writes the settings for the current platform. [Patch Publisher guide](../features/publisher.md)

| Property | Example value | Used for |
| --- | --- | --- |
| `patch-publisher-title` | `A walk by the river` | Publishing title. Defaults to a leading H1, then the filename. |
| `patch-publisher-author` | `R. Lin` | Public byline. |
| `patch-publisher-date` | `"2026-12-01"` | RedNote cover date. |
| `patch-publisher-excerpt` | `Three stops on the riverbank` | RedNote cover summary and WeChat HTML description. |
| `patch-publisher-cover` | `"[[assets/cover.png]]"` | Vault image for the cover. |
| `patch-publisher-wechat-images` | `['[[assets/first.png]]', '[[assets/second.png]]']` | Ordered images for the WeChat image-post layout. |
| `patch-publisher-wechat-theme` | `serif` | WeChat article theme. |
| `patch-publisher-wechat-color` | `teal` or `"#136947"` | WeChat accent color. |
| `patch-publisher-rednote-theme` | `simple-white` | RedNote card theme. |
| `patch-publisher-rednote-ratio` | `"3:4"`, `"3:5"` or `"9:16"` | Card width to height. |
| `patch-publisher-rednote-cover-mode` | `adaptive`, `mixed`, `full-bleed` or `none` | Cover layout. The `none` value makes a text cover. |
| `patch-publisher-rednote-cover-crop` | `1x 49% 100%` | Zoom, horizontal position and vertical position, saved as a single text value. |

## Related syntax

`patch-mermaid` is a code-block language, not a note property. See [Mermaid diagrams](../features/mermaid.md) for a complete example.
