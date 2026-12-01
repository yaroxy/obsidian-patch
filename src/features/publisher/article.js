import { readProperties, splitNote } from './properties.js';
import AppleTheme from './themes/apple-theme.js';
import Converter from './article-converter.js';
import highlight from 'highlight.js/lib/common';
import registerMath from './math.js';
import { createParser, publicMarkdown, readableContent, resolveInlineImages } from './markdown.js';
import { applyLocalCss } from './css.js';
import { isRasterData } from './media.js';

const HTML = new Set('article section div figure figcaption h1 h2 h3 h4 h5 h6 p br hr strong b em i s del blockquote ul ol li table thead tbody tr td th pre code span a img mjx-container sup sub'.split(' '));
const SVG = new Set('svg g path rect line text tspan defs use polyline polygon circle ellipse title desc'.split(' '));

/** Parse in an inert template. No element receives a live src until its local source is verified. */
export function articleElement(doc, html) {
  const inert = doc.createElement('template').content.ownerDocument;
  const range = inert.createRange();
  range.selectNodeContents(inert.createElement('div'));
  // eslint-disable-next-line no-unsanitized/method -- The range belongs to an inert template document. All nodes and attributes are checked before adoption.
  const fragment = range.createContextualFragment(html);
  for (const el of fragment.querySelectorAll('*')) {
    const svg = el.namespaceURI === 'http://www.w3.org/2000/svg';
    if (!(svg ? SVG : HTML).has(el.localName)) { el.remove(); continue; }
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      if (name === 'src' && el.localName === 'img' && isRasterData(attr.value)) continue;
      if (name === 'href' && el.localName === 'a' && /^(https?:\/\/|mailto:|#)/i.test(attr.value)) continue;
      if (svg && /^(?:href|xlink:href)$/.test(name) && /^#[\w:.-]+$/.test(attr.value)) continue;
      if (name === 'style' && !/(?:url|image-set|image|var|attr|paint|src|element|cross-fade)\s*\(|[\\@]|\/\*/i.test(attr.value)) continue;
      if (/^(?:alt|title|class|start|colspan|rowspan|display|aria-hidden|align|jax)$/.test(name)) continue;
      if (svg && /^(?:xmlns(?::xlink)?|viewbox|width|height|d|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|points|transform|preserveaspectratio|id|focusable|stroke-width|fill|stroke|font-size|data-[\w-]+)$/.test(name) && !/url\s*\(/i.test(attr.value)) continue;
      el.removeAttribute(attr.name);
    }
  }
  return fragment;
}

export async function prepareNote(markdown, media, basename = '') {
  const md = createParser();
  registerMath(md);
  const properties = readProperties(splitNote(markdown).header, media.warnings);
  const breaks = new Set();
  const source = publicMarkdown(markdown, breaks);
  const cardSource = source.split('\n').map((line, index) => breaks.has(index) ? '<!-- card:break -->' : line).join('\n');
  const env = {};
  const tokens = md.parse(source, env);
  await resolveInlineImages(tokens, media);
  const leadingH1 = tokens[0]?.type === 'heading_open' && tokens[0].tag === 'h1';
  const heading = leadingH1 ? readableContent([tokens[1]]) : '';
  const fallbackTitle = heading || basename;
  const title = properties.title || fallbackTitle;
  const bodyText = readableContent(leadingH1 ? tokens.slice(3) : tokens);
  const text = [title, properties.author, bodyText].filter(Boolean).join('\n\n');
  const firstParagraph = tokens.findIndex(token => token.type === 'paragraph_open');
  const excerpt = properties.excerpt || (firstParagraph >= 0 ? readableContent([tokens[firstParagraph + 1]]).trim() : '');
  return { md, source, cardSource, env, tokens, text, bodyText, title, fallbackTitle, leadingH1, excerpt, properties, media };
}

export function renderArticle(note, doc, format, css = '', imagePost = null) {
  const { md, tokens, env, media } = note;
  const esc = md.utils.escapeHtml;
  const custom = format.accent?.startsWith('#');
  const theme = new AppleTheme({ ...format, themeColor: custom ? 'custom' : format.accent,
    customColor: custom ? format.accent : null, sidePadding: format.padding });
  const converter = new Converter(theme, md, highlight);
  converter.setupRenderRules();
  md.renderer.rules.image = (all, i) => {
    const token = all[i];
    const data = media.images.get(token.attrGet('src'))?.data;
    return data ? `<img src="${data}" alt="${esc(token.content)}" style="display:inline-block;max-width:100%;height:auto;vertical-align:middle">` : esc(token.content);
  };
  md.renderer.rules.link_open = (all, i) => {
    const href = all[i].attrGet('href') || '';
    return `<a${/^(https?:\/\/|mailto:|#)/i.test(href) ? ' href="' + esc(href) + '"' : ''} style="${esc(theme.getStyle('a'))}">`;
  };
  md.renderer.rules.ordered_list_open = (all, i) => `<ol start="${Number(all[i].attrGet('start')) || 1}" style="${esc(theme.getStyle('ol'))}">`;
  md.renderer.rules.fence = (all, i) => converter.createCodeBlock(all[i].content, /^[\w+-]+/.exec(all[i].info.trim())?.[0] || 'text');
  md.renderer.rules.code_block = (all, i) => converter.createCodeBlock(all[i].content, 'text');
  const root = doc.createElement('section');
  root.setAttribute('style', theme.getStyle('section') + ';margin:0 auto;box-sizing:border-box;max-width:677px;');
  const body = note.leadingH1 ? tokens.slice(3) : tokens;
  if (note.leadingH1 && !note.properties.title) {
    root.append(articleElement(doc, md.renderer.render(tokens.slice(0, 3), md.options, env)));
  } else if (note.title) {
    const heading = doc.createElement('h1');
    heading.setAttribute('style', theme.getStyle('h1'));
    heading.textContent = note.title;
    root.append(heading);
  }
  if (note.properties.author) {
    const byline = doc.createElement('p');
    byline.setAttribute('style', theme.getStyle('figcaption'));
    byline.textContent = note.properties.author;
    root.append(byline);
  }
  if (imagePost) {
    for (const entry of imagePost) {
      const img = doc.createElement('img');
      img.setAttribute('src', entry.data); img.setAttribute('alt', entry.alt || '');
      img.setAttribute('style', theme.getStyle('img'));
      root.append(img);
    }
    for (const text of note.bodyText.split('\n\n').filter(Boolean)) {
      const p = doc.createElement('p'); p.textContent = text; p.setAttribute('style', theme.getStyle('p')); root.append(p);
    }
  } else root.append(articleElement(doc, md.renderer.render(body, md.options, env)));
  for (const p of [...root.querySelectorAll('p')]) {
    const image = p.firstElementChild;
    if (p.childNodes.length !== 1 || image?.localName !== 'img') continue;
    const figure = doc.createElement('figure');
    figure.setAttribute('style', theme.getStyle('figure') + ';text-align:center;margin:1.2em 0;');
    const next = p.nextElementSibling;
    const caption = next?.localName === 'p' && next.childNodes.length === 1 && next.firstChild?.nodeName === 'EM' ? next : null;
    figure.append(image);
    if (format.imageCaptions !== false && (caption || image.alt)) {
      const label = doc.createElement('figcaption');
      label.textContent = caption?.textContent || image.alt;
      label.setAttribute('style', theme.getStyle('figcaption'));
      figure.append(label);
    }
    caption?.remove();
    p.replaceWith(figure);
  }
  if (format.sectionHeading && format.sectionHeading !== 'theme') {
    const accent = theme.getThemeColorValue();
    for (const [index, heading] of [...root.querySelectorAll('h2')].entries()) {
      decorateSectionHeading(heading, format.sectionHeading, accent, index + 1);
    }
  }
  const styled = applyLocalCss(root.outerHTML, css, media.warnings);
  const holder = doc.createElement('div');
  holder.append(articleElement(doc, styled));
  return holder;
}

function decorateSectionHeading(heading, style, accent, index) {
  const doc = heading.ownerDocument;
  const body = doc.createElement('span');
  body.append(...heading.childNodes);
  const firstText = doc.createTreeWalker(body, 4 /* SHOW_TEXT */).nextNode();
  const prefix = /^\s*(\d{1,3})[.、\s:-]\s*/.exec(firstText?.data || '');
  if (prefix) firstText.deleteData(0, prefix[0].length);
  const number = String(prefix ? Number(prefix[1]) : index).padStart(2, '0');
  const marker = doc.createElement('span');
  marker.textContent = style === 'zen' ? 'PART ' + number : number;
  heading.append(marker, body);
  const { fontSize, color } = heading.style;
  heading.style.cssText = 'margin:32px 0 18px;line-height:1.4;font-weight:700;';
  heading.style.fontSize = fontSize;
  heading.style.color = color;
  if (style === 'zen') {
    heading.style.textAlign = 'center';
    marker.style.cssText = 'display:block;margin-bottom:8px;letter-spacing:3px;font-size:11px;color:' + accent;
    const rule = doc.createElement('span');
    rule.style.cssText = 'display:block;width:42px;height:1px;margin:12px auto;background-color:' + accent;
    heading.append(rule);
  } else {
    heading.style.cssText += 'text-align:left;padding-bottom:10px;border-bottom:1px solid ' + accent;
    marker.style.cssText = style === 'badge'
      ? 'display:inline-block;vertical-align:middle;margin-right:10px;padding:2px 9px;border-radius:10px;font-size:12px;color:white;background-color:' + accent
      : 'margin-right:12px;font-size:34px;line-height:1;color:' + accent;
  }
}
