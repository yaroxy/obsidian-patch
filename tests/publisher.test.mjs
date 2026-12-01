import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { themesFor, normalizeSettings } from '../src/features/publisher/settings.js';
import { createCardDocument } from '../src/features/publisher/services/card-document.js';

// Only the vault host is supplied by Obsidian. Exercise the same parser and theme modules as the view.
const bundle = await build({
  stdin: { contents: "export * from './markdown.js'; export * from './properties.js'; export * from './media.js';", resolveDir: resolve('src/features/publisher') },
  bundle: true, format: 'esm', platform: 'browser', write: false,
  plugins: [{ name: 'test-host', setup(build) {
    build.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'test-host' }));
    build.onLoad({ filter: /.*/, namespace: 'test-host' }, () => ({
      contents: "export const parseYaml = JSON.parse; export const arrayBufferToBase64 = data => Buffer.from(data).toString('base64');",
      resolveDir: process.cwd(),
    }));
  }}],
});
const { splitNote, readProperties, formatCoverCrop, publicMarkdown, createParser, createMedia } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

test('Patch Publisher exposes its two native platforms and independent defaults', () => {
  assert.equal(themesFor('wechat').length, 8);
  assert.equal(themesFor('rednote').length, 17);
  const prefs = normalizeSettings({ platform: 'unknown', formats: { rednote: { theme: 'dark-gold', fontSize: -3, ratio: '9:16' } } });
  assert.equal(prefs.platform, 'wechat');
  assert.deepEqual(Object.keys(prefs.formats), ['wechat', 'rednote']);
  assert.equal(prefs.formats.wechat.theme, 'wechat');
  assert.deepEqual([prefs.formats.rednote.theme, prefs.formats.rednote.fontSize, prefs.formats.rednote.ratio], ['dark-gold', 16, '9:16']);
});

test('only scoped YAML properties supply public content and layout', () => {
  const warnings = new Set();
  const fields = { title: 'Private title', 'patch-publisher-title': 'Public', 'patch-publisher-cover': '[[Cover.png]]',
    'patch-publisher-wechat-images': ['one.png', 'two.png', 'one.png'], 'patch-publisher-date': '2026-02-30', 'patch-publisher-rednote-ratio': '3:5' };
  const note = '\uFEFF---\r\n' + JSON.stringify(fields) + '\r\n---\r\n# Body';
  const { header, body } = splitNote(note);
  const props = readProperties(header, warnings);
  assert.equal(body, '# Body');
  assert.equal(props.title, 'Public');
  assert.equal(props.cover, 'Cover.png');
  assert.deepEqual(props.images, ['one.png', 'two.png']);
  assert.equal(props.date, '');
  assert.equal(props.rednote.ratio, '3:5');
  assert.equal(warnings.size, 1);
});

test('publisher image properties accept full vault wikilinks in the property editor and YAML', () => {
  const path = '02-Areas/Social/posts/assets/elon-rumor.png';
  for (const [cover, images] of [
    ['[[' + path + ']]', ['[[' + path + '|Photo]]']],
    [[[path]], [[[path]]]], // Parsed YAML with unquoted wikilinks.
    ['[[' + path + ']]', '[[' + path + ']]'],
  ]) {
    const result = readProperties(JSON.stringify({ 'patch-publisher-cover': cover, 'patch-publisher-wechat-images': images }), new Set());
    assert.equal(result.cover, path);
    assert.deepEqual(result.images, [path]);
  }
  const warnings = new Set();
  const props = readProperties(JSON.stringify({ 'patch-publisher-cover': '[[https://example.invalid/a.png]]' }), warnings);
  assert.equal(props.cover, '');
  assert.equal(warnings.size, 1);
});

test('WeChat validates accents and advances spacing without losing a zero letter spacing', () => {
  const format = normalizeSettings({ formats: { wechat: { accent: '#abc123', sectionHeading: 'zen', lineHeight: 9, letterSpacing: 0, macCodeBlock: false } } }).formats.wechat;
  assert.equal(format.accent, '#abc123');
  assert.equal(format.lineHeight, null);
  assert.equal(format.letterSpacing, 0);
  assert.equal(format.macCodeBlock, false);
  assert.equal(format.sectionHeading, 'zen');
  const warnings = new Set();
  const props = readProperties(JSON.stringify({ 'patch-publisher-wechat-color': 'url(invalid)', title: 'Draft', date: '2026-12-01' }), warnings);
  assert.equal(props.wechat.accent, '');
  assert.equal(warnings.size, 1);
  assert.equal(props.title, '');
  assert.equal(props.date, '');
  assert.equal(props.coverSuggestions.title, 'Draft');
  assert.equal(props.coverSuggestions.date, '2026-12-01');
});

test('portable breaks divide RedNote, retain the WeChat print rule, and leave literal code alone', () => {
  const input = ['# Trip', '', 'Market', '', '===', '', 'Bridge', '', '<!-- card:break -->', '', 'Tree', '', '<hr style="break-after: page">', '', 'Park', '', '---', '', '%%private%%', '', '```md', '===', '<!-- card:break -->', '```'].join('\n');
  const breaks = new Set();
  const clean = publicMarkdown(input, breaks);
  const md = createParser();
  assert.deepEqual([...breaks], [4, 8, 12]);
  assert.doesNotMatch(clean, /private/);
  const tokens = md.parse(clean, {});
  assert.equal(tokens.filter(t => t.type === 'hr').length, 1);
  assert.equal(tokens.filter(t => t.type === 'offline_print_break').length, 1);
  assert.match(tokens.find(t => t.type === 'fence').content, /===\n<!-- card:break -->/);
  const cardDoc = createCardDocument(clean.split('\n').map((s, i) => breaks.has(i) ? '<!-- card:break -->' : s).join('\n'));
  assert.equal(cardDoc.paginationMarkers.length, 3);
});

test('only unresolved vault paths can invalidate a preview when an attachment is created', async () => {
  const lookups = [];
  const attachment = { path: 'Photos/cover.png', extension: 'png', stat: { size: 4 } };
  const app = {
    metadataCache: { getFirstLinkpathDest(ref) { lookups.push(ref); return ref === 'cover.png' ? attachment : null; } },
    vault: { readBinary: async () => Uint8Array.from([1, 2, 3, 4]).buffer },
  };
  const media = createMedia(app, 'Notes/Article.md', new AbortController().signal);
  assert.equal(await media.resolve('https://example.invalid/logo.png'), null);
  assert.equal(await media.resolve('missing%20cover.png'), null);
  assert.equal(await media.resolve('cover.png'), await media.resolve('cover.png'));
  assert.deepEqual(lookups, ['missing cover.png', 'cover.png']);
  assert.deepEqual([...media.missing], ['missing cover.png']);
  assert.deepEqual([...media.files], ['Photos/cover.png']);
  assert.equal(media.images.size, 1);
});


test('RedNote cover crops preserve edge positions and reject malformed or out-of-range values', () => {
  for (const [input, expected, invalid] of [
    [[1.5, 0, 100], { zoom: 1.5, x: 0, y: 100 }, false],
    ['1.5x 0% 100%', { zoom: 1.5, x: 0, y: 100 }, false],
    [' 3×  100% 0% ', { zoom: 3, x: 100, y: 0 }, false],
    ['1x 49% 100%', { zoom: 1, x: 49, y: 100 }, false],
    ['4x 0% 100%', { zoom: 1, x: 50, y: 50 }, true],
    ['1x 49%', { zoom: 1, x: 50, y: 50 }, true],
    ['1x 49% 101%', { zoom: 1, x: 50, y: 50 }, true],
    [['3', '100', '0'], { zoom: 3, x: 100, y: 0 }, false],
    [[4, 20, 50], { zoom: 1, x: 50, y: 50 }, true],
    [[1, '', 50], { zoom: 1, x: 50, y: 50 }, true],
  ]) {
    const warnings = new Set();
    const { crop } = readProperties(JSON.stringify({ 'patch-publisher-rednote-cover-crop': input }), warnings);
    assert.deepEqual(crop, expected);
    assert.equal(Boolean(warnings.size), invalid);
    if (!invalid) {
      const encoded = formatCoverCrop(crop);
      assert.equal(encoded, expected.zoom + 'x ' + expected.x + '% ' + expected.y + '%');
      assert.deepEqual(readProperties(JSON.stringify({ 'patch-publisher-rednote-cover-crop': encoded }), warnings).crop, expected);
    }
  }
});
