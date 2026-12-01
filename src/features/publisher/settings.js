import AppleTheme from './themes/apple-theme.js';
import { CARD_THEME_IDS, hasCardTheme } from './services/card-themes.js';

export const PLATFORMS = {
  wechat: { label: 'WeChat Official Accounts', short: 'WeChat', theme: 'wechat', cards: false },
  rednote: { label: 'RedNote', short: 'RedNote', theme: 'simple-white', cards: true, ratio: '3:4' },
};

export const RATIOS = { '3:4': '3∶4 · 1080 × 1440', '3:5': '3∶5 · 1080 × 1800', '9:16': '9∶16 · 1080 × 1920' };

export const ACCENTS = AppleTheme.THEME_COLORS;
export const SECTION_HEADINGS = { theme: 'Follow theme', number: 'Numbered', badge: 'Badge', zen: 'Zen' };
export const ARTICLE_SPACING = {
  lineHeight: { label: 'Line height', min: 1.4, max: 2.2, step: 0.05 },
  paragraphGap: { label: 'Paragraph gap (px)', min: 8, max: 40, step: 1 },
  letterSpacing: { label: 'Letter spacing (px)', min: 0, max: 2, step: 0.5 },
};
export function isAccent(value) {
  return typeof value === 'string' && (Object.hasOwn(ACCENTS, value) || /^#[0-9a-f]{6}$/i.test(value));
}
function articleOptions(old) {
  const options = {
    accent: isAccent(old.accent) ? old.accent : 'blue',
    fontFamily: Object.hasOwn(AppleTheme.FONTS, old.fontFamily) ? old.fontFamily : 'sans-serif',
    sectionHeading: Object.hasOwn(SECTION_HEADINGS, old.sectionHeading) ? old.sectionHeading : 'theme',
    quoteCalloutStyleMode: old.quoteCalloutStyleMode === 'neutral' ? 'neutral' : 'theme',
    coloredHeader: old.coloredHeader === true, justifyText: old.justifyText !== false,
    macCodeBlock: old.macCodeBlock !== false, codeLineNumber: old.codeLineNumber === true, imageCaptions: old.imageCaptions !== false,
  };
  for (const [key, { min, max }] of Object.entries(ARTICLE_SPACING)) {
    const value = old[key];
    options[key] = Number.isFinite(value) && value >= min && value <= max ? value : null;
  }
  return options;
}

const themeNames = {
  github: 'Minimal', wechat: 'Classic', serif: 'Serif', paper: 'Paper', grid: 'Grid', typo: 'Typo', media: 'Editorial', colorful: 'Color accents',
  'simple-white': 'Simple white', 'gradient-blue': 'Blue gradient', 'dark-gold': 'Black & gold', 'neon-purple': 'Neon purple',
  'forest-green': 'Forest green', 'rose-gold': 'Rose gold', warm: 'Warm light', cyber: 'Cyberpunk', ocean: 'Deep ocean',
  forest: 'Forest morning', elegant: 'Dark elegance', sakura: 'Cherry blossom', metal: 'Metallic', starry: 'Starry night',
  'minimal-white': 'Pure white', yueling: 'Warm umber', 'dark-night': 'Midnight',
};
export function themesFor(platform) {
  const ids = PLATFORMS[platform].cards ? CARD_THEME_IDS : AppleTheme.getThemeList().map(theme => theme.value);
  return ids.map(id => [id, themeNames[id] || id]);
}

export function normalizeSettings(data = {}) {
  data = data || {};
  const platform = Object.hasOwn(PLATFORMS, data.platform) ? data.platform : 'wechat';
  const formats = {};
  for (const [id, defaults] of Object.entries(PLATFORMS)) {
    const old = data.formats?.[id] || {};
    const acceptedTheme = defaults.cards ? hasCardTheme(old.theme) : AppleTheme.getThemeList().some(t => t.value === old.theme);
    const size = Math.round(Number(old.fontSize));
    const padding = Math.round(Number(old.padding));
    formats[id] = {
      theme: acceptedTheme ? old.theme : defaults.theme,
      fontSize: size >= 12 && size <= 22 ? size : 16,
      padding: old.padding != null && padding >= 0 && padding <= 40 ? padding : defaults.cards ? 24 : 16,
      ...(defaults.cards ? { ratio: Object.hasOwn(RATIOS, old.ratio) ? old.ratio : defaults.ratio,
        coverMode: ['adaptive', 'mixed', 'full-bleed', 'none'].includes(old.coverMode) ? old.coverMode : 'adaptive',
        coverEnabled: old.coverEnabled !== false, pageNumbers: old.pageNumbers !== false,
        watermark: typeof old.watermark === 'string' ? old.watermark : '' } : articleOptions(old)),
    };
  }
  return { platform, formats, wechatMode: data.wechatMode === 'images' ? 'images' : 'article', css: typeof data.css === 'string' ? data.css : '',
    cssPath: typeof data.cssPath === 'string' ? data.cssPath : '',
    folder: typeof data.folder === 'string' ? data.folder : '', phone: data.phone !== false };
}
