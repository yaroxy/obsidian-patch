import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: ["src/features/image-cleanup/scan.ts"], bundle: true, platform: "node", format: "esm", write: false,
  plugins: [{ name: "obsidian-test", setup(builder) {
    builder.onResolve({ filter: /^obsidian$/ }, () => ({ path: "host", namespace: "cleanup-test" }));
    builder.onLoad({ filter: /.*/, namespace: "cleanup-test" }, () => ({ contents: "export class FileView {} export class TextFileView extends FileView {} export class MarkdownView extends TextFileView {}" }));
  } }],
});
const { scanUnusedImages } = await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
function fixture(paths) {
  const files = paths.map(path => ({ path, name: path.split("/").at(-1), extension: path.split(".").at(-1), stat: { size: 10, mtime: 1, ctime: 1 } }));
  const content = new Map();
  const app = {
    vault: { getFiles: () => files, getFileByPath: path => files.find(file => file.path === path) ?? null, read: file => content.get(file.path) ?? "" },
    workspace: { iterateAllLeaves() {} },
    metadataCache: { resolvedLinks: {}, getFirstLinkpathDest: () => null },
  };
  return { app, content };
}

test("cleanup protects ambiguous basenames, URL-encoded Unicode and literal percent filenames in properties", async () => {
  const { app, content } = fixture(["A/cover.png", "B/cover.png", "图 一.webp", "real%20name.gif", "unused.jpg", ".hidden/unused.png", "example.base"]);
  content.set("example.base", 'cover: cover.png\nimage: "' + encodeURIComponent("图 一.webp") + '"\nlogo: real%20name.gif');
  assert.deepEqual((await scanUnusedImages(app, () => {})).map(x => x.path), ["unused.jpg"]);
});

test("revalidation keeps resolved references and skips modified or replaced selections", async () => {
  const { app, content } = fixture(["one.png", "two.png", "three.svg", "four.gif", "five.png", "note.md"]);
  const selection = await scanUnusedImages(app, () => {});
  app.metadataCache.resolvedLinks["note.md"] = { "one.png": 1 };
  content.set("note.md", "![ [ordinary text] ]\n![[two|Short link]]");
  app.metadataCache.getFirstLinkpathDest = name => name === "two" ? app.vault.getFileByPath("two.png") : null;
  app.vault.getFileByPath("three.svg").stat.mtime++;
  const files = app.vault.getFiles();
  files[3] = { ...files[3] }; // Same path and timestamps, different file identity.
  assert.deepEqual((await scanUnusedImages(app, () => {}, selection)).map(x => x.path), ["five.png"]);
});

test("escaped brackets in image names and adjacent wiki links are protected independently", async () => {
  const { app, content } = fixture(["slide[1].png", "linked.gif", "unused.png", "note.md"]);
  content.set("note.md", String.raw`![figure](slide\[1\].png) [[missing]][[short#details|alias]]`);
  app.metadataCache.getFirstLinkpathDest = name => name === "short" ? app.vault.getFileByPath("linked.gif") : null;
  assert.deepEqual((await scanUnusedImages(app, () => {})).map(x => x.path), ["unused.png"]);
});
