<div align="center">

# Patches

Focused fixes and enhancements for Obsidian.

Edit tables and callouts, shape your reading space, and make diagrams and exported PDFs more useful.

[![Obsidian](https://img.shields.io/badge/Obsidian-1.15.0%2B-7C3AED?logo=obsidian&logoColor=white)](https://obsidian.md/) [![Build](https://github.com/yaroxy/obsidian-patch/actions/workflows/build.yml/badge.svg)](https://github.com/yaroxy/obsidian-patch/actions/workflows/build.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**[Install](#installation) · [Website](https://yaroxy.github.io/obsidian-patch/) · [User guide](https://yaroxy.github.io/obsidian-patch/getting-started.html) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/yaroxy/obsidian-patch/issues)**

</div>

![A Kyoto travel note combining an autumn banner, a merged itinerary table, and a callout with tinted code backgrounds and syntax highlighting](docs/images/home-overview.png)

One note, a few improvements: a [vault-image banner](https://yaroxy.github.io/obsidian-patch/features/banner.html), a [grouped itinerary](https://yaroxy.github.io/obsidian-patch/features/tables.html), and [code that fits its callout](https://yaroxy.github.io/obsidian-patch/features/callouts.html).

## New in 0.10.0

Open a Markdown note and run **Patches: Open Patch Publisher**. WeChat offers eight article themes, preset or custom accent colors, section heading styles, rich-text copy and standalone HTML. RedNote offers 17 card themes and numbered 1080 px-wide PNGs. Open **Layout settings → Cover** to edit the title, author, date and summary, then drag and zoom the cover photo in the preview. Both platforms work offline with local images, including property wikilinks. The document icon opens the user guide. Vault-wide options are under **Settings → Patches → Patch Publisher**. [Patch Publisher guide](https://yaroxy.github.io/obsidian-patch/features/publisher.html) · [Chinese sample note](docs/examples/离线排版测试.md) · [Sample image](docs/examples/河岸路线.png)

Run **Patches: Review unused images** to see local thumbnails and vault paths. Click a thumbnail to inspect it at full size. All images start unchecked. **Move to trash** rechecks your selection and uses the system or Obsidian trash configured under **Settings → Files and links → Deleted files**. If you chose permanent deletion, the command keeps the images. [Image cleanup guide](https://yaroxy.github.io/obsidian-patch/features/image-cleanup.html) · [0.10.0 release notes and downloads](https://github.com/yaroxy/obsidian-patch/releases/tag/0.10.0)

## New in 0.9.0

Use **Settings → Patches → Editor → Heading numbering → This note…** to number a single note. For example, choosing Decimal hierarchy and starting at 10 saves just `patch-heading-numbering: decimal start=10` and displays **10 Methods** and **10.1 Materials**. Automatic numbers use bold text and a subtle theme-accent tint. [Note properties and examples](https://yaroxy.github.io/obsidian-patch/features/heading-levels.html#per-note-numbering-options)

![Per-note numbering options showing a first number of 10 and a live preview](docs/images/heading-numbering-note-settings.png)

On desktop, dragging the window with Line Width enabled now avoids repeated checks of the same minimum size. The central workspace keeps its 500 px minimum as the sidebars narrow. [Window sizing guide](https://yaroxy.github.io/obsidian-patch/features/line-width.html#desktop-window-width) · [0.9.0 release notes and downloads](https://github.com/yaroxy/obsidian-patch/releases/tag/0.9.0)

## Features

Find appearance and editing options under **Settings → Patches**, and Git commands in the desktop command palette.

- **Callouts**
  - [Edit, preview, and unwrap callouts](https://yaroxy.github.io/obsidian-patch/features/callouts.html). Set icons and colors by type, tint code backgrounds, and [check folders for GitHub compatibility](https://yaroxy.github.io/obsidian-patch/features/callouts.html#github-folders).
- **Editor**
  - Display section numbers in Live Preview and Reading View. Moving a section updates its number and preserves links to the heading. [Heading numbering guide](https://yaroxy.github.io/obsidian-patch/features/heading-levels.html#heading-numbering)
  - [Active line](https://yaroxy.github.io/obsidian-patch/features/active-line.html) marks the current line in the margin and highlights its line number. In a Git vault, consecutive additions or edits form a continuous colored bar beside it.
  - [Show H1–H6 labels](https://yaroxy.github.io/obsidian-patch/features/heading-levels.html) beside the first line of each heading. Live Preview shares the extra heading space evenly above and below the text.
- **Git on desktop**
  - [Compare edits with the last commit](https://yaroxy.github.io/obsidian-patch/reference/commands.html#compare-a-note-with-git), including unsaved text. Click a margin marker to open that change.
- **HTML Tables**
  - [Convert between Markdown and HTML tables](https://yaroxy.github.io/obsidian-patch/features/tables.html). Edit merged cells and captions, and choose a font for inline code in HTML cells.
- **Line Width**
  - [Adjust the reading column](https://yaroxy.github.io/obsidian-patch/features/line-width.html) globally or for a single note. On desktop, Line Width keeps at least 500 px between the sidebars when resizing the window.
- **Math Format**
  - [Indent and align display formulas](https://yaroxy.github.io/obsidian-patch/features/math-format.html).
- **Patch Banner**
  - [Add a note cover](https://yaroxy.github.io/obsidian-patch/features/banner.html) using an image, animation, or video from the vault. Set its width per note.
- **Patch Icons**
  - [Customize file and folder icons](https://yaroxy.github.io/obsidian-patch/features/icons.html) with Lucide icons, brand marks, and colors.
- **Patch Mermaid**
  - [Number and animate flowchart steps](https://yaroxy.github.io/obsidian-patch/features/mermaid.html#number-the-steps-in-a-flowchart). Check every diagram in a note and jump to syntax errors.
- **PDF Export**
  - [Add PDF navigation](https://yaroxy.github.io/obsidian-patch/features/pdf-export.html) with bookmarks and links to headings in the same note on desktop.

## Installation

Requires **Obsidian 1.15.0 or later**. [Patches is available in the Community Directory](https://community.obsidian.md/plugins/patches).

1. Open **Settings → Community plugins → Browse**.
2. Search for **Patches**, then select **Install** and **Enable**.
3. Open **Settings → Patches** to choose your settings.

With Obsidian Sync Standard, install Patches on each device. Its bundled diagram renderer makes `main.js` larger than the plan’s 5 MB per-file limit.

For diagrams that use `logos:` or `material-icon-theme:` icons, choose **Install** under **Settings → Patches → Patch Mermaid** once per pack version. [Diagram icon packs](https://yaroxy.github.io/obsidian-patch/features/mermaid.html#install-diagram-icons)

For manual installation, download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/yaroxy/obsidian-patch/releases/latest). Put them in `<vault>/.obsidian/plugins/patches/`, reload Obsidian, and enable Patches.

Official releases contain the **Community** build with bundled Mermaid. To bundle a different version yourself, see [Choose a Mermaid version](#choose-a-mermaid-version). The optional [Full branch](https://github.com/yaroxy/obsidian-patch/tree/codex/full) adds remote Mermaid versions for manual source builds. Both use the same plugin ID; installing one replaces the other.

## Try it

Enable Obsidian’s **Settings → Editor → Readable line length**, then give one note a wider column:

```yaml
---
patch-line-width: 1100
---
```

Other notes keep their global width. See [note properties](https://yaroxy.github.io/obsidian-patch/reference/properties.html), [commands](https://yaroxy.github.io/obsidian-patch/reference/commands.html), and [views and platforms](https://yaroxy.github.io/obsidian-patch/reference/compatibility.html) for more examples and scope.

## Network and privacy

The Community build runs its bundled Mermaid code locally. Patches downloads version-pinned diagram icon JSON from **jsDelivr** when you install a pack or repair a damaged copy. Installed packs load locally. Selecting **Install** or **Update** for Simple Icons downloads the catalog and brand-color JSON from the same service. Opening the picker and searching installed icons work offline. Search terms, note contents and file names stay on the device. On desktop, Patches checks the vault and its parent directories for Git metadata to find the working tree. To compare a note with its last commit, it reads the local repository’s Git objects, which can reside outside the vault.

The optional Full build can download and execute Mermaid/ELK JavaScript from jsDelivr when Latest or Custom is selected, with access to Obsidian. The cover picker lists vault media locally, and Iconize import reads settings within the vault. Patches has no analytics or telemetry. See [network and privacy](https://yaroxy.github.io/obsidian-patch/privacy.html) for details.

## Help

For questions or examples from your own notes, join the [Patches forum discussion](https://forum.obsidian.md/t/patches-focused-fixes-and-enhancements-for-everyday-obsidian-use/121923). For a reproducible problem, include your Obsidian and Patches versions, OS, theme, view mode, steps, and a small example or recording. [Troubleshooting](https://yaroxy.github.io/obsidian-patch/troubleshooting.html) · [Report a bug](https://github.com/yaroxy/obsidian-patch/issues)

## Development

Use Node.js **22 or later**:

```bash
npm ci
npm test
npm run build       # community plugin → dist/community/
npm run docs:dev    # local documentation preview
npm run docs:build  # static site → site/.vitepress/dist/
```

Install the three plugin files from `dist/community/` into the vault’s `patches` directory and reload the plugin. Integration checks deploy to `dev-vault` and create temporary fixtures; read [integration testing](docs/integration-testing.md) first.

See [AGENTS.md](AGENTS.md) for feature design references, [release documentation](docs/releases.md) for the plugin workflow, and [documentation maintenance](docs/site-design.md) for the website.

Design research covers an independent PDF preview tab and incremental bilingual translation. The PDF experiment is awaiting scope review, and translation implementation is deferred. [PDF pagination research](docs/pdf-pagination-prototype.md#独立标签页-pdf-预览调研2026-11-18) · [Incremental translation research](docs/code-block-lint-and-bilingual-translation.md#incremental-translation-research)

### Choose a Mermaid version

In a separate checkout of the Patches release you want to build, replace `12.1.0` below with your chosen exact version. The install saves it in that checkout’s package and lockfile.

```sh
npm install --save-exact mermaid@12.1.0
npm test
npm run build
npm run check:release
```

Official release testing covers the pinned version. Other versions can change diagram syntax, layout, or ELK compatibility. Before using the build in your own notes, run `node scripts/test-mermaid.mjs /absolute/path/to/dev-vault` in a [prepared development vault](docs/integration-testing.md) and try your own diagrams. **Settings → Patches → Patch Mermaid** shows the version actually bundled.

## Acknowledgments

**Patch Publisher** adapts article themes, Markdown rendering, RedNote card layouts, cover cropping and the phone preview from **Obsidian WeChat Converter** by 林小卫 (DavidLam). The source and distributed plugin include the upstream MIT copyright and license notice. [Original project](https://github.com/DavidLam-oss/obsidian-wechat-converter) · [License at the adapted revision](https://github.com/DavidLam-oss/obsidian-wechat-converter/blob/317a083e22b1fc5b35a0105f44fa0ad19bc945ac/LICENSE) · [Included notice](THIRD-PARTY-NOTICES.md#obsidian-wechat-converter)

**Line Width** was inspired by Mugisho Mugisho’s Editor Width Slider. Patches implements its own per-pane width and desktop workspace minimum. **Patch Icons** was inspired by Florian Woelki’s Iconize. Its importer reads Iconize settings and follows its icon-name conversion convention. [Editor Width Slider (MIT)](https://github.com/MugishoMp/obsidian-editor-width-slider/blob/master/LICENSE) · [Iconize (MIT)](https://github.com/FlorianWoelki/obsidian-iconize/blob/main/LICENSE) · [Included notices](THIRD-PARTY-NOTICES.md)

The desktop note comparison uses [jsdiff](https://github.com/kpdecker/jsdiff) (BSD-3-Clause).

Patch Icons uses Obsidian’s Lucide icons (ISC, with MIT terms for Feather-derived designs). Simple Icons releases its collection under CC0. Individual brand icons may have their own license and trademark guidelines. Mermaid uses Iconify packs. [Lucide licenses](https://lucide.dev/license) · [Simple Icons licensing and trademarks](https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md) · [Iconify](https://iconify.design/)

## License

[MIT](LICENSE).
