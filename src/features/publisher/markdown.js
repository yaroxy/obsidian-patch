import { splitNote } from './properties.js';
import MarkdownIt from 'markdown-it';

// Recognize only the portable page-break element, without enabling arbitrary HTML.
const PRINT_BREAK = /^ {0,3}<hr\s+style\s*=\s*(["'])\s*break-after\s*:\s*page\s*;?\s*\1\s*\/?>[ \t]*$/i;

/** Hide note metadata and private comments, keeping literal examples in code. */
export function publicMarkdown(markdown, breaks = new Set()) {
  const text = splitNote(markdown).body;
  let closing = '';
  let fence = '';
  let ticks = 0;
  return text.split('\n').map((line, index) => {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = '';
      return line;
    }
    if (!closing && marker) { fence = marker[1]; ticks = 0; return line; }
    if (!closing && !ticks && PRINT_BREAK.test(line)) { breaks.add(index); return line; }
    if (!closing && !ticks && /^ {0,3}(?:===|<!--\s*card:break\s*-->)[ \t]*$/.test(line)) {
      breaks.add(index);
      return '';
    }
    if (!closing && /^(?: {4}|\t)/.test(line)) return line;
    if (!line.trim()) ticks = 0;
    let visible = '';
    for (let pos = 0; pos < line.length;) {
      if (closing) {
        const end = line.indexOf(closing, pos);
        if (end < 0) break;
        pos = end + closing.length;
        closing = '';
      } else if (line[pos] === '\\' && !ticks && pos + 1 < line.length) {
        visible += line.slice(pos, pos + 2); pos += 2;
      } else if (line[pos] === '`') {
        const start = pos;
        while (line[pos] === '`') pos++;
        const run = pos - start;
        if (ticks === run) ticks = 0;
        else if (!ticks && line.indexOf('`'.repeat(run), pos) >= 0) ticks = run;
        visible += line.slice(start, pos);
      } else if (!ticks && (line.startsWith('%%', pos) || line.startsWith('<!--', pos))) {
        closing = line[pos] === '%' ? '%%' : '-->';
        pos += line[pos] === '%' ? 2 : 4;
      } else visible += line[pos++];
    }
    return visible;
  }).join('\n');
}

export function createParser() {
  const md = new MarkdownIt({ html: false, linkify: false, breaks: true });
  md.block.ruler.before('hr', 'offline_print_break', (state, start, _end, silent) => {
    if (state.sCount[start] - state.blkIndent >= 4) return false;
    const line = state.src.slice(state.bMarks[start], state.eMarks[start]);
    if (!PRINT_BREAK.test(line)) return false;
    if (!silent) {
      const token = state.push('offline_print_break', 'hr', 0);
      token.map = [start, start + 1]; state.line = start + 1;
    }
    return true;
  }, { alt: ['paragraph'] });
  md.renderer.rules.offline_print_break = () => '<hr style="break-after:page;border:0;margin:0;height:0">';
  md.inline.ruler.before('image', 'offline-wiki', (state, silent) => {
    const embed = state.src.startsWith('![[', state.pos);
    if (!embed && !state.src.startsWith('[[', state.pos)) return false;
    const start = state.pos + (embed ? 3 : 2);
    const end = state.src.indexOf(']]', start);
    if (end < 0 || end + 2 > state.posMax) return false;
    const inner = state.src.slice(start, end);
    if (!inner || /[\n[\]]/.test(inner)) return false;
    const [path, alias] = inner.split('|');
    const label = alias && !/^\d+(?:x\d+)?$/.test(alias) ? alias : path.split('/').pop();
    if (!silent) {
      if (embed) {
        const token = state.push('image', 'img', 0);
        token.attrSet('src', path.trim());
        token.content = label;
      } else state.pending += label;
    }
    state.pos = end + 2;
    return true;
  });
  return md;
}

export async function resolveInlineImages(tokens, media) {
  for (const token of tokens) {
    if (token.type === 'image') {
      const key = await media.resolve(token.attrGet('src'), token.content);
      if (key) token.attrSet('src', key);
      else {
        token.type = 'text';
        token.content = '[Image: ' + (token.content || 'unavailable offline') + ']';
        token.attrs = null;
        token.children = null;
      }
    } else if (token.children) await resolveInlineImages(token.children, media);
  }
}

export function readableContent(tokens) {
  const lines = [];
  const lists = [];
  let prefix = '';
  let row = null;
  const inline = children => children.map(token => {
    if (token.type === 'image') return token.content ? '〔' + token.content + '〕' : '';
    if (token.type === 'softbreak' || token.type === 'hardbreak') return '\n';
    return token.nesting === 0 ? token.content || '' : '';
  }).join('');
  for (const token of tokens) {
    if (token.type === 'ordered_list_open') lists.push(Number(token.attrGet('start') || 1));
    if (token.type === 'bullet_list_open') lists.push(null);
    if (token.type.endsWith('_list_close')) lists.pop();
    if (token.type === 'list_item_open') {
      const last = lists.length - 1;
      prefix = '  '.repeat(Math.max(0, last)) + (lists[last] == null ? '• ' : lists[last]++ + '. ');
    }
    if (token.type === 'tr_open') row = [];
    if (token.type === 'tr_close') { lines.push(row.join(' | ')); row = null; }
    if (token.type === 'inline') {
      const text = inline(token.children || []).replace(/^\[![\w-]+\][+-]?\s*/i, '');
      if (row) row.push(text);
      else if (text) { lines.push(prefix + text); prefix = ''; }
    } else if (['code_block', 'fence', 'math_block'].includes(token.type)) lines.push(token.content.trimEnd());
  }
  return lines.join('\n\n');
}
