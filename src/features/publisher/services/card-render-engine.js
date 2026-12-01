import { CARD_PAGE_WIDTH, CARD_PAGE_HEIGHT_3_4, getCardTheme } from "./card-themes.js";
import {
  LAYOUT_ROUND_BUDGET,
  createCardPagePlan,
  createLayoutItems,
  mapManualBreaks,
  verifyPagePlan,
} from "./card-pagination.js";
import { assembleCardPageFromPlan, assembleCardCoverPage, attachOffscreenContainer, ensurePageStyle, withCardTypography } from "./card-render-assembly.js";
import { measureCardDocument, measureContentHeight } from "./card-render-measure.js";
/** 布局循环溢出重排的安全余量（px） */
export const LAYOUT_OVERFLOW_SLACK = 4;

/* 布局循环消费无类型 CardDocument（CardBlock 为 JSDoc 形状）与装箱/测量中间产物（推断 any），
   全部经 card_layout_integration.test.js / card_pagination.test.js 断言，此处关闭 unsafe-* 检查 */

/**
 * 分页布局主循环（A05）：测量 → 装箱 → 片段重建 → 溢出核验（超限收缩可用高度重排）。
 * 轮次上限固定为 LAYOUT_ROUND_BUDGET（传入更大值会被钳制，不允许绕过 §5.6 上限）。
 * 返回的页面已附着在离屏容器（可直接 capturePage）；调用方捕获完成后必须调用 detach()。
 * @param {import('./card-document.js').CardDocument} cardDoc
 * @param {object} [options]
 * @param {import('./card-themes.js').CardTheme} [options.theme]
 * @param {string} [options.themeId]
 * @param {{width?: number, height?: number}} [options.size]
 * @param {(ref: string) => string | null} [options.resolveImageSrc]
 * @param {Document} [options.document]
 * @param {import('./card-themes.js').CardTypography} [options.typography] B03 排版覆盖（字号/行高/边距）
 * @param {boolean} [options.pageNumberEnabled] 正文页码开关（C01③；默认开；封面永不编号）
 * @param {string} [options.watermarkText] 水印文案（C01③；空 = 不渲染；超宽产诊断）
 * @param {{ fields: { title: string, author?: string, date?: string, excerpt?: string, coverImage?: string, coverMode?: string } }} [options.cover] 文字封面（C01③；title 非空才生效）
 * @param {number} [options.contentHeight] 覆盖自动测算的可用内容高度（测试/覆盖入口）
 * @param {(cardDoc: any, options: any) => any} [options.measureFn] 测量注入（测试用；默认真实 DOM 测量）
 * @param {number} [options.maxRounds] 布局轮次上限（默认且至多 LAYOUT_ROUND_BUDGET）
 * @returns {Promise<{ok: boolean, pages: HTMLElement[], coverPage: HTMLElement|null, hasCover: boolean, plan: import('./card-pagination.js').CardPagePlan, diagnostics: Array<import('./card-pagination.js').PlanDiagnostic>, rounds: number, detach: () => void}>}
 */
export async function renderCardPages(cardDoc, options = {}) {
  const ownerDoc = options.document || window.document;
  const typography = options.typography;
  const theme = withCardTypography(
    options.theme || getCardTheme(options.themeId),
    typography,
  );
  const size = /** @type {{width: number, height: number}} */ (
    options.size || { width: CARD_PAGE_WIDTH, height: CARD_PAGE_HEIGHT_3_4 }
  );
  const resolveImageSrc = options.resolveImageSrc;
  const measureFn = options.measureFn || measureCardDocument;
  const maxRounds = Math.max(1, Math.min(options.maxRounds ?? LAYOUT_ROUND_BUDGET, LAYOUT_ROUND_BUDGET));

  const offscreen = attachOffscreenContainer(ownerDoc);
  const fail = (diagnostics, rounds) => {
    offscreen.detach();
    return {
      ok: false,
      pages: [],
      coverPage: null,
      hasCover: false,
      plan: /** @type {import('./card-pagination.js').CardPagePlan} */ ({ ok: false, pages: [], diagnostics }),
      diagnostics,
      rounds,
      detach: () => {},
    };
  };

  try {
    ensurePageStyle(theme, ownerDoc, typography, options.styleConsumer, options.styleId);
    const pageNumberEnabled = options.pageNumberEnabled !== false;
    let contentHeight = typeof options.contentHeight === "number"
      ? options.contentHeight
      : measureContentHeight({ theme, size, document: ownerDoc, pageNumberEnabled });

    for (let round = 1; round <= maxRounds; round += 1) {
      const measured = await measureFn(cardDoc, {
        theme,
        size,
        resolveImageSrc,
        document: ownerDoc,
        typography,
        styleConsumer: options.styleConsumer,
        styleId: options.styleId,
      });
      const items = createLayoutItems(cardDoc, measured);
      const breakBefore = mapManualBreaks(cardDoc, items);
      const plan = createCardPagePlan(items, {
        contentHeight,
        breakBeforeItemIds: breakBefore,
        itemGap: theme.tokens.contentGap,
      });
      if (!plan.ok) {
        return fail(plan.diagnostics, round);
      }
      const verification = verifyPagePlan(items, plan);
      if (!verification.ok) {
        return fail(verification.problems.map((message) =>
          /** @type {import('./card-pagination.js').PlanDiagnostic} */ ({ blockId: "", reason: "oversized-atomic", message })
        ), round);
      }

      // 装配 + 附着 + 溢出核验（§A05 ⑥）；失败页移除后收缩高度重排
      const pages = plan.pages.map((p) => assembleCardPageFromPlan(cardDoc, p, items, {
        theme,
        size,
        resolveImageSrc,
        document: ownerDoc,
        pageCount: plan.pages.length,
        contentHeight,
        pageNumberEnabled,
        watermarkText: options.watermarkText || "",
      }));
      for (const p of pages) offscreen.container.append(p);

      let worst = 0;
      for (const p of pages) {
        const contentEl = p.querySelector(".icard-content");
        if (!contentEl) continue;
        const overflow = contentEl.scrollHeight - contentEl.clientHeight;
        if (overflow > worst) worst = overflow;
      }
      if (worst <= 0) {
        // —— 封面（C01③）：正文核验通过后装配，标题非空才生效 ——
        let coverPage = null;
        if (options.cover && options.cover.fields?.title?.trim()) {
          coverPage = assembleCardCoverPage({
            theme,
            fields: options.cover.fields,
            size,
            watermarkText: options.watermarkText || "",
            document: ownerDoc,
            resolveImageSrc,
          });
          offscreen.container.append(coverPage);
          const coverBody = coverPage.querySelector(".icard-cover-body");
          if (coverBody && coverBody.scrollHeight - coverBody.clientHeight > LAYOUT_OVERFLOW_SLACK) {
            offscreen.detach();
            return fail([{
              blockId: "",
              reason: "cover-overflow",
              message: "封面内容超出画布（标题或摘要过长）。请缩短封面字段，或在设置中调整排版后重试。",
            }], round);
          }
        }
        // —— 水印超宽核验（C01③）：不截断、不阻断，产显式诊断提示缩短 ——
        const watermarkDiagnostics = [];
        const probe = pages[0] || coverPage;
        const watermarkEl = probe ? probe.querySelector(".icard-watermark") : null;
        if (watermarkEl && watermarkEl.scrollWidth > watermarkEl.clientWidth) {
          watermarkDiagnostics.push({
            blockId: "",
            reason: "watermark-overflow",
            message: "水印文案可能超出页宽被裁切，建议缩短水印文案。",
          });
        }
        return {
          ok: true,
          pages,
          coverPage,
          hasCover: coverPage !== null,
          plan,
          diagnostics: [...watermarkDiagnostics],
          rounds: round,
          detach: offscreen.detach,
        };
      }
      for (const p of pages) p.remove();
      contentHeight = Math.max(1, contentHeight - worst - LAYOUT_OVERFLOW_SLACK);
    }
    return fail([{
      blockId: "",
      reason: "oversized-atomic",
      message: `布局在 ${maxRounds} 轮内未能消除溢出，已阻断输出（不裁剪、不静默降级）。`,
    }], maxRounds);
  } catch (error) {
    offscreen.detach();
    throw error;
  }
}
