export const DEFAULT_CAPTURE_TIMEOUT_MS = 15000;
/** 捕获等待队列上限（§5.5 资源预算与有界队列防护） */
export const MAX_CAPTURE_QUEUE_SIZE = 100;

/**
 * @template T
 * @param {Promise<T>} promise
 * @param {number} timeoutMs
 * @param {string} label
 * @param {AbortSignal} [signal]
 * @returns {Promise<T>}
 */
function withTimeout(promise, timeoutMs, label, signal) {
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;
  /** @type {(() => void) | null} */
  let onAbort = null;
  const abortPromise = new Promise((_, reject) => {
    if (signal?.aborted) {
      const error = new Error(`capture aborted: ${label}`);
      error.name = "AbortError";
      reject(error);
      return;
    }
    if (signal) {
      onAbort = () => {
        const error = new Error(`capture aborted: ${label}`);
        error.name = "AbortError";
        reject(error);
      };
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
  const timeout = new Promise((_, reject) => {
    timer = window.setTimeout(() => {
      const error = Object.assign(new Error(`capture timeout: ${label} (${timeoutMs}ms)`), { code: "CAPTURE_TIMEOUT" });
      reject(error);
    }, timeoutMs);
  });
  return Promise.race([promise, timeout, abortPromise]).finally(() => {
    if (timer) window.clearTimeout(timer);
    if (signal && onAbort) signal.removeEventListener("abort", onAbort);
  });
}

/**
 * 捕获槽等待者对象。
 * @typedef {{ resolve: () => void, reject: (err: any) => void, cleanup?: () => void }} CaptureSlotWaiter
 */

const captureSlot = {
  busy: false,
  /** @type {Array<CaptureSlotWaiter | (() => void)>} */
  queue: [],
};

/**
 * 获取全局单捕获槽（§5.6：单捕获槽 + 有界 FIFO 队列，超额立即拒绝；支持 AbortSignal 取消排队与引用释放）。
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<void>}
 */
function acquireCaptureSlot(options = {}) {
  const signal = options.signal;
  if (signal?.aborted) {
    const error = new Error("capture aborted before queueing");
    error.name = "AbortError";
    return Promise.reject(error);
  }
  return new Promise((resolve, reject) => {
    if (!captureSlot.busy) {
      captureSlot.busy = true;
      resolve();
      return;
    }
    if (captureSlot.queue.length >= MAX_CAPTURE_QUEUE_SIZE) {
      const error = Object.assign(
        new Error(`capture queue limit reached (${MAX_CAPTURE_QUEUE_SIZE})`),
        { code: "CAPTURE_QUEUE_FULL" }
      );
      reject(error);
      return;
    }
    /** @type {CaptureSlotWaiter} */
    const waiter = { resolve, reject };
    if (signal) {
      const onAbort = () => {
        const idx = captureSlot.queue.indexOf(waiter);
        if (idx >= 0) {
          captureSlot.queue.splice(idx, 1);
        }
        const error = new Error("capture aborted while queued");
        error.name = "AbortError";
        reject(error);
      };
      signal.addEventListener("abort", onAbort, { once: true });
      waiter.cleanup = () => {
        signal.removeEventListener("abort", onAbort);
      };
    }
    captureSlot.queue.push(waiter);
  });
}

function releaseCaptureSlot() {
  while (captureSlot.queue.length > 0) {
    const next = captureSlot.queue.shift();
    if (typeof next === "function") {
      next();
      return;
    }
    if (next && typeof next.resolve === "function") {
      if (typeof next.cleanup === "function") next.cleanup();
      next.resolve();
      return;
    }
  }
  captureSlot.busy = false;
}

/**
 * 解析 PNG 头部像素尺寸（IHDR）：capturePage 不逐张解码（性能），实验/契约测试用它核对尺寸。
 * @param {ArrayBuffer | Uint8Array} bytes PNG 文件字节
 * @returns {{width: number, height: number}}
 */
export function readPngSize(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (view.length < 24 || signature.some((b, i) => view[i] !== b)) {
    throw new Error("not a PNG buffer");
  }
  const dv = new DataView(view.buffer, view.byteOffset, view.byteLength);
  return { width: dv.getUint32(16), height: dv.getUint32(20) };
}

/**
 * modern-screenshot 适配：domToBlob(root, {scale})
 * @param {HTMLElement} root
 * @param {number} pixelRatio
 * @param {{width: number, heightExact: number}} [offlineSize]
 * @returns {Promise<Blob>}
 */
async function captureWithModernScreenshot(root, pixelRatio, offlineSize) {
  const mod = /** @type {{domToBlob: (el: HTMLElement, opts: {scale: number}) => Promise<Blob|null>}} */ (
    await import("modern-screenshot")
  );
  /** @type {import('modern-screenshot').Options} */
  const options = {
    scale: pixelRatio, width: offlineSize.width, font: false,
    // modern-screenshot floors H × scale. At 9:16 the unadjusted product is 1919.9999999999998.
    height: (Math.round(offlineSize.heightExact * pixelRatio) + 0.5) / pixelRatio,
    fetchFn: async url => {
      if (/^data:image\//i.test(url)) return url;
      throw new Error('Only embedded local images can be captured.');
    },
  };
  const blob = await mod.domToBlob(root, options);
  if (!blob) throw new Error("modern-screenshot returned empty blob");
  return /** @type {Blob} */ (blob);
}

/**
 * 捕获页面为 PNG Blob。
 * @param {HTMLElement} root `.icard-page`
 * @param {{pixelRatio?: number, timeoutMs?: number, signal?: AbortSignal, size: {width: number, heightExact: number}}} options
 * @returns {Promise<Blob>}
 */
export async function capturePage(root, options) {

  const pixelRatio = options.pixelRatio || 2;
  const timeoutMs = options.timeoutMs || DEFAULT_CAPTURE_TIMEOUT_MS;
  const signal = options.signal;
  // 捕获前临时移除离屏 hidden 类（部分引擎对 visibility:hidden 的祖先会渲染为空白），捕获后恢复
  const offscreenParent = root.parentElement;
  const isOffscreenParent = Boolean(
    offscreenParent && offscreenParent.hasAttribute("data-icard-offscreen")
  );
  await acquireCaptureSlot({ signal });
  if (isOffscreenParent) {
    offscreenParent.classList.remove("icard-offscreen");
  }
  /** @type {Promise<Blob>} */
  let task;
  try {
    task = captureWithModernScreenshot(root, pixelRatio, options.size);
  } catch (error) {
    if (isOffscreenParent) offscreenParent.classList.add("icard-offscreen");
    releaseCaptureSlot();
    throw error;
  }
  // 槽位跟随底层任务生命周期：逻辑超时提前返回，但槽位等底层真正结束才释放（§5.6）
  let slotReleased = false;
  const releaseOnce = () => {
    if (slotReleased) return;
    slotReleased = true;
    releaseCaptureSlot();
  };
  task.then(releaseOnce, releaseOnce);
  try {
    const blob = await withTimeout(task, timeoutMs, "PNG capture", signal);
    if (!blob || blob.type !== "image/png") {
      throw new Error(`capture returned non-PNG blob (type: ${blob ? blob.type : "null"})`);
    }
    return blob;
  } finally {
    // 注意：此处只恢复离屏类，不释放捕获槽——槽位由底层 task 的 settle 回调释放（§5.6，超时不得提前放开）
    if (isOffscreenParent) {
      offscreenParent.classList.add("icard-offscreen");
    }
  }
}
