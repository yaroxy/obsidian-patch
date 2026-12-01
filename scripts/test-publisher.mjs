import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runIntegration } from './lib/integration-runner.mjs';

const folder = 'Patch Publisher Tests';
await runIntegration({
  name: 'publisher', folder, script: new URL('./publisher-integration.js', import.meta.url),
  prepare({ vault }) {
    const dir = join(vault, folder);
    writeFileSync(join(dir, 'cover.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yKZkAAAAASUVORK5CYII=', 'base64'));
    const assets = '02-Areas/Social/posts/assets';
    mkdirSync(join(dir, assets), { recursive: true });
    copyFileSync(new URL('../docs/examples/河岸路线.png', import.meta.url), join(dir, assets, 'elon-rumor.png'));
    const coverLink = '[[' + folder + '/' + assets + '/elon-rumor.png]]';
    writeFileSync(join(dir, 'Article.md'), [
      '---', 'patch-publisher-title: Morning walk', 'patch-publisher-author: River', 'patch-publisher-excerpt: Four stops',
      'patch-publisher-cover: "' + coverLink + '"', 'patch-publisher-date: "2026-12-01"', 'patch-publisher-wechat-theme: serif',
      'patch-publisher-wechat-images:', '  - "' + coverLink + '"', 'patch-publisher-rednote-theme: dark-gold',
      'patch-publisher-rednote-ratio: "3:5"', 'patch-publisher-rednote-cover-mode: mixed', 'private: PRIVATE_METADATA', '---',
      '', '# Draft title', '', '## Stops', '', 'First stop **market**. $s=vt$', '', '![[cover.png]]', '', '===', '', 'Second stop at the bridge.',
      '', '---', '', 'Still on the bridge.', '', '<!-- card:break -->', '', 'Third stop by the tree.',
      '', '<hr style="break-after: page">', '', 'Fourth stop on the bench.', '', '%%PRIVATE_COMMENT%%',
      '', '![External](https://example.invalid/publisher-test.png)', '',
    ].join('\n'));
    writeFileSync(join(dir, 'Crop.md'), [
      '---', 'patch-publisher-rednote-cover-crop: [1,49,100]', 'patch-publisher-cover: "' + coverLink + '"', '---',
      '# Crop example', '', 'A local image in the Properties editor.', '',
    ].join('\n'));
    writeFileSync(join(dir, 'Second.md'), '---\ntitle: Working title\nauthor: Archive author\ndate: "2026-11-27"\ndescription: Archive summary\n---\n# Next note\n\nAnother live document.\n');
  },
});
