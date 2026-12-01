# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.10.0] - 2026-12-02

### Added

- Review unused vault images with thumbnails and full-size previews, select individual files and move them to the configured system or Obsidian trash after a fresh reference check. The command keeps images when permanent deletion is enabled.
- Add Patch Publisher for offline WeChat and RedNote previews. Copy rich articles, captions or card images, save standalone HTML and export numbered PNGs. Notes can choose their own themes, covers and page breaks.
- Drag or zoom RedNote cover images and save the crop with the note. Open the offline user guide from the preview toolbar or the new Patch Publisher settings group, which also holds the export folder and WeChat CSS.
- Choose a WeChat accent, section heading style, typography and advanced rendering options. Edit RedNote cover text and dates in the preview and save chosen images as Obsidian wikilinks.

### Fixed

- Save the RedNote cover crop as an editable Obsidian Text property. Saving the layout of an existing note converts its numeric list and preserves the framing.
- Keep Patch Publisher’s layout settings beside the preview in wide panes and on a dedicated screen in narrow panes.

## [0.9.0] - 2026-11-25

### Added

- Set the first heading number, starting heading level and maximum depth for one note under **Editor → Heading numbering → This note…**. The dialog previews and saves one text property, such as `patch-heading-numbering: decimal start=10`. Omitted options inherit the vault defaults.
- Display automatic heading numbers in bold on a lightly tinted, outlined badge in Live Preview, Reading View and the settings sample. The number column fits the bold vault font.

### Fixed

- Avoid stutter from repeated native window size queries while resizing the desktop window with Line Width enabled.

## [0.8.0] - 2026-11-25

### Added

- Display section numbers in Live Preview and Reading View using decimal hierarchy, Chinese report, English outline or continuous numbering. Enable **Editor → Heading numbering** for a vault or choose a preset for one note with `patch-heading-numbering`. The settings preview identifies conflicting handwritten numbers.

### Changed

- Keep the main desktop workspace at least 500 px wide when Line Width is enabled. Expanded sidebars shrink to their minimums when the window narrows and regain their selected widths when it widens.
- Place Git change markers between the line numbers and the active-line bar. Consecutive lines of the same change type share one continuous bar, including when text wraps.
- Give automatic heading numbers a subtle theme-aware background and align them to the start of a shared column in Live Preview, Reading View and the settings sample. Titles and their wrapped lines align in the next column.
- Install the optional Logos and Material Icon Theme diagram packs from **Patch Mermaid** settings after installing Patches. The bundled Mermaid renderer works offline. Each downloaded pack is verified, cached in the vault and immediately available to open diagrams.

### Fixed

- Recognize handwritten heading numbers in wiki link aliases and Markdown reference links.
- Include theme spacing in the desktop window minimum and preserve the 200 px minimum for both expanded sidebars when their preferred widths differ.
- Use the vault text font for heading numbers and keep native fold controls clickable beside the number column.
- Align the active-line bar with the heading text when Live Preview adds space above a heading.
- Balance the space above and below body headings in Live Preview and Reading View. Align the section number and H1–H6 label with the first line of a wrapped title.

## [0.7.0] - 2026-11-24

### Added

- Compare one note with its local Git `HEAD` on desktop using **View Git diff for this note**. The stacked view follows unsaved edits and navigates between changes.
- Automatically show Git change markers in visible Markdown editors when the desktop vault belongs to a working tree. Click a marker to open its change. **Toggle Git change markers for this vault** controls all editors on this device. Git commands appear only in eligible vaults.
- Choose Simple Icons for callout types, apply their brand color, and select theme or custom colors directly from swatches.
- The HTML table inline code font field suggests installed families on supported devices and shows a sample.

### Changed

- A one-time tip points to the optional brand catalog. Choose **Install** under **Patch Icons → Simple Icons** for the first download, then **Update** for later releases. Callouts, files and folders share one compressed catalog that can be searched offline after restarting Obsidian. Existing assignments work before installation.
- The Callout appearance panel opens wider, stacks controls in narrow windows and remembers its desktop size separately from the callout editor. The type field and its suggestions follow the Obsidian interface font.
- The inline code font also applies inside HTML table wrappers in Reading View and Live Preview.

## [0.6.0] - 2026-11-24

### Added

- Choose an installed font for inline code in HTML table cells under **HTML Tables → Inline code font**.
- Set a Lucide icon and color for each callout type under **Callouts → Type appearance**. Choose one of the eight theme colors or a custom color. The existing code background follows the chosen color.
- Convert standalone HTML tables back to Markdown pipe tables (`Convert HTML tables to Markdown` command, editor context menu, and **Convert to Markdown** inside `Edit HTML table`), auditing source-DOM losses, offering merged-cell / headerless / caption options, verifying every table through Obsidian's Markdown renderer, and supporting single-step undo across Source, Live Preview, and Reading View.
- Resize the HTML-to-Markdown preview from its bottom-right corner on desktop. Each vault remembers the preview size separately from the table and callout editors. Double-click the corner to restore the default.
- Suggest callout types inline when typing `> [!` in the editor, prioritizing GitHub alerts on GitHub-tracked notes.
- Prefix multi-line plain-text pastes inside a callout body with the callout's blockquote markers automatically in a single undoable edit.

### Changed

- Reduce the Community bundle size by using Mermaid 12’s built-in ELK layouts. The complete offline icon packs remain available.
- Share an in-progress Simple Icons download between the picker and the settings update button.
- Group visually identical callout aliases in the type picker and support filtering, choosing an alias, and entering a custom type. Header-only edits preserve the body byte for byte.
- Write newly inserted, selected, or reselected callout types in uppercase, including custom types. Editing other fields preserves the existing marker spelling. Types whose uppercase form would identify a different Obsidian type keep their spelling.

### Fixed

- Show each demo once in the Active Line and Heading Levels guides.
- Preserve and verify literal inline code in HTML table captions, headers and body cells during Markdown conversion, including repeated spaces and line breaks.
- Preserve existing line endings when saving a table in Reading View and allow unchanged CRLF tables to convert to Markdown with one-step undo.
- Keep callout and HTML table drafts open when saving conflicts with a concurrent edit, including a new paragraph appended to a callout in another pane. Callout conversion also retains its draft after a failed write.
- Give rich-text pastes in callouts to Obsidian and keep the latest callout preview when a slower render finishes.
- Keep the following callout paragraph at its original quote depth when pasting at the start of a line.
- Recheck the whole note before converting an HTML table to Markdown, including links to table IDs added in another pane while the preview was open. The preview reports discarded HTML comments and inline attributes.
- Keep merged cells in their original columns when converting HTML tables to Markdown through the visual editor, including cells that span to the end of a row group.
- Limit table editing and conversion to 50,000 expanded grid slots so a wide or sparsely filled table can be refused before allocating the full grid.
- Keep the conversion draft open if its Reading View tab closes or changes notes. A successful conversion can be undone in the source note.
- Preserve mixed line endings when editing a callout in Reading View. Changing its title leaves every other line byte-for-byte intact.
- Exclude HTML `<table>` tags inside YAML frontmatter, fenced or indented code, inline code, comments, display math, callouts, and list items when locating tables for editing or conversion, and avoid adding an extra trailing blank line at EOF.
- Keep tables and reference links available after an inline code example containing a literal comment opener such as `<!--` or `%%`.
- Render the callout live preview into an off-screen DOM buffer with per-render `Component` cleanup to eliminate white flicker, stale async overwrites, and leaked child components.

## [0.5.1] - 2026-11-19

### Fixed

- Preserve inline LaTeX when converting Markdown tables to HTML. Obsidian renders the formulas in Reading View and Live Preview. [View the converted table](https://github.com/yaroxy/obsidian-patch/blob/0.5.1/docs/images/inline-math-table.png)

## [0.5.0] - 2026-11-18

### Added

- **GitHub folders** suggests vault paths as you type. Select a folder to update the callout count for its notes and subfolders. When editing a comma-separated list, a selection replaces just the entry under the cursor.
- Set `patch-banner-width` on a note to use 10–100% of its pane width for the cover. Omitted or invalid values use the vault setting.
- Run **Check diagrams in this note** to check every `patch-mermaid` block with the active Mermaid version. It reads unsaved edits in the editor and the saved file in Reading view. **Jump** opens the source line and **Details** shows the parser message.

### Changed

- Show Mermaid 12.3.0’s numbered flowchart steps in the diagram guide and the Community Directory screenshot set.
- **Callouts on GitHub** shows each callout’s line and whether GitHub renders it as an alert or a plain blockquote. **Details** expands the reasons for one row. **Jump** goes to the callout in the current view. Long lists scroll below the summary.
- **Icons of missing files** lists the full vault paths before cleanup. Clicking **Remove** rechecks each displayed path so a restored file keeps its icon and color.
- Personal builds print the bundled Mermaid version and a reminder to test a custom pin. The README documents how to select an exact version.
- Shorten the plugin manifest description, group the README guides in settings order, and document how pane width and theme padding limit the readable column.

### Fixed

- Keep a cover at its configured width while Image Converter resizes or aligns a body image that uses the same attachment. The fix also prevents cover flicker on hover.
- Open the GitHub callout check from Reading view, refresh its count after an external save, and detect changes before jumping. Mermaid source jumps preserve Windows line endings.

## [0.4.0] - 2026-11-17

### Added

- Add a locally previewable documentation website with feature guides, examples, reference pages, troubleshooting, and local search.
- Automatically build, check, and deploy the documentation to GitHub Pages on pushes to `main`; pull requests retain build-only review previews.
- Set an exact global Line Width with a numeric input alongside the slider; both line-width sliders now adjust in 1 px steps.
- Choose explorer icons and colors together in **Change icon**, with a preview, Apply/Cancel, text color, eight theme-aware presets, custom colors, and cached Simple Icons brand colors. Batch color changes preserve different existing icons, and settings explain the two icon sources.

### Changed

- Combine the original autumn banner, merged itinerary table, and tinted callout code in the README and homepage demonstration; add switchable homepage demos for icon colors, exact line width, and callout code backgrounds.
- Refresh the user-guide demos for the combined icon/color picker, exact global width input, and nested callout code-block backgrounds in light and dark themes.
- Tint code block backgrounds inside callouts alongside inline code, preserving syntax highlighting and using each nested callout's own color. Rename the existing Callouts toggle to **Code background**.
- Shorten the README to installation, a feature overview, and support; move detailed usage and examples into the documentation site and omit old-plugin migration guidance from the getting-started flow.

### Fixed

- Use a border for the documentation homepage's secondary-link decoration and selector specificity for its code-card text, addressing the Directory preview's documentation CSS warnings.
- Preserve each file's existing color when changing icons for a selection with mixed colors; **Keep colors** restores that choice before applying.
- Let Enter activate the focused icon-picker buttons while retaining icon selection from the search field.
- Keep the icon picker centered with at least 24 px above and below it, scroll the results within the available height, and keep color controls and Apply/Cancel visible when the interface is zoomed.

## [0.3.2] - 2026-11-13

### Changed

- Community source and official releases now live on `main`; the separate `codex/full` branch retains opt-in remote Mermaid versions for manual builds. Each branch builds and validates its own distribution by default.
- Record Community Directory review failures, causes, accepted warnings, and verification boundaries in a dedicated review history.

### Fixed

- Replace deprecated table text insertion commands with selection-aware plain-text and line-break insertion, retaining the editor's undo/redo history.
- Bind native PDF instance methods to their export modal and restore the complete temporary open-method descriptor, including when export throws.
- Render explorer icons using static CSS and per-row image masks instead of attaching style elements, while preserving lazy rendering, path changes, window ownership, and unload cleanup.
- Create detached banner, heading, and table-conversion elements with supported host helpers directly instead of native document fragments.

## [0.3.1] - 2026-11-13

### Added

- A manual GitHub release workflow that builds and checks both variants, attests the three Community installation files, and prepares a release draft from an existing version tag.

### Changed

- Updated installation instructions for the published 0.3.0 release, clarified Community and Full builds, and documented when to remove the old plugin after migration.
- Settings now use the declarative API so individual controls appear in settings search, while retaining alphabetical groups, immediate updates, and reset buttons.
- Simple Icons requests use the host network API with the existing timeout and offline fallback behavior.
- Full builds use native dynamic imports for remote Mermaid modules instead of constructing a function from a string. Community builds still exclude that loader.
- Explicit CodeMirror dependencies match the host API's existing peer versions and remain external to both bundles.
- Build-time icon compression uses a pinned JavaScript implementation with a fixed timestamp so native zlib versions do not change release bytes; the complete icon data remains bundled.

### Fixed

- Removed the redundant product name from the plugin description and added a release check to catch it before publishing.
- Sanitize generated Mermaid SVG before inserting DOM nodes, preserving diagram styles, HTML labels, safe local shape references, and note links while removing scripts, event handlers, and unsafe URLs.
- Preserve each note's document when creating banner, heading, table-conversion, and icon elements, and retain the receiver when invoking banner actions.

## [0.3.0] - 2026-11-13

### Added

- Separate community and full builds from the same source. `npm run build` writes the community package to `dist/community/`; `npm run build:full` writes the full package to `dist/full/`.
- A migration command that previews the move from `obsidian-patch` to `patches`, then backs up and migrates settings, enabled-plugin entries, and command hotkeys when explicitly applied with Obsidian closed.
- Release checks that require package, lockfile, manifest, and compatibility-map versions to agree before building publishable files.

### Changed

- Renamed the plugin to Patches with the plugin ID `patches`. Note properties, `patch-mermaid` blocks, and existing CSS customization names are unchanged.
- Minimum Obsidian version raised to 1.15.0, matching the recorded desktop test baseline.
- Community builds contain only bundled Mermaid and omit remote Mermaid/ELK loading and its settings. Old Latest or Custom choices become Bundled; full builds retain all three options.
- Integration runners deploy the selected build package and use the new plugin ID. Both build variants share settings, so a Community Directory update replaces a manually installed full build.

### Fixed

- Corrected the release metadata workflow after the 0.2.0 preview shipped with `0.1.0` in its plugin manifest. The published 0.2.0 tag remains unchanged.

## [0.2.1] - 2026-11-13

### Fixed

- Aligned the plugin manifest, npm package, lockfile, and compatibility map with the release version. The 0.2.0 release shipped a manifest that still reported 0.1.0.

### Changed

- Set the minimum Obsidian version to the tested baseline, 1.15.0.

## [0.2.0] - 2026-11-13

The first GitHub public preview was published under the name Obsidian Patch. Its package version was 0.2.0, but the attached plugin manifest still reported 0.1.0.

### Added

- Markdown-to-HTML table conversion from the cursor or a selection of complete tables, available through a command and the editor context menu. Tables open as editable previews with batch navigation; confirmation writes the whole batch in one isolated undo step. Alignment, inline formatting and links survive, and stale notes or unsupported content cannot cause a partial conversion.
- Heading Levels: right-aligned H1–H6 labels in Reading View, Live Preview, and Source mode, with room for wrapped headings and a toggle under Editor. Labels do not change note source or appear in PDFs.
- PDF Export: heading bookmarks and same-note heading jumps through Obsidian's native desktop export dialog. Both features can be toggled independently; Unicode headings, common Markdown fragments, and repeated-heading fragments are supported.
- Callout Editor: edit a callout's type, title, fold state, metadata, and content in a form with a rendered preview, from a button on the callout in Reading View and Live Preview or with **Edit callout**. **Insert callout** adds a callout or wraps the selected lines in one, and **Convert to text** and **Convert to blockquote** unwrap one. A header-only change rewrites only the header line. A GitHub panel tells whether GitHub renders the callout as an alert and can make it compatible, and notes with `github: true` or in chosen folders get a status bar count of callouts GitHub would show as plain blockquotes.
- Math Format: **Format math block** and **Format all math blocks in note** indent the environments of `$$` blocks, put each row of alignment environments on its own line, line up the `&` of the rows, and remove trailing spaces, changing only whitespace outside braces so formulas render as before. Blocks in callouts and lists keep their markers. The indent and the alignment of `&` and row ends are settings.
- HTML Tables: a visual editor for HTML tables in notes. **Insert HTML table** adds a new table at the cursor, and **Edit table**, on hover in Reading View and Live Preview, or **Edit HTML table** from the command palette, opens an existing one. Cells are edited in place; drag across cells to merge or split them, insert or delete rows and columns, toggle header cells, set alignment, and edit the caption, with undo and redo. The editor writes HTML that renders cleanly in Obsidian, keeps the markup of cells you do not touch, and writes nothing when a table is unchanged.
- The HTML table and callout editors resize from their bottom-right corner, reopen at that size, and keep their buttons in view while the content scrolls.
- Patch Banner: local image, animated image, and video banners configured with a single `patch-banner` property and displayed in full at their original aspect ratio. Covers use a configurable 10–100% of the note pane (90% by default, with a reset button), centered above the native title and Properties while keeping the text column at its normal width in Reading View and Live Preview, including empty notes, with Add/Change/Remove cover actions, vault media selection, media controls, reduced-motion behavior, and automatic video pausing when hidden.
- Patch Icons: Lucide and Simple Icons icons before file and folder names in the file explorer, chosen from a searchable picker in the file menu and kept across renames inside Obsidian. Simple Icons load from jsDelivr in their newest release, and the icons in use are saved so they display offline. Iconize's file and folder icons can be imported.
- Line Width: the readable line width from a status bar slider or the settings (500–2000 px, 900 px by default), and a `patch-line-width` property that resizes only the pane showing that note.
- Mermaid version setting with three choices. Bundled, the default, works offline and runs only code shipped with the plugin; Latest loads the newest Mermaid release from jsDelivr; Custom takes an exact release from 11.0.0 on. Remote versions fall back to the bundled copy when they cannot be loaded, and the setting shows the version in use.
- Callout code: inline code in callouts is tinted with the callout's own color instead of the page's gray chip, and code in a callout title takes the title's color, in Reading View and Live Preview.
- Active line: a bar in the margin marks the cursor's line in Live Preview and Source mode, in the caret's color and faded in unfocused splits, and its line number is highlighted.
- Mermaid diagrams use Obsidian's text font through `--font-mermaid`, the same property as Obsidian's built-in renderer.
- Mermaid diagrams follow Obsidian's light or dark theme.
- Open Mermaid diagrams re-render when the theme, the text font, or the security level changes, including diagrams in Live Preview.

### Changed

- Refreshed the README with a concise introduction, an alphabetical feature guide, an Obsidian logo badge, practical feature demos, and current examples.
- Integration tests share native CLI detection, exact vault verification, isolated tabs, settings and UI-state restoration, cancellation, and completion reports. Banner generates its own media fixtures and supports explicitly skipping playback checks. Recovery checks cover success, failure, and timeout.
- Aligned `versions.json` with the manifest's minimum Obsidian version, 1.13.7.
- Settings groups are sorted alphabetically by their displayed names.
- Minimum Obsidian version raised to 1.13.7 for the public editor and frontmatter interfaces used by Patch Banner.
- Renamed the Mermaid feature to Patch Mermaid and its code block language from `mermaid-latest` to `patch-mermaid`. Existing notes must use `patch-mermaid` to render with the plugin.
- Bundled Mermaid upgraded from 11.16.0 to 12.3.0, and `@mermaid-js/layout-elk` from 0.2.2 to 1.0.2.
- DOMPurify, which Strict mode relies on, updated to 3.4.17 for a moderate security advisory.
- Icon packs are embedded gzip-compressed and decoded on first use, which makes `main.js` about 3.3 MB smaller despite the larger Mermaid 12 bundle.

### Removed

- The Sandbox security level. A stored Sandbox setting falls back to Strict.

### Fixed

- TreeView labels and connector lines are readable in dark themes.

## [0.1.0] - 2026-07-30

### Added

- `mermaid-latest` code block rendered with a bundled Mermaid 11.16.0.
- ELK layout support.
- Material Icon Theme and SVG Logos icon packs for treeView diagrams.
- Strict, Sandbox, and Loose Mermaid security levels.
