// 与转换器共用 lib 内同版本 markdown-it（由 node_modules/markdown-it/dist 拷贝），避免主 bundle 打包两份
import MarkdownIt from "markdown-it";

/* markdown-it 为无类型 JS 包（token/map 结构按运行时形态处理）， TS 服务器推断为 any；
   输出结构已由本文件头部 JSDoc 契约与 card_document.test.js 断言约束，此处关闭 unsafe-* 检查 */

export const CARD_BREAK_TAG = "card:break";

/** 匹配单个 card:break 注释（用于独立注释块内的计数） */
const CARD_BREAK_REGEX = /<!--\s*card:break\s*-->/g;
/** Obsidian wiki 图片/文件嵌入 */
const WIKI_EMBED_REGEX = /!\[\[([^\]|]+?)(?:\|[^\]]*)?\]\]/g;
/** 行内公式 $...$（不含 $$、不跨行、忽略 \$ 转义的简单近似） */
const INLINE_FORMULA_REGEX = /(?:^|[^\\$])\$(?!\$)([^$\n]+?)\$(?!\$)/;
/** 任务列表标记 */
const TASK_MARKER_REGEX = /^\[([ xX])\]\s+/;
/** GIF 扩展名 */
const GIF_EXT_REGEX = /\.gif(?:$|[?#])/i;
/** 视为图片的扩展名（wiki 嵌入判定用） */
const IMAGE_EXT_REGEX = /\.(png|jpe?g|gif|webp|svg|bmp|avif)(?:$|[?#])/i;
/** 常规 Markdown 图片 */
const MD_IMAGE_REGEX = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

export const OmitReason = {
  CODE_BLOCK: "codeBlock",
  MERMAID: "mermaid",
  GIF: "gif",
  BLOCK_FORMULA: "blockFormula",
  INLINE_FORMULA: "inlineFormula",
  UNSUPPORTED_EMBED: "unsupportedEmbed",
};

export const BlockDisposition = {
  RENDER: "render",
  OMIT: "omit",
  MARKER: "marker",
};

const OMIT_REASON_KEYS = [
  OmitReason.CODE_BLOCK,
  OmitReason.MERMAID,
  OmitReason.GIF,
  OmitReason.BLOCK_FORMULA,
  OmitReason.INLINE_FORMULA,
  OmitReason.UNSUPPORTED_EMBED,
];

/**
 * @typedef {"render"|"omit"|"marker"} BlockDispositionValue
 * @typedef {{
 *   id: string,
 *   parentId?: string,
 *   depth: number,
 *   type: string,
 *   level?: number,
 *   ordered?: boolean,
 *   listStart?: number,
 *   taskList?: boolean,
 *   calloutType?: string,
 *   sourceStart: number,
 *   sourceEnd: number,
 *   disposition: BlockDispositionValue,
 *   omitReason?: string,
 *   omitDetail?: string,
 *   highRisk?: boolean,
 *   markerCount?: number,
 *   images?: Array<{ref: string, kind: "local"|"wiki"|"remote", gif: boolean, excluded?: boolean}>,
 *   items?: Array<object>,
 *   itemCount?: number,
 *   text?: string,
 * }} CardBlock
 * @typedef {{
 *   blockId: string,
 *   reason: string,
 *   highRisk: boolean,
 *   sourceStart: number,
 *   sourceEnd: number,
 *   detail: string,
 *   primary: boolean,
 * }} CardDiagnostic
 * @typedef {{
 *   source: string,
 *   blocks: CardBlock[],
 *   paginationMarkers: Array<{line: number, index: number}>,
 *   diagnostics: CardDiagnostic[],
 *   omissionSummary: Record<string, number> & {total: number},
 *   meta: {hasRenderableContent: boolean, blockCount: number},
 * }} CardDocument
 */

/**
 * 从表格原始行提取单元格文本（跳过分隔行；不解析对齐语法）。
 * @param {string[]} allLines 全文行
 * @param {number} lineStart 0-based 全文行（含）
 * @param {number} lineEnd 0-based 全文行（不含）
 * @returns {string[][]}
 */
function extractTableRows(allLines, lineStart, lineEnd) {
  const rows = [];
  for (let i = lineStart; i < lineEnd && i < allLines.length; i++) {
    const line = allLines[i].trim();
    if (!line.startsWith("|")) continue;
    if (/^\|[\s:|-]+\|?$/.test(line)) continue; // 分隔行
    const cells = line
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());
    rows.push(cells);
  }
  return rows;
}

function classifyImageRef(ref) {
  const kind = /^https?:\/\//i.test(ref) ? "remote" : "local";
  return { ref, kind, gif: GIF_EXT_REGEX.test(ref) };
}

/**
 * 从块的原始源行中收集图片引用（markdown 形式 + wiki 嵌入）。
 * @param {string[]} lines Prepared Markdown body lines
 * @param {number} relStart 0-based body 相对行（含）
 * @param {number} relEnd 不含
 */
function collectImages(lines, relStart, relEnd) {
  const raw = lines.slice(relStart, relEnd).join("\n");
  const images = [];
  let match;
  MD_IMAGE_REGEX.lastIndex = 0;
  while ((match = MD_IMAGE_REGEX.exec(raw)) !== null) {
    images.push(classifyImageRef(match[2]));
  }
  WIKI_EMBED_REGEX.lastIndex = 0;
  while ((match = WIKI_EMBED_REGEX.exec(raw)) !== null) {
    const ref = match[1].trim();
    const isImage = IMAGE_EXT_REGEX.test(ref);
    images.push({
      ref,
      kind: "wiki",
      gif: GIF_EXT_REGEX.test(ref),
      transclusion: isImage ? undefined : true,
    });
  }
  return images;
}

/**
 * 创建卡片内容账本。
 * @param {string} markdown
 * @returns {CardDocument}
 */
export function createCardDocument(markdown) {
  const source = String(markdown ?? "");
  const lines = source.split(/\r?\n/);

  const md = new MarkdownIt({ html: true, breaks: true, linkify: false });
  const tokens = md.parse(source, {});

  /** @type {CardBlock[]} */
  const blocks = [];
  /** @type {CardDiagnostic[]} */
  const diagnostics = [];
  const paginationMarkers = [];
  let idCounter = 0;

  const absLine = (relLine) => relLine + 1; // → 1-based 全文行号

  /**
   * 登记一个块及其省略诊断。
   */
  function addBlock(block) {
    block.id = `b${++idCounter}`;
    if (block.disposition === BlockDisposition.OMIT) {
      diagnostics.push({
        blockId: block.id,
        reason: block.omitReason || "unknown",
        highRisk: block.highRisk === true,
        sourceStart: block.sourceStart,
        sourceEnd: block.sourceEnd,
        detail: block.omitDetail || "",
        primary: !block.parentId,
      });
    }
    blocks.push(block);
    return block;
  }

  /** 在 token 数组 [from, to) 中找与 from 配对的闭合 token 下标；找不到返回 to */
  function findMatchingClose(tokens, from, to, openType, closeType) {
    let depth = 0;
    for (let i = from; i < to; i++) {
      const t = tokens[i];
      if (t.type === openType && t.nesting === 1) depth++;
      else if (t.type === closeType && t.nesting === -1) {
        depth--;
        if (depth === 0) return i;
      }
    }
    return to;
  }

  function makeBaseBlock(type, token, depth, parentId) {
    const map = token.map || [0, 1];
    return {
      parentId,
      depth,
      type,
      sourceStart: absLine(map[0]),
      sourceEnd: absLine(Math.max(map[1] - 1, map[0])),
      disposition: BlockDisposition.RENDER,
    };
  }

  /** 分析 inline token 文本，返回段落级处理决定 */
  function analyzeParagraph(inlineToken, parseLineStart, parseLineEnd) {
    const text = String(inlineToken.content || "");
    const trimmed = text.trim();
    // 块级公式：段落以 $$ 开头（成对 $$ 的段落）
    if (trimmed.startsWith("$$")) {
      return { disposition: BlockDisposition.OMIT, omitReason: OmitReason.BLOCK_FORMULA, highRisk: false };
    }
    // 行内公式：整段省略 + 高风险
    if (INLINE_FORMULA_REGEX.test(text)) {
      return { disposition: BlockDisposition.OMIT, omitReason: OmitReason.INLINE_FORMULA, highRisk: true };
    }
    const images = collectImages(lines, parseLineStart, parseLineEnd);
    const visibleText = trimmed
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/!\[\[[^\]]*\]\]/g, "")
      .trim();
    const imageOnly = visibleText === "" && images.length > 0;
    if (imageOnly && images.length > 0 && images.every((img) => img.gif)) {
      return { disposition: BlockDisposition.OMIT, omitReason: OmitReason.GIF, highRisk: false, images };
    }
    // 混排 GIF：段落保留，但 GIF 资源标记排除并记附属诊断
    let extraDiagnostic = null;
    if (images.some((img) => img.gif)) {
      for (const img of images) {
        if (img.gif) img.excluded = true;
      }
      extraDiagnostic = OmitReason.GIF;
    }
    return { disposition: BlockDisposition.RENDER, images, extraDiagnostic };
  }

  /**
   * 递归处理 token 区间。
   * @param {any[]} tk token 数组
   * @param {number} from 起始下标（含）
   * @param {number} to 结束下标（不含）
   * @param {string|undefined} parentId
   * @param {number} depth
   */
  function walk(tk, from, to, parentId, depth) {
    let i = from;
    while (i < to) {
      const token = tk[i];
      switch (token.type) {
        case "heading_open": {
          const block = addBlock({
            ...makeBaseBlock("heading", token, depth, parentId),
            level: Number(String(token.tag || "h1").slice(1)) || 1,
            text: tk[i + 1] ? String(tk[i + 1].content || "") : "",
          });
          i += 3; // heading_open, inline, heading_close
          void block;
          break;
        }
        case "paragraph_open": {
          const closeIdx = findMatchingClose(tk, i, to, "paragraph_open", "paragraph_close");
          const inlineToken = tk[i + 1];
          const map = token.map || [0, 1];
          const analysis = analyzeParagraph(inlineToken, map[0], map[1]);
          const block = addBlock({
            ...makeBaseBlock("paragraph", token, depth, parentId),
            disposition: analysis.disposition,
            omitReason: analysis.omitReason,
            highRisk: analysis.highRisk === true,
            images: analysis.images,
            text: String(inlineToken.content || ""),
          });
          if (analysis.extraDiagnostic) {
            diagnostics.push({
              blockId: block.id,
              reason: analysis.extraDiagnostic,
              highRisk: false,
              sourceStart: block.sourceStart,
              sourceEnd: block.sourceEnd,
              detail: "段落内的 GIF 资源被排除",
              primary: false,
            });
          }
          i = closeIdx + 1;
          break;
        }
        case "fence": {
          const info = String(token.info || "").trim().split(/\s+/)[0].toLowerCase();
          const isMermaid = info === "mermaid";
          addBlock({
            ...makeBaseBlock(isMermaid ? "mermaid" : "codeBlock", token, depth, parentId),
            disposition: BlockDisposition.OMIT,
            omitReason: isMermaid ? OmitReason.MERMAID : OmitReason.CODE_BLOCK,
            omitDetail: info ? `lang: ${info}` : "",
          });
          i += 1;
          break;
        }
        case "html_block": {
          const content = String(token.content || "");
          CARD_BREAK_REGEX.lastIndex = 0;
          const matches = content.match(CARD_BREAK_REGEX) || [];
          const stripped = content.replace(/<!--[\s\S]*?-->/g, "").trim();
          if (matches.length > 0 && stripped === "") {
            const block = addBlock({
              ...makeBaseBlock("paginationMarker", token, depth, parentId),
              disposition: BlockDisposition.MARKER,
              markerCount: matches.length,
            });
            const baseLine = block.sourceStart;
            for (let m = 0; m < matches.length; m++) {
              paginationMarkers.push({ line: baseLine, index: m });
            }
          } else {
            addBlock({
              ...makeBaseBlock("html", token, depth, parentId),
              disposition: BlockDisposition.OMIT,
              omitReason: OmitReason.UNSUPPORTED_EMBED,
              omitDetail: "一期不支持自定义 HTML 块",
            });
          }
          i += 1;
          break;
        }
        case "hr": {
          addBlock({ ...makeBaseBlock("hr", token, depth, parentId) });
          i += 1;
          break;
        }
        case "bullet_list_open":
        case "ordered_list_open": {
          const closeType = token.type.replace("_open", "_close");
          const closeIdx = findMatchingClose(tk, i, to, token.type, closeType);
          const ordered = token.type === "ordered_list_open";
          const listBlock = addBlock({
            ...makeBaseBlock("list", token, depth, parentId),
            ordered,
            listStart: ordered ? Number(token.attrGet("start") ?? 1) || 1 : undefined,
            items: [],
          });
          walkListItems(tk, i + 1, closeIdx, listBlock, depth + 1);
          listBlock.itemCount = listBlock.items ? listBlock.items.length : undefined;
          i = closeIdx + 1;
          break;
        }
        case "blockquote_open": {
          const closeIdx = findMatchingClose(tk, i, to, "blockquote_open", "blockquote_close");
          const quoteBlock = addBlock({ ...makeBaseBlock("blockquote", token, depth, parentId) });
          // callout 检测：第一个内层段落以 [!type] 开头（blockquote_open 后紧跟 paragraph_open+inline）
          const innerInline = tk[i + 1] && tk[i + 1].type === "paragraph_open" ? tk[i + 2] : null;
          const calloutMatch = innerInline ? /^\[!([A-Za-z-]+)\]/.exec(String(innerInline.content || "")) : null;
          if (calloutMatch) {
            quoteBlock.type = "callout";
            quoteBlock.calloutType = calloutMatch[1].toLowerCase();
          }
          walk(tk, i + 1, closeIdx, quoteBlock.id, depth + 1);
          i = closeIdx + 1;
          break;
        }
        case "table_open": {
          const closeIdx = findMatchingClose(tk, i, to, "table_open", "table_close");
          const map = token.map || [0, 1];
          addBlock({
            ...makeBaseBlock("table", token, depth, parentId),
            rows: extractTableRows(lines, map[0], map[1]),
          });
          i = closeIdx + 1;
          break;
        }
        default:
          i += 1;
          break;
      }
    }
  }

  /**
   * 提取嵌套列表的子项（text/task/再嵌套 childList），不处理省略诊断（嵌套层保持纯文本）。
   * @returns {Array<{text: string, task?: boolean, images?: any[], childList?: {ordered: boolean, items: Array<object>}}>}
   */
  function extractChildListItems(tk, from, to) {
    const items = [];
    let i = from;
    while (i < to) {
      if (tk[i].type !== "list_item_open") {
        i += 1;
        continue;
      }
      const closeIdx = findMatchingClose(tk, i, to, "list_item_open", "list_item_close");
      const textParts = [];
      let task;
      /** @type {{ordered: boolean, items: Array<object>}|null} */
      let childList = null;
      let j = i + 1;
      while (j < closeIdx) {
        const t = tk[j];
        if ((t.type === "bullet_list_open" || t.type === "ordered_list_open") && t.nesting === 1) {
          const nestedClose = findMatchingClose(tk, j, closeIdx, t.type, t.type.replace("_open", "_close"));
          childList = { ordered: t.type === "ordered_list_open", items: extractChildListItems(tk, j + 1, nestedClose) };
          j = nestedClose + 1;
          continue;
        }
        if (t.type === "inline" && t.content) {
          const inlineText = String(t.content);
          textParts.push(inlineText);
          if (task === undefined) {
            const m = TASK_MARKER_REGEX.exec(inlineText.trim());
            if (m) task = m[1] !== " ";
          }
        }
        j += 1;
      }
      const child = { text: textParts.join("\n"), index: items.length };
      if (task !== undefined) child.task = task;
      if (childList) child.childList = childList;
      items.push(child);
      i = closeIdx + 1;
    }
    return items;
  }

  /**
   * 解析列表项：每项的省略（围栏/行内公式/GIF）与任务标记。
   */
  function walkListItems(tk, from, to, listBlock, _depth) {    let i = from;
    while (i < to) {
      if (tk[i].type !== "list_item_open") {
        i += 1;
        continue;
      }
      const closeIdx = findMatchingClose(tk, i, to, "list_item_open", "list_item_close");
      const map = tk[i].map || [0, 1];
      const item = {
        id: `${listBlock.id}-item-${listBlock.items.length + 1}`,
        index: listBlock.items.length,
        sourceStart: absLine(map[0]),
        sourceEnd: absLine(Math.max(map[1] - 1, map[0])),
        disposition: BlockDisposition.RENDER,
      };
      // 项内扫描：围栏 / 行内公式 / 嵌套列表 / 图片 / 项文本
      const textParts = [];
      let taskDetected;
      /** @type {{ordered: boolean, items: Array<{text: string, task?: boolean, images?: any[]}>}|null} */
      let childList = null;
      let j = i + 1;
      while (j < closeIdx) {
        const t = tk[j];
        if (t.type === "fence") {
          const info = String(t.info || "").trim().split(/\s+/)[0].toLowerCase();
          item.disposition = BlockDisposition.OMIT;
          item.omitReason = info === "mermaid" ? OmitReason.MERMAID : OmitReason.CODE_BLOCK;
          item.highRisk = false;
          j += 1;
          continue;
        }
        if ((t.type === "bullet_list_open" || t.type === "ordered_list_open") && t.nesting === 1) {
          // 嵌套列表：解析为 childList 结构，不混入父项 text
          const nestedClose = findMatchingClose(tk, j, closeIdx, t.type, t.type.replace("_open", "_close"));
          childList = {
            ordered: t.type === "ordered_list_open",
            items: extractChildListItems(tk, j + 1, nestedClose),
          };
          j = nestedClose + 1;
          continue;
        }
        if (t.type === "inline") {
          if (!item.omitReason) {
            const text = String(t.content || "");
            if (/^\s*\$\$/.test(text.trim()) || INLINE_FORMULA_REGEX.test(text)) {
              item.disposition = BlockDisposition.OMIT;
              item.omitReason = /^\s*\$\$/.test(text.trim()) ? OmitReason.BLOCK_FORMULA : OmitReason.INLINE_FORMULA;
              item.highRisk = item.omitReason === OmitReason.INLINE_FORMULA;
            }
          }
          if (t.content) {
            const inlineText = String(t.content);
            textParts.push(inlineText);
            if (taskDetected === undefined) {
              const m2 = TASK_MARKER_REGEX.exec(inlineText.trim());
              if (m2) taskDetected = m2[1] !== " ";
            }
          }
        }
        j += 1;
      }
      item.text = textParts.join("\n");
      if (taskDetected !== undefined) {
        item.task = taskDetected;
        if (!listBlock.taskList) listBlock.taskList = true;
      }
      if (childList) {
        item.hasNestedList = true;
        item.childList = childList;
      }
      if (!item.omitReason) {
        item.images = collectImages(lines, item.sourceStart - 1, item.sourceEnd);
        if (item.images && item.images.length > 0 && item.images.every((img) => img.gif)) {
          const textProbe = lines.slice(item.sourceStart - 1, item.sourceEnd).join("\n");
          const stripped = textProbe.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/!\[\[[^\]]*\]\]/g, "").trim();
          if (stripped) {
            item.disposition = BlockDisposition.RENDER;
          } else {
            item.disposition = BlockDisposition.OMIT;
            item.omitReason = OmitReason.GIF;
          }
        }
      }
      listBlock.items.push(item);
      if (item.disposition === BlockDisposition.OMIT) {
        diagnostics.push({
          blockId: item.id,
          reason: item.omitReason,
          highRisk: item.highRisk === true,
          sourceStart: item.sourceStart,
          sourceEnd: item.sourceEnd,
          detail: "列表项级省略",
          primary: false,
        });
      }
      i = closeIdx + 1;
    }
  }

  walk(tokens, 0, tokens.length, undefined, 0);

  // 互斥主要原因计数
  /** @type {Record<string, number> & {total: number}} */
  const omissionSummary = { total: 0 };
  for (const key of OMIT_REASON_KEYS) omissionSummary[key] = 0;
  for (const diag of diagnostics) {
    if (Object.prototype.hasOwnProperty.call(omissionSummary, diag.reason)) {
      omissionSummary[diag.reason] += 1;
      omissionSummary.total += 1;
    }
  }

  const hasRenderableContent = blocks.some(
    (b) => b.disposition === BlockDisposition.RENDER && b.type !== "paginationMarker"
  );

  return {
    source,
    blocks,
    paginationMarkers,
    diagnostics,
    omissionSummary,
    meta: { hasRenderableContent, blockCount: blocks.length },
  };
}
