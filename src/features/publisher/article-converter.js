/*!
MIT License

Copyright (c) 2026 林小卫 (DavidLam)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
function isRecord(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {Record<string, unknown>}
 */
function toRecord(value) {
  return isRecord(value) ? value : {};
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function toText(value) {
  return typeof value === 'string' ? value : '';
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function getToken(tokens, idx) {
  return tokens[idx] || {};
}

/**
 * @param {unknown} value
 * @returns {(CalloutInfoLike | null)[]}
 */
function getCalloutStack(value) {
  return Array.isArray(value) ? /** @type {(CalloutInfoLike | null)[]} */ (value) : [];
}

// Callout 图标配置（颜色跟随主题色）
/** @type {Record<string, CalloutIconLike>} */
const CALLOUT_ICONS = {
  // 信息类
  note: { icon: 'ℹ️', label: '备注' },
  info: { icon: 'ℹ️', label: '信息' },
  todo: { icon: '☑️', label: '待办' },
  // 摘要类
  abstract: { icon: '📄', label: '摘要' },
  summary: { icon: '📄', label: '摘要' },
  tldr: { icon: '📄', label: 'TL;DR' },
  // 提示类
  tip: { icon: '💡', label: '提示' },
  hint: { icon: '💡', label: '提示' },
  important: { icon: '💡', label: '重要' },
  // 成功类
  success: { icon: '✅', label: '成功' },
  check: { icon: '✅', label: '完成' },
  done: { icon: '✅', label: '完成' },
  // 问题类
  question: { icon: '❓', label: '问题' },
  help: { icon: '❓', label: '帮助' },
  faq: { icon: '❓', label: 'FAQ' },
  // 警告类
  warning: { icon: '⚠️', label: '警告' },
  caution: { icon: '⚠️', label: '注意' },
  attention: { icon: '⚠️', label: '注意' },
  // 失败/危险类
  failure: { icon: '❌', label: '失败' },
  fail: { icon: '❌', label: '失败' },
  missing: { icon: '❌', label: '缺失' },
  danger: { icon: '🚨', label: '危险' },
  error: { icon: '❌', label: '错误' },
  bug: { icon: '🐛', label: 'Bug' },
  // 引用类
  quote: { icon: '💬', label: '引用' },
  cite: { icon: '📝', label: '引用' },
  // 示例类
  example: { icon: '📋', label: '示例' },
};

/** @type {Record<string, string>} */
const CALLOUT_SEMANTIC_GROUPS = {
  note: 'info',
  info: 'info',
  todo: 'info',
  abstract: 'info',
  summary: 'info',
  tldr: 'info',
  tip: 'tip',
  hint: 'tip',
  important: 'tip',
  success: 'success',
  check: 'success',
  done: 'success',
  question: 'question',
  help: 'question',
  faq: 'question',
  warning: 'warning',
  caution: 'warning',
  attention: 'warning',
  failure: 'danger',
  fail: 'danger',
  missing: 'danger',
  danger: 'danger',
  error: 'danger',
  bug: 'danger',
  quote: 'quote',
  cite: 'quote',
  example: 'quote',
};

/** @type {Record<string, string>} */
const CALLOUT_SEMANTIC_COLORS = {
  info: '#2f6fdd',
  tip: '#1f8c7a',
  success: '#2d8a4a',
  question: '#7251b5',
  warning: '#b26a00',
  danger: '#c44747',
  quote: '#5f6b7a',
};

/**
 * @param {unknown} type
 * @param {string} fallbackColor
 * @returns {string}
 */
function resolveCalloutSemanticColor(type, fallbackColor) {
  const key = String(type || '').trim().toLowerCase();
  const group = CALLOUT_SEMANTIC_GROUPS[key] || 'info';
  return CALLOUT_SEMANTIC_COLORS[group] || fallbackColor;
}

export default class ArticleConverter {
  constructor(theme, md, highlight) {
    this.theme = theme;
    this.md = md;
    this.hljs = highlight;
  }

  setupRenderRules() {
    if (!this.md) return;
    const rules = this.md.renderer.rules;
    // Callout & Blockquote 智能检测渲染
    rules.blockquote_open = (tokens, idx, options, env = {}, _self) => {
      // 查找 blockquote 内的第一个文本内容，检测是否为 callout 语法
      const calloutInfo = this.detectCallout(tokens, idx);

      // 使用栈管理 callout 状态，支持嵌套
      const calloutStack = getCalloutStack(env._calloutStack);
      env._calloutStack = calloutStack;
      calloutStack.push(calloutInfo);

      if (calloutInfo) {
        return this.renderCalloutOpen(calloutInfo);
      }
      // 普通 blockquote
      return `<blockquote style="${this.getInlineStyle('blockquote')}">`;
    };

    rules.blockquote_close = (tokens, idx, options, env = {}, _self) => {
      const calloutStack = getCalloutStack(env._calloutStack);
      const calloutInfo = calloutStack.length ? calloutStack.pop() : null;
      if (calloutInfo) {
        return `</section></section>`; // 关闭内容区和外层容器
      }
      return `</blockquote>`;
    };

    rules.paragraph_open = (tokens, idx) => {
      if (getToken(tokens, idx).hidden) return '';
      return `<p style="${this.getInlineStyle('p')}">`;
    };

    rules.paragraph_close = (tokens, idx) => {
      if (getToken(tokens, idx).hidden) return '';
      return `</p>`;
    };
    rules.heading_open = (tokens, idx) => {
      const tag = getToken(tokens, idx).tag || 'h1';
      return `<${tag} style="${this.getInlineStyle(tag)}">`;
    };
    rules.bullet_list_open = () => `<ul style="${this.getInlineStyle('ul')}">`;
    rules.ordered_list_open = () => `<ol style="${this.getInlineStyle('ol')}">`;
    /**
     * @param {MarkdownTokenLike[]} tokens
     * @param {number} idx
     * @returns {{ isTask: boolean, checked: boolean, token: MarkdownTokenLike } | null}
     */
    const isTaskListItem = (tokens, idx) => {
      for (let i = idx + 1; i < tokens.length; i++) {
        const token = getToken(tokens, i);
        if (token.type === 'list_item_close') break;
        if (token.type === 'inline') {
          const content = toText(token.content);
          if (content.startsWith('☑') || content.startsWith('□') || content.startsWith('☐')) {
            return {
              isTask: true,
              checked: content.startsWith('☑'),
              token: token
            };
          }
          break;
        }
      }
      return null;
    };

    rules.list_item_open = (tokens, idx) => {
      const taskInfo = isTaskListItem(tokens, idx);
      if (taskInfo) {
        const inlineToken = taskInfo.token;
        const themeColor = this.theme.getThemeColorValue() || '#576b95';

        if (inlineToken.children && inlineToken.children.length > 0) {
          const firstChild = inlineToken.children[0];
          const firstContent = toText(firstChild.content);
          if (firstChild.type === 'text' && (firstContent.startsWith('☑') || firstContent.startsWith('□') || firstContent.startsWith('☐'))) {
            const content = firstContent;
            const restText = content.slice(1);

            /** @type {MarkdownTokenLike[]} */
            const newChildren = [];

            if (taskInfo.checked) {
              newChildren.push({
                type: 'html_inline',
                content: `<span style="display: inline-block; font-size: 1.15em; font-weight: bold; margin-right: 6px; vertical-align: -0.05em; color: #8f959e; line-height: 1;">☑</span>`
              });
              newChildren.push({
                type: 'html_inline',
                content: `<span style="text-decoration: line-through; color: #8f959e;">`
              });
              newChildren.push({
                type: 'text',
                content: restText.trimStart()
              });
              for (let j = 1; j < inlineToken.children.length; j++) {
                newChildren.push(inlineToken.children[j]);
              }
              newChildren.push({
                type: 'html_inline',
                content: `</span>`
              });
            } else {
              newChildren.push({
                type: 'html_inline',
                content: `<span style="display: inline-block; font-size: 1.15em; font-weight: bold; margin-right: 6px; vertical-align: -0.05em; color: ${themeColor}; line-height: 1;">☐</span>`
              });
              newChildren.push({
                type: 'text',
                content: restText.trimStart()
              });
              for (let j = 1; j < inlineToken.children.length; j++) {
                newChildren.push(inlineToken.children[j]);
              }
            }
            inlineToken.children = newChildren;
          }
        } else {
          const content = toText(inlineToken.content);
          const restText = content.slice(1);
          if (taskInfo.checked) {
            inlineToken.content = `<span style="display: inline-block; font-size: 1.15em; font-weight: bold; margin-right: 6px; vertical-align: -0.05em; color: #8f959e; line-height: 1;">☑</span><span style="text-decoration: line-through; color: #8f959e;">${restText.trimStart()}</span>`;
          } else {
            inlineToken.content = `<span style="display: inline-block; font-size: 1.15em; font-weight: bold; margin-right: 6px; vertical-align: -0.05em; color: ${themeColor}; line-height: 1;">☐</span>${restText.trimStart()}`;
          }
        }

        return `<li style="${this.getInlineStyle('li-task')}">`;
      }
      return `<li style="${this.getInlineStyle('li')}">`;
    };

    rules.code_inline = (tokens, idx) =>
      `<code style="${this.getInlineStyle('code')}">${this.escapeHtml(toText(getToken(tokens, idx).content))}</code>`;

    rules.strong_open = () => `<strong style="${this.getInlineStyle('strong')}">`;
    rules.em_open = () => `<em style="${this.getInlineStyle('em')}">`;
    rules.s_open = () => `<del style="${this.getInlineStyle('del')}">`;

    rules.hr = () => `<hr style="${this.getInlineStyle('hr')}">`;
    rules.table_open = (tokens, idx) => `<section style="${this.getInlineStyle('table-wrapper')}"><table style="${this.getTableStyle(tokens, idx)}">`;
    rules.table_close = () => `</table></section>`;
    rules.thead_open = () => `<thead style="${this.getInlineStyle('thead')}">`;
    rules.th_open = () => `<th style="${this.getInlineStyle('th')}">`;
    rules.td_open = () => `<td style="${this.getInlineStyle('td')}">`;
  }

  /**
   * @param {MarkdownTokenLike[]} tokens
   * @param {number} tableIdx
   * @returns {number}
   */
  getTableColumnCount(tokens, tableIdx) {
    if (!Array.isArray(tokens)) return 0;

    let rowOpen = false;
    let count = 0;
    for (let i = tableIdx + 1; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (!token) continue;
      if (token.type === 'table_close') break;
      if (token.type === 'tr_open') {
        rowOpen = true;
        count = 0;
        continue;
      }
      if (token.type === 'tr_close' && rowOpen) {
        if (count > 0) return count;
        rowOpen = false;
        continue;
      }
      if (!rowOpen || (token.type !== 'th_open' && token.type !== 'td_open')) continue;

      const colspanAttr = typeof token.attrGet === 'function' ? token.attrGet('colspan') : null;
      const colspan = Number.parseInt(colspanAttr || '1', 10);
      count += Number.isFinite(colspan) && colspan > 0 ? colspan : 1;
    }

    return count;
  }

  /**
   * @param {MarkdownTokenLike[]} tokens
   * @param {number} tableIdx
   * @returns {number}
   */
  getTableMinWidth(tokens, tableIdx) {
    const columns = this.getTableColumnCount(tokens, tableIdx);
    if (!columns) return 720;
    const width = columns <= 2 ? (columns * 180 + 80) : (columns * 230 + 80);
    return Math.max(360, Math.min(1200, width));
  }

  /**
   * @param {MarkdownTokenLike[]} tokens
   * @param {number} tableIdx
   * @returns {string}
   */
  getTableStyle(tokens, tableIdx) {
    const baseStyle = this.getInlineStyle('table');
    const minWidth = this.getTableMinWidth(tokens, tableIdx);
    const withoutWidth = baseStyle
      .replace(/(?:^|;)\s*width\s*:\s*[^;]+;?/gi, ';')
      .replace(/(?:^|;)\s*min-width\s*:\s*[^;]+;?/gi, ';')
      .replace(/(?:^|;)\s*max-width\s*:\s*[^;]+;?/gi, ';')
      .replace(/;{2,}/g, ';')
      .replace(/^\s*;\s*/, '')
      .trim();
    const normalized = withoutWidth && !withoutWidth.endsWith(';') ? `${withoutWidth};` : withoutWidth;
    return `width: ${minWidth}px; min-width: 100%; max-width: none; ${normalized}`;
  }

  /**
   * 检测 blockquote 是否为 Callout 语法
   * 并清理 marker 标识符
   * @param {MarkdownTokenLike[]} tokens - markdown-it tokens
   * @param {number} idx - blockquote_open 的索引
   * @returns {CalloutInfoLike|null} - callout 信息 { type, title, icon, label } 或 null
   */
  detectCallout(tokens, idx) {
    // 查找 blockquote 内的第一个 inline token
    for (let i = idx + 1; i < tokens.length; i++) {
      const token = getToken(tokens, i);
      if (token.type === 'blockquote_close') break;
      if (token.type === 'inline' && token.content) {
        // 只取第一行内容进行匹配
        const firstLine = toText(token.content).split('\n')[0];
        // 支持自定义 callout 类型（包含中文、连字符等），例如 [!学习研究] / [!custom-type]
        const match = firstLine.match(/^\[!\s*([^\]\r\n]+?)\s*\](?:\s+(.*))?/);
        if (match) {
          const rawType = match[1].trim();
          if (!rawType || !/\S/u.test(rawType)) return null;
          const type = rawType.toLowerCase();
          const customTitle = match[2] ? match[2].trim() : null;
          const mappedConfig = CALLOUT_ICONS[type];
          const config = mappedConfig || { icon: CALLOUT_ICONS.note.icon, label: type };
          const defaultTitle = type.charAt(0).toUpperCase() + type.slice(1);

          // --- 在 Token 阶段清理 Marker ---
          // 1. 更新 content：移除包含 marker 的第一行
          const lines = toText(token.content).split('\n');
          lines.shift();
          token.content = lines.join('\n');

          // 2. 更新 children：同步移除第一行对应的 tokens
          if (token.children) {
            const breakIdx = token.children.findIndex(c => c.type === 'softbreak' || c.type === 'hardbreak');
            if (breakIdx !== -1) {
              // 移除第一个换行符及其之前的所有内容
              token.children = token.children.slice(breakIdx + 1);
            } else {
              // 只有一行，直接清空
              token.children = [];
            }
          }

          // 3. 如果该段落变为空（说明 marker 独占一行），隐藏该段落容器
          if (toText(token.content).trim() === '') {
            if (i > 0 && getToken(tokens, i - 1).type === 'paragraph_open') getToken(tokens, i - 1).hidden = true;
            token.hidden = true; // 隐藏 inline token 本身
            if (i < tokens.length - 1 && getToken(tokens, i + 1).type === 'paragraph_close') getToken(tokens, i + 1).hidden = true;
          }

          return {
            type,
            title: customTitle || defaultTitle,
            icon: config.icon,
            label: config.label,
          };
        }
        break; // 只检查第一个 inline
      }
    }
    return null;
  }

  /**
   * 渲染 Callout 开始标签
   * @param {CalloutInfoLike} calloutInfo - { type, title, icon }
   * @returns {string} - HTML 字符串
   */
  renderCalloutOpen(calloutInfo) {
    const color = this.theme.getThemeColorValue();
    const sizes = this.theme.getSizes();
    const font = this.theme.getFontFamily();
    const quoteCalloutStyleMode = typeof this.theme.getQuoteCalloutStyleMode === 'function'
      ? this.theme.getQuoteCalloutStyleMode()
      : 'theme';

    if (quoteCalloutStyleMode === 'neutral') {
      return this.renderCalloutOpenNeutral(calloutInfo, color, sizes, font);
    }

    const safeTitle = this.escapeHtml(String(calloutInfo.title ?? ''));
    const accentColor = resolveCalloutSemanticColor(calloutInfo?.type, color);

    const containerStyle = `
      margin: 16px 0 16px 8px;
      background: ${accentColor}0D;
      border: 1px solid ${accentColor}24;
      border-radius: 4px;
      overflow: hidden;
    `.replace(/\s+/g, ' ').trim();

    const headerStyle = `
      display: flex;
      align-items: center;
      padding: 8px 12px;
      background: ${accentColor}14;
      border-bottom: 1px solid ${accentColor}24;
      font-weight: bold;
      font-size: ${sizes.base}px;
      font-family: ${font};
      color: ${accentColor};
    `.replace(/\s+/g, ' ').trim();

    const iconStyle = `margin-right: 8px; font-size: ${sizes.base + 2}px; color: ${accentColor};`;
    const titleStyle = `flex: 1; color: ${accentColor};`;

    const contentStyle = `
      padding: 12px 16px;
      font-size: ${sizes.base}px;
      line-height: 1.8;
      color: #595959;
      background: ${accentColor}0D;
    `.replace(/\s+/g, ' ').trim();

    return `<section class="obsidian-patch-publisher-callout" style="${containerStyle}">
      <section class="obsidian-patch-publisher-callout-title" style="${headerStyle}">
        <span class="obsidian-patch-publisher-callout-icon" style="${iconStyle}">${calloutInfo.icon}</span>
        <span class="obsidian-patch-publisher-callout-title-text" style="${titleStyle}">${safeTitle}</span>
      </section>
      <section class="obsidian-patch-publisher-callout-content" style="${contentStyle}">`;
  }

  /**
   * @param {CalloutInfoLike} calloutInfo
   * @param {string} themeColor
   * @param {ThemeSizesLike} sizes
   * @param {string} font
   * @returns {string}
   */
  renderCalloutOpenNeutral(calloutInfo, themeColor, sizes, font) {
    const safeTitle = this.escapeHtml(String(calloutInfo.title ?? ''));
    const accentColor = resolveCalloutSemanticColor(calloutInfo?.type, themeColor);

    const containerStyle = `
      margin: 16px 0 16px 8px;
      background: #f9f9f9;
      border: 1px solid ${accentColor}24;
      border-radius: 4px;
      overflow: hidden;
    `.replace(/\s+/g, ' ').trim();

    const headerStyle = `
      display: flex;
      align-items: center;
      padding: 8px 12px;
      background: ${accentColor}14;
      border-bottom: 1px solid ${accentColor}24;
      font-weight: bold;
      font-size: ${sizes.base}px;
      font-family: ${font};
      color: ${accentColor};
    `.replace(/\s+/g, ' ').trim();

    const iconStyle = `margin-right: 8px; font-size: ${sizes.base + 2}px; color: ${accentColor};`;
    const titleStyle = `flex: 1; color: ${accentColor};`;
    const contentStyle = `
      padding: 12px 16px;
      font-size: ${sizes.base}px;
      line-height: 1.8;
      color: #595959;
      background: #f9f9f9;
    `.replace(/\s+/g, ' ').trim();

    return `<section class="obsidian-patch-publisher-callout" style="${containerStyle}">
      <section class="obsidian-patch-publisher-callout-title" style="${headerStyle}">
        <span class="obsidian-patch-publisher-callout-icon" style="${iconStyle}">${calloutInfo.icon}</span>
        <span class="obsidian-patch-publisher-callout-title-text" style="${titleStyle}">${safeTitle}</span>
      </section>
      <section class="obsidian-patch-publisher-callout-content" style="${contentStyle}">`;
  }

  /**
   * @param {string} code
   * @param {string} lang
   * @returns {string}
   */
  highlightCode(code, lang) {
    if (!this.hljs) return this.escapeHtml(code);
    try {
      if (lang && this.hljs.getLanguage(lang)) return this.hljs.highlight(code, { language: lang }).value;
      return this.hljs.highlightAuto(code).value;
    } catch { return this.escapeHtml(code); }
  }

  /**
   * 格式化高亮代码（参考 wechat-tool formatHighlightedCode）
   */
  /**
   * @param {string} html
   * @param {boolean} [preserveNewlines]
   * @returns {string}
   */
  formatHighlightedCode(html, preserveNewlines = false) {
    let formatted = html;
    // 将 span 之间的空格移到 span 内部
    formatted = formatted.replace(/(<span[^>]*>[^<]*<\/span>)(\s+)(<span[^>]*>[^<]*<\/span>)/g,
      (_match, span1, spaces, span2) => String(span1) + String(span2).replace(/^(<span[^>]*>)/, `$1${String(spaces)}`));
    formatted = formatted.replace(/(\s+)(<span[^>]*>)/g,
      (_match, spaces, span) => String(span).replace(/^(<span[^>]*>)/, `$1${String(spaces)}`));
    // 替换制表符为4个空格
    formatted = formatted.replace(/\t/g, '    ');

    // wechat-tool 的逻辑：如果是 lineNumbers 模式（preserveNewlines=false），将空格转为 &nbsp;
    // 如果不是（preserveNewlines=true），将换行转为 <br/> 且空格转为 &nbsp;
    if (preserveNewlines) {
      formatted = formatted
        .replace(/\r\n/g, '<br/>')
        .replace(/\n/g, '<br/>')
        .replace(/(>[^<]+)|(^[^<]+)/g, str => String(str).replace(/\s/g, '&nbsp;'));
    } else {
      formatted = formatted.replace(/(>[^<]+)|(^[^<]+)/g, str => String(str).replace(/\s/g, '&nbsp;'));
    }
    return formatted;
  }

  /**
   * @param {string} html
   * @returns {string}
   */
  inlineHighlightStyles(html) {
    /** @type {Record<string, string>} */
    const map = {
      'hljs-keyword': 'color:#ff7b72 !important;', 'hljs-built_in': 'color:#ffa657 !important;',
      'hljs-type': 'color:#ffa657 !important;', 'hljs-literal': 'color:#79c0ff !important;',
      'hljs-number': 'color:#79c0ff !important;', 'hljs-string': 'color:#a5d6ff !important;',
      'hljs-symbol': 'color:#a5d6ff !important;', 'hljs-comment': 'color:#8b949e !important;font-style:italic !important;',
      'hljs-doctag': 'color:#8b949e !important;', 'hljs-meta': 'color:#ffa657 !important;',
      'hljs-attr': 'color:#79c0ff !important;', 'hljs-attribute': 'color:#79c0ff !important;',
      'hljs-name': 'color:#7ee787 !important;', 'hljs-tag': 'color:#7ee787 !important;',
      'hljs-selector-tag': 'color:#7ee787 !important;', 'hljs-selector-class': 'color:#d2a8ff !important;',
      'hljs-selector-id': 'color:#79c0ff !important;', 'hljs-variable': 'color:#ffa657 !important;',
      'hljs-template-variable': 'color:#ffa657 !important;', 'hljs-params': 'color:#e6e6e6 !important;',
      'hljs-function': 'color:#d2a8ff !important;', 'hljs-title': 'color:#d2a8ff !important;',
      'hljs-punctuation': 'color:#e6e6e6 !important;', 'hljs-property': 'color:#79c0ff !important;',
      'hljs-operator': 'color:#ff7b72 !important;', 'hljs-regexp': 'color:#a5d6ff !important;',
      'hljs-subst': 'color:#e6e6e6 !important;',
    };

    // 改进：处理 class 属性包含多个类名的情况
    return html.replace(/class="([^"]*)"/g, (match, classNames) => {
      const classes = String(classNames || '').split(/\s+/);
      let styles = '';
      for (const cls of classes) {
        if (map[cls]) {
          styles += map[cls];
        }
      }
      return styles ? `style="${styles}"` : match;
    }).replace(/class="[^"]*"/g, ''); // 再次清理未匹配的 class
  }

  /**
   * 创建代码块 - 照抄 wechat-tool 的实现
   * 使用 wechat-tool 的颜色和结构
   */
  /**
   * @param {string} content
   * @param {string} lang
   * @returns {string}
   */
  createCodeBlock(content, lang) {
    const showMac = this.theme.macCodeBlock;
    const showLineNum = this.theme.codeLineNumber;

    // wechat-tool 的颜色配置（GitHub Dark 主题）
    const background = '#0d1117';  // GitHub Dark 背景
    const color = '#f0f6fc';       // GitHub Dark 文字
    const barBackground = '#161b22'; // 工具栏背景
    const borderColor = '#30363d';   // 边框颜色

    let lines = content.replace(/\r\n/g, '\n').split('\n');
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();

    // Mac 头部
    // 关键修正：
    // 1. 各红绿灯圆点使用 section 标签而非 span 标签。微信公众号草稿箱 API 会过滤没有文字内容的 span，但对 section 块级容器属性（width/height/border-radius/background）全量保留。
    // 2. 标签之间不留 HTML 空格/换行，消除间隙，使红绿灯在 Obsidian 预览、剪贴板复制及草稿箱同步中均完美保持 10px 紧凑精致对齐。
    const macHeader = showMac ? `<section style="display:block !important;background:${barBackground} !important;padding:8px 12px 6px 12px !important;border:none !important;border-bottom:1px solid ${borderColor} !important;border-radius:8px 8px 0 0 !important;line-height:1 !important;font-size:0 !important;"><section style="display:inline-block !important;width:10px !important;height:10px !important;border-radius:50% !important;background:#ff5f57 !important;margin-right:6px !important;vertical-align:middle !important;"></section><section style="display:inline-block !important;width:10px !important;height:10px !important;border-radius:50% !important;background:#ffbd2e !important;margin-right:6px !important;vertical-align:middle !important;"></section><section style="display:inline-block !important;width:10px !important;height:10px !important;border-radius:50% !important;background:#28c840 !important;vertical-align:middle !important;"></section></section>` : '';

    // 统一行高和字体变量
    const lineHeight = '1.75';
    // const fontSize = '13px';

    let codeHtml;

    if (showLineNum) {
      // 带行号：逐行处理
      const highlightedLines = lines.map(lineRaw => {
        const lineHtml = this.highlightCode(lineRaw, lang);
        const styled = this.inlineHighlightStyles(lineHtml);
        // 注意：这里 formatHighlightedCode 第二个参数为 false，不包含 <br>，不包含 &nbsp; (除非内部逻辑处理)
        // 实际上 formatHighlightedCode 第二个参数为 false 时，只做空格处理
        // wechat-tool 中： return formatted === '' ? '&nbsp;' : formatted
        const formatted = this.formatHighlightedCode(styled, false);
        return formatted === '' ? '&nbsp;' : formatted;
      });

      // 行号列
      const lineNumbersHtml = highlightedLines.map((_, idx) =>
        `<section style="height:1.75em !important;line-height:${lineHeight} !important;padding:0 12px 0 12px !important;font-size:13px !important;color:#95989C !important;text-align:right !important;white-space:nowrap !important;vertical-align:top !important;margin:0 !important;">${idx + 1}</section>`
      ).join('');

      // 代码内容
      // 关键改动：回归 wechat-tool 原始方案 —— 使用 <br> 拼接代码行，而不是 div 分割
      // 这样右侧就是一个单一的文本流，高度严格由 line-height 控制
      const codeInnerHtml = highlightedLines.join('<br/>');

      const codeLinesHtml = `<section class="code-lines" style="white-space:nowrap !important;display:inline-block !important;width:max-content !important;min-width:100% !important;max-width:none !important;line-height:${lineHeight} !important;font-size:13px !important;">${codeInnerHtml}</section>`;

      // 行号列容器样式
      const lineNumberColumnStyles = `text-align:right !important;padding:12px 0 12px 0 !important;border-right:1px solid rgba(255,255,255,0.1) !important;user-select:none !important;background:transparent !important;flex:0 0 auto !important;min-width:3.5em !important;margin:0 !important;`;

      // 注意 flex 容器的 padding 0，内部 padding 分别在 lineNumberColumn 和 code section
      codeHtml = `<section class="code-with-line-numbers" style="display:flex !important;align-items:flex-start !important;overflow-x:hidden !important;overflow-y:visible !important;width:100% !important;max-width:100% !important;padding:0 !important;margin:0 !important;box-sizing:border-box !important;">
        <section class="code-line-numbers" style="${lineNumberColumnStyles}">${lineNumbersHtml}</section>
        <section class="code-scroll" style="flex:1 1 0% !important;width:0 !important;max-width:calc(100% - 3.5em) !important;overflow-x:scroll !important;overflow-y:visible !important;-webkit-overflow-scrolling:touch !important;scrollbar-gutter:stable !important;scrollbar-color:rgba(255,255,255,0.58) rgba(255,255,255,0.18) !important;padding:12px 12px 16px 16px !important;margin:0 !important;min-width:0 !important;box-sizing:border-box !important;">${codeLinesHtml}</section>
      </section>`;
    } else {
      // 无行号
      const highlighted = this.highlightCode(lines.join('\n'), lang);
      const styled = this.inlineHighlightStyles(highlighted);
      // preserveNewlines=true -> 包含 <br>
      const formatted = this.formatHighlightedCode(styled, true);
      // 改动：white-space: nowrap !important
      const codeLinesHtml = `<section class="code-lines" style="white-space:nowrap !important;display:inline-block !important;min-width:100% !important;word-break:keep-all !important;overflow-wrap:normal !important;line-height:${lineHeight} !important;font-size:13px !important;margin:0 !important;">${formatted}</section>`;

      codeHtml = `<section class="code-without-line-numbers" style="display:flex !important;align-items:flex-start !important;overflow-x:hidden !important;overflow-y:visible !important;width:100% !important;padding:0 !important;margin:0 !important;">
        <section class="code-scroll" style="flex:1 1 auto !important;width:100% !important;max-width:100% !important;overflow-x:scroll !important;overflow-y:visible !important;scrollbar-gutter:stable !important;scrollbar-color:rgba(255,255,255,0.58) rgba(255,255,255,0.18) !important;padding:12px 12px 16px 12px !important;min-width:0 !important;margin:0 !important;box-sizing:border-box !important;">${codeLinesHtml}</section>
      </section>`;
    }

    // 外层容器
    return `<section class="code-snippet__fix" style="width:100% !important;margin:12px 0 !important;background:${background} !important;border:1px solid ${borderColor} !important;border-radius:8px !important;overflow:hidden !important;box-shadow: 0 4px 12px rgba(0,0,0,0.3) !important;display:block !important;">
${macHeader}
<section style="padding:0 !important;border:none !important;background:${background} !important;color:${color} !important;font-family:'SF Mono',Consolas,Monaco,monospace !important;font-size:13px !important;line-height:${lineHeight} !important;white-space:normal !important;overflow-x:hidden !important;display:block !important;">
<pre style="margin:0 !important;padding:0 !important;background:${background} !important;font-family:inherit !important;font-size:13px !important;line-height:inherit !important;color:${color} !important;white-space:normal !important;overflow-x:visible !important;display:block !important;width:100% !important;max-width:100% !important;">${codeHtml}</pre>
</section>
</section>`;
  }

  /**
   * @param {string} tagName
   * @returns {string}
   */
  getInlineStyle(tagName) { return this.theme.getStyle(tagName); }

  escapeHtml(text) {
    /** @type {Record<string, string>} */
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return text.replace(/[&<>"']/g, m => entities[m] || m);
  }
}
