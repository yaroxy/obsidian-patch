import { FileView, MarkdownView, TextFileView, type App, type TFile } from "obsidian";
import { mediaKind } from "../banner/config";

const sources = new Set(["md", "canvas", "base", "css", "html", "htm", "json", "svg", "txt", "excalidraw"]);

export interface ImageCandidate {
  file: TFile;
  path: string;
  size: number;
  mtime: number;
  ctime: number;
}

export function sameImage(candidate: ImageCandidate, app: App): boolean {
  const file = app.vault.getFileByPath(candidate.path);
  return file === candidate.file && file.stat.size === candidate.size &&
    file.stat.mtime === candidate.mtime && file.stat.ctime === candidate.ctime;
}

export function isReferenceSource(path: string): boolean {
  return sources.has(path.slice(path.lastIndexOf(".") + 1).toLowerCase());
}

function decodePath(text: string): string {
  return text.replace(/(?:%[\da-f]{2})+/gi, part => {
    try { return decodeURIComponent(part); } catch { return part; }
  }).replace(/\\u([\da-f]{4})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\([ ()\[\]#%&!_.-])/g, "$1").replace(/&amp;/gi, "&");
}

// Raw filenames also catch property values, HTML, Canvas file nodes and CSS URLs.
// Index by extension and filename length to avoid testing every image against every note.
class ReferenceIndex {
  readonly names = new Map<string, TFile[]>();
  readonly lengths = new Map<string, Set<number>>();
  readonly used = new Set<TFile>();

  constructor(images: TFile[]) {
    for (const file of images) {
      const name = file.name.normalize("NFC").toLowerCase();
      const ext = file.extension.toLowerCase();
      const matches = this.names.get(name) ?? [];
      matches.push(file);
      this.names.set(name, matches);
      const lengths = this.lengths.get(ext) ?? new Set<number>();
      lengths.add(name.length);
      this.lengths.set(ext, lengths);
    }
  }

  protect(text: string, source: string, app: App): void {
    for (const link of text.matchAll(/\[\[([^|#\[\]\r\n]+)(?=[|#\]])/g)) {
      const target = app.metadataCache.getFirstLinkpathDest(link[1]!.trim(), source);
      if (target) this.used.add(target);
    }
    const decoded = decodePath(text);
    this.protectNames(text);
    if (decoded !== text) this.protectNames(decoded);
  }

  private protectNames(source: string): void {
    const text = source.normalize("NFC").toLowerCase();
    for (const match of text.matchAll(/\.([a-z0-9]+)\b/g)) {
      const lengths = this.lengths.get(match[1]!);
      if (!lengths) continue;
      const end = match.index! + match[0].length;
      for (const length of lengths) {
        if (end < length) continue;
        const hits = this.names.get(text.slice(end - length, end));
        if (hits) for (const hit of hits) this.used.add(hit);
      }
    }
  }
}

export async function scanUnusedImages(app: App, check: () => void, selected?: ImageCandidate[]): Promise<ImageCandidate[]> {
  const files = app.vault.getFiles();
  const images = selected ? selected.filter(image => sameImage(image, app)).map(image => image.file)
    : files.filter(file => mediaKind(file.extension) === "image" && !file.path.split("/").some(part => part.startsWith(".")));
  if (!images.length) return [];
  const candidates = images.map(file => ({ file, path: file.path, size: file.stat.size, mtime: file.stat.mtime, ctime: file.stat.ctime }));
  const index = new ReferenceIndex(images);
  for (const targets of Object.values(app.metadataCache.resolvedLinks)) {
    for (const path of Object.keys(targets)) {
      const file = app.vault.getFileByPath(path);
      if (file) index.used.add(file);
    }
  }
  for (const file of files) {
    if (!isReferenceSource(file.path)) continue;
    check();
    let text: string;
    try { text = await app.vault.read(file); }
    catch { throw new Error("Could not read " + file.path + ". Refresh to try again."); }
    index.protect(text, file.path, app);
  }
  // Keep both the last saved version and every open editor buffer, including split views.
  app.workspace.iterateAllLeaves(({ view }) => {
    if (!(view instanceof FileView) || !view.file) return;
    index.used.add(view.file);
    if (view instanceof MarkdownView && view.getMode() === "source") index.protect(view.editor.getValue(), view.file.path, app);
    else if (view instanceof TextFileView && isReferenceSource(view.file.path)) index.protect(view.getViewData(), view.file.path, app);
  });
  check();
  return candidates.filter(item => !index.used.has(item.file) && sameImage(item, app)).sort((a, b) => a.path.localeCompare(b.path));
}
