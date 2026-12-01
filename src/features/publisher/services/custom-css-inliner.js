import juice from 'juice';
import {
  prerenderCompiledPseudoElementsIntoHtml,
} from './pseudo-element-renderer.js';

const ROOT_SELECTOR = '.obsidian-patch-publisher-article';

/**
 * @typedef {{ severity: 'fatal'|'blocked'|'warning'|'info', code: string, message: string, line?: number, column?: number }} CustomCssDiagnostic
 * @typedef {{
 *   sourceIdentity: string,
 *   sourceHash: string,
 *   scopedCss: string,
 *   pseudoRules: Array<{ baseSelector: string, pseudoType: 'before'|'after', properties: Record<string, string> }>,
 *   fallbackRules?: Array<{ selector: string, properties: Record<string, string> }>,
 *   counterConfig: {
 *     resets: Array<{selector:string,name:string,value:number}>,
 *     increments: Array<{selector:string,name:string,value:number}>
 *   },
 *   matchSelectors: string[],
 *   diagnostics: CustomCssDiagnostic[],
 *   usable: boolean
 * }} CompiledCustomCssLike
 * @typedef {Object} InlineOptions
 * @property {boolean} [preserveImportant=true]
 * @property {boolean} [removeStyleTags=true]
 * @property {string} [rootSelector='.obsidian-patch-publisher-article']
 */

/**
 * @param {string} html
 * @param {string} rootClass
 * @returns {string}
 */
function unwrapRootContainer(html, rootClass) {
  const openRe = new RegExp(`^\\s*<div\\s+class=["']${rootClass}["'][^>]*>`, 'i');
  const closeRe = /<\/div>\s*$/i;
  if (!openRe.test(html) || !closeRe.test(html)) return html;
  return html.replace(openRe, '').replace(closeRe, '');
}

/**
 * @param {string} wrappedHtml
 * @param {string[]} selectors
 * @returns {{ matchedRuleCount: number, matchedElementCount: number }}
 */
function countSelectorMatches(wrappedHtml, selectors) {
  if (typeof DOMParser === 'undefined' || !Array.isArray(selectors) || selectors.length === 0) {
    return { matchedRuleCount: 0, matchedElementCount: 0 };
  }
  const doc = new DOMParser().parseFromString(wrappedHtml, 'text/html');
  const container = doc.body.firstElementChild;
  if (!container) return { matchedRuleCount: 0, matchedElementCount: 0 };

  let matchedRuleCount = 0;
  const matchedElements = new Set();
  selectors.forEach((selector) => {
    try {
      const querySelector = selector.startsWith('>') ? `:scope ${selector}` : selector;
      const elements = Array.from(container.querySelectorAll(querySelector));
      if (elements.length > 0) matchedRuleCount += 1;
      elements.forEach((element) => matchedElements.add(element));
    } catch {
      // compiler 已负责 selector 诊断；运行环境不支持时只视为未匹配。
    }
  });
  return { matchedRuleCount, matchedElementCount: matchedElements.size };
}

/**
 * Juice 的选择器切分器无法匹配属性字符串中含逗号的合法选择器。
 * 对 compiler 明确标记的这类规则使用 DOM fallback，并保持“普通声明不覆盖既有 inline，
 * !important 可以覆盖”的既有优先级合同。
 *
 * @param {string} wrappedHtml
 * @param {Array<{ selector: string, properties: Record<string, string> }>} rules
 * @returns {string}
 */
function applyFallbackRules(wrappedHtml, rules) {
  if (typeof DOMParser === 'undefined' || !rules.length) return wrappedHtml;
  const doc = new DOMParser().parseFromString(wrappedHtml, 'text/html');
  const container = doc.body.firstElementChild;
  if (!container) return wrappedHtml;

  rules.forEach((rule) => {
    const elements = Array.from(container.querySelectorAll(rule.selector));
    elements.forEach((element) => {
      const htmlElement = /** @type {HTMLElement} */ (element);
      Object.entries(rule.properties).forEach(([property, rawValue]) => {
        const important = /\s*!important\s*$/i.test(rawValue);
        const value = rawValue.replace(/\s*!important\s*$/i, '').trim();
        if (htmlElement.style.getPropertyValue(property) && !important) return;
        htmlElement.style.setProperty(property, value, important ? 'important' : '');
      });
    });
  });
  return container.outerHTML;
}

/**
 * @param {string} html
 * @param {CompiledCustomCssLike} compiled
 * @param {InlineOptions} [options]
 * @returns {{
 *   html: string,
 *   applied: boolean,
 *   diagnostics: CustomCssDiagnostic[],
 *   sourceHash: string,
 *   matchedRuleCount: number,
 *   matchedElementCount: number
 * }}
 */
export function applyCompiledCustomCss(html, compiled, options = {}) {
  const inputHtml = String(html || '');
  const diagnostics = Array.isArray(compiled?.diagnostics) ? [...compiled.diagnostics] : [];
  const sourceHash = String(compiled?.sourceHash || '');
  if (!inputHtml || !compiled?.usable) {
    return {
      html: inputHtml,
      applied: false,
      diagnostics,
      sourceHash,
      matchedRuleCount: 0,
      matchedElementCount: 0,
    };
  }
  if (!compiled.scopedCss && (!compiled.pseudoRules || compiled.pseudoRules.length === 0)) {
    return {
      html: inputHtml,
      applied: false,
      diagnostics,
      sourceHash,
      matchedRuleCount: 0,
      matchedElementCount: 0,
    };
  }

  const rootSelector = options.rootSelector || ROOT_SELECTOR;
  const rootClass = rootSelector.replace(/^\./, '');
  const wrappedHtml = `<div class="${rootClass}">${inputHtml}</div>`;

  try {
    const matchSummary = countSelectorMatches(wrappedHtml, compiled.matchSelectors || []);
    const fallbackHtml = applyFallbackRules(wrappedHtml, compiled.fallbackRules || []);
    const pseudoResult = prerenderCompiledPseudoElementsIntoHtml(
      fallbackHtml,
      compiled.pseudoRules || [],
      compiled.counterConfig || { resets: [], increments: [] }
    );
    const inlined = juice.inlineContent(pseudoResult.html, compiled.scopedCss, {
      preserveImportant: options.preserveImportant !== false,
      removeStyleTags: options.removeStyleTags !== false,
      webResources: { images: false, svgs: false },
    });
    return {
      html: unwrapRootContainer(inlined, rootClass),
      applied: matchSummary.matchedRuleCount > 0 || pseudoResult.insertedCount > 0,
      diagnostics,
      sourceHash,
      matchedRuleCount: matchSummary.matchedRuleCount + (
        pseudoResult.insertedCount > 0 ? 1 : 0
      ),
      matchedElementCount: matchSummary.matchedElementCount + pseudoResult.insertedCount,
    };
  } catch (error) {
    const errorMessage = String(error || '').replace(/^Error:\s*/i, '');
    diagnostics.push({
      severity: 'fatal',
      code: 'custom-css-inline-failed',
      message: `自定义 CSS 应用失败，已继续使用基础主题：${errorMessage || '未知错误'}`,
    });
    return {
      html: inputHtml,
      applied: false,
      diagnostics,
      sourceHash,
      matchedRuleCount: 0,
      matchedElementCount: 0,
    };
  }
}
