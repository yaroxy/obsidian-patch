import postcss from 'postcss';
import valueParser from 'postcss-value-parser';
import { compileCustomCss } from './services/custom-css-compiler.js';
import { applyCompiledCustomCss } from './services/custom-css-inliner.js';

// Compile user CSS before it can enter any document. A functional allowlist also covers
// image-set("…"), escaped names, CSS variables inherited from Obsidian, and future URL functions.
const LOCAL_FUNCTIONS = new Set(['rgb', 'rgba', 'hsl', 'hsla', 'calc', 'min', 'max', 'clamp',
  'linear-gradient', 'radial-gradient', 'repeating-linear-gradient', 'repeating-radial-gradient',
  'translate', 'translatex', 'translatey', 'rotate', 'scale', 'counter', 'counters']);

export function applyLocalCss(html, css, warnings) {
  if (!css.trim()) return html;
  try {
    const parsed = postcss.parse(css);
    const drop = node => { node.remove(); warnings.add('External resources or unsupported CSS rules were skipped.'); };
    parsed.walkAtRules(drop);
    parsed.walkDecls(decl => {
      let permitted = !/[\\{}@]/.test(decl.value + decl.prop) && !decl.prop.startsWith('--');
      valueParser(decl.value).walk(node => {
        if (node.type === 'function' && !LOCAL_FUNCTIONS.has(node.value.toLowerCase())) permitted = false;
      });
      if (!permitted) drop(decl);
    });
    const result = applyCompiledCustomCss(html, compileCustomCss(parsed.toString()));
    if (result.diagnostics.length) warnings.add('Some CSS rules could not be applied.');
    return result.html;
  } catch {
    warnings.add('Could not parse the custom CSS. Using the selected theme.');
    return html;
  }
}
