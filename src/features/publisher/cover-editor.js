const LONG_PRESS_DELAY_MS = 250;
/** 滑动阈值（像素）：手指位移超过 8px 判定为正常翻页滑动，取消长按 */
const SCROLL_THRESHOLD_PX = 8;
const MIN_SCALE = 1.0;
const MAX_SCALE = 3.0;

function attachCoverImagePanZoom(target, changed) {
  const win = target.ownerDocument.defaultView;
  const container = target.parentElement || target;
  container.classList.add('icard-cover-interactive-image-wrap');

  let currentScale = parseFloat(target.dataset.scale || '1') || 1.0;
  let currentPosX = Number(target.dataset.posX ?? 50);
  let currentPosY = Number(target.dataset.posY ?? 50);

  const isImg = target.tagName.toLowerCase() === 'img';

  let dirty = false;
  const value = () => ({ zoom: Number(currentScale.toFixed(2)), x: Math.round(currentPosX), y: Math.round(currentPosY) });
  const updateVisual = (scale, x, y) => {
    dirty = true;
    changed(value(), false);
    if (isImg) {
      target.style.setProperty('object-position', `${x}% ${y}%`);
      target.style.setProperty('transform', scale > 1.0 ? `scale(${scale})` : '');
      target.style.setProperty('transform-origin', `${x}% ${y}%`);
    } else {
      target.style.setProperty('background-position', `${x}% ${y}%`);
      target.style.setProperty('transform', scale > 1.0 ? `scale(${scale})` : '');
      target.style.setProperty('transform-origin', `${x}% ${y}%`);
    }
  };

  const commitChanges = () => {
    if (!dirty) return;
    dirty = false;
    changed(value(), true);
  };

  // 1. 桌面端：鼠标拖拽平移（Pan）与滚轮缩放（Zoom）
  let isDragging = false;
  let startClientX = 0;
  let startClientY = 0;
  let startPosX = currentPosX;
  let startPosY = currentPosY;
  /** @type {((ev: MouseEvent) => void) | null} */
  let activeMouseMove = null;
  /** @type {(() => void) | null} */
  let activeMouseUp = null;
  /** 用于抑制移动端 touch 结束后合成的模拟 mousedown 事件（防误触） */
  let lastTouchEndTime = 0;

  /** @param {MouseEvent} e */
  const onMouseDown = (e) => {
    if (e.button !== 0) return; // 仅响应鼠标左键
    if (Date.now() - lastTouchEndTime < 600) return; // 抑制移动端触控抬起后的模拟鼠标事件
    e.preventDefault();
    e.stopPropagation();

    isDragging = true;
    startClientX = e.clientX;
    startClientY = e.clientY;
    startPosX = currentPosX;
    startPosY = currentPosY;
    container.classList.add('is-dragging');

    /** @param {MouseEvent} ev */
    const onMouseMove = (ev) => {
      if (!isDragging) return;
      ev.preventDefault();

      const rect = container.getBoundingClientRect();
      const w = Math.max(rect.width || 300, 100);
      const h = Math.max(rect.height || 200, 100);

      const deltaX = ((ev.clientX - startClientX) / w) * 100;
      const deltaY = ((ev.clientY - startClientY) / h) * 100;

      // 往右拖动图片，使左侧内容露出，故 object-position 百分比变小；反之变大
      currentPosX = Math.min(100, Math.max(0, startPosX - deltaX));
      currentPosY = Math.min(100, Math.max(0, startPosY - deltaY));

      updateVisual(currentScale, currentPosX, currentPosY);
    };

    const onMouseUp = () => {
      if (!isDragging) return;
      isDragging = false;
      container.classList.remove('is-dragging');
      if (activeMouseMove) win.removeEventListener('mousemove', activeMouseMove);
      if (activeMouseUp) win.removeEventListener('mouseup', activeMouseUp);
      activeMouseMove = null;
      activeMouseUp = null;

      commitChanges();
    };

    activeMouseMove = onMouseMove;
    activeMouseUp = onMouseUp;
    win.addEventListener('mousemove', onMouseMove);
    win.addEventListener('mouseup', onMouseUp);
  };

  /** @type {number | null} */
  let wheelCommitTimer = null;

  /** @param {WheelEvent} e */
  const onWheel = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const zoomStep = e.deltaY < 0 ? 0.08 : -0.08;
    currentScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, currentScale + zoomStep));

    updateVisual(currentScale, currentPosX, currentPosY);

    if (wheelCommitTimer) win.clearTimeout(wheelCommitTimer);
    wheelCommitTimer = win.setTimeout(() => {
      commitChanges();
    }, 250);
  };

  // 2. 移动端：单指长按拖动平移 + 双指捏合缩放（Touch）
  /** @type {'idle' | 'pending' | 'panning' | 'pinching'} */
  let touchMode = 'idle';
  /** @type {number | null} */
  let longPressTimer = null;
  let touchStartPoint = { x: 0, y: 0 };
  let touchStartPos = { x: 50, y: 50 };
  let pinchStartDistance = 0;
  let pinchStartScale = 1.0;
  let pinchStartMidpoint = { x: 0, y: 0 };
  let pinchStartPos = { x: 50, y: 50 };

  const clearLongPressTimer = () => {
    if (longPressTimer) {
      win.clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  };

  /** @param {TouchEvent} e */
  const onTouchStart = (e) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      touchStartPoint = { x: touch.clientX, y: touch.clientY };
      touchStartPos = { x: currentPosX, y: currentPosY };
      touchMode = 'pending';

      clearLongPressTimer();
      longPressTimer = win.setTimeout(() => {
        longPressTimer = null;
        if (touchMode === 'pending') {
          touchMode = 'panning';
          container.classList.add('is-dragging', 'is-touch-panning');
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            try {
              navigator.vibrate(15);
            } catch {
              // 某些 WebView 环境安全策略限制振动，静默忽略
            }
          }
        }
      }, LONG_PRESS_DELAY_MS);
    } else if (e.touches.length === 2) {
      // 双指同时触控：立刻进入双指捏合缩放与构图模式，阻止画板滚动
      clearLongPressTimer();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      pinchStartDistance = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      pinchStartScale = currentScale;
      pinchStartMidpoint = {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2,
      };
      pinchStartPos = { x: currentPosX, y: currentPosY };
      touchMode = 'pinching';
      container.classList.remove('is-touch-panning');
      container.classList.add('is-dragging', 'is-touch-pinching');
      e.preventDefault();
    } else {
      clearLongPressTimer();
      touchMode = 'idle';
    }
  };

  /** @param {TouchEvent} e */
  const onTouchMove = (e) => {
    if (touchMode === 'pending') {
      // 处于长按等待窗口中：若单指位移超过阈值，判定为用户意图滚动卡片画板浏览，立即取消长按
      if (e.touches.length === 1) {
        const touch = e.touches[0];
        const dist = Math.hypot(touch.clientX - touchStartPoint.x, touch.clientY - touchStartPoint.y);
        if (dist > SCROLL_THRESHOLD_PX) {
          clearLongPressTimer();
          touchMode = 'idle';
          // 不调用 preventDefault，让系统进行天然顺滑的单指上下翻页滚动
        }
      } else {
        clearLongPressTimer();
        touchMode = 'idle';
      }
      return;
    }

    if (touchMode === 'panning') {
      if (e.touches.length !== 1) return;
      e.preventDefault();
      e.stopPropagation();

      const touch = e.touches[0];
      const rect = container.getBoundingClientRect();
      const w = Math.max(rect.width || 300, 100);
      const h = Math.max(rect.height || 200, 100);

      const deltaX = ((touch.clientX - touchStartPoint.x) / w) * 100;
      const deltaY = ((touch.clientY - touchStartPoint.y) / h) * 100;

      currentPosX = Math.min(100, Math.max(0, touchStartPos.x - deltaX));
      currentPosY = Math.min(100, Math.max(0, touchStartPos.y - deltaY));

      updateVisual(currentScale, currentPosX, currentPosY);
      return;
    }

    if (touchMode === 'pinching') {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      e.stopPropagation();

      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (pinchStartDistance > 0) {
        const scaleFactor = dist / pinchStartDistance;
        currentScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pinchStartScale * scaleFactor));
      }

      const rect = container.getBoundingClientRect();
      const w = Math.max(rect.width || 300, 100);
      const h = Math.max(rect.height || 200, 100);
      const currentMidpoint = {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2,
      };
      const deltaX = ((currentMidpoint.x - pinchStartMidpoint.x) / w) * 100;
      const deltaY = ((currentMidpoint.y - pinchStartMidpoint.y) / h) * 100;

      currentPosX = Math.min(100, Math.max(0, pinchStartPos.x - deltaX));
      currentPosY = Math.min(100, Math.max(0, pinchStartPos.y - deltaY));

      updateVisual(currentScale, currentPosX, currentPosY);
    }
  };

  /** @param {TouchEvent} e */
  const onTouchEnd = (e) => {
    clearLongPressTimer();
    lastTouchEndTime = Date.now();
    const wasActive = touchMode === 'panning' || touchMode === 'pinching';

    if (e.touches.length === 0) {
      touchMode = 'idle';
      container.classList.remove('is-dragging', 'is-touch-panning', 'is-touch-pinching');
      if (wasActive) {
        commitChanges();
      }
    } else if (touchMode === 'pinching' && e.touches.length === 1) {
      // 双指松开其中一指：退出缩放模式并提交结果
      touchMode = 'idle';
      container.classList.remove('is-dragging', 'is-touch-panning', 'is-touch-pinching');
      commitChanges();
    }
  };

  const onTouchCancel = () => {
    clearLongPressTimer();
    lastTouchEndTime = Date.now();
    const wasActive = touchMode === 'panning' || touchMode === 'pinching';
    touchMode = 'idle';
    container.classList.remove('is-dragging', 'is-touch-panning', 'is-touch-pinching');
    if (wasActive) {
      commitChanges();
    }
  };

  container.tabIndex = 0;
  container.setAttribute('role', 'group');
  container.setAttribute('aria-label', 'Cover image crop. Arrow keys move, plus and minus zoom, zero resets. Enter applies.');
  container.draggable = false;
  const onKey = event => {
    switch (event.key) {
      case 'ArrowLeft': currentPosX = Math.min(100, currentPosX + 5); break;
      case 'ArrowRight': currentPosX = Math.max(0, currentPosX - 5); break;
      case 'ArrowUp': currentPosY = Math.min(100, currentPosY + 5); break;
      case 'ArrowDown': currentPosY = Math.max(0, currentPosY - 5); break;
      case '+': case '=': currentScale = Math.min(MAX_SCALE, currentScale + 0.1); break;
      case '-': currentScale = Math.max(MIN_SCALE, currentScale - 0.1); break;
      case '0': currentScale = 1; currentPosX = currentPosY = 50; break;
      case 'Enter': event.preventDefault(); commitChanges(); return;
      default: return;
    }
    event.preventDefault();
    updateVisual(currentScale, currentPosX, currentPosY);
  };
  container.addEventListener('keydown', onKey);
  container.addEventListener('blur', commitChanges);
  // 绑定事件
  container.addEventListener('mousedown', onMouseDown);
  container.addEventListener('wheel', onWheel, { passive: false });
  container.addEventListener('touchstart', onTouchStart, { passive: false });
  container.addEventListener('touchmove', onTouchMove, { passive: false });
  container.addEventListener('touchend', onTouchEnd);
  container.addEventListener('touchcancel', onTouchCancel);

  return () => {
    container.removeEventListener('keydown', onKey);
    container.removeEventListener('blur', commitChanges);
    container.removeEventListener('mousedown', onMouseDown);
    container.removeEventListener('wheel', onWheel);
    container.removeEventListener('touchstart', onTouchStart);
    container.removeEventListener('touchmove', onTouchMove);
    container.removeEventListener('touchend', onTouchEnd);
    container.removeEventListener('touchcancel', onTouchCancel);
    if (activeMouseMove) win.removeEventListener('mousemove', activeMouseMove);
    if (activeMouseUp) win.removeEventListener('mouseup', activeMouseUp);
    activeMouseMove = null;
    activeMouseUp = null;
    clearLongPressTimer();
    if (wheelCommitTimer) win.clearTimeout(wheelCommitTimer);
  };
}

/** A local, editable copy of the measured cover. The original stays immutable for active exports. */
export function mountCoverEditor(box, original, changed) {
  const doc = box.ownerDocument;
  const host = box.createDiv({ cls: 'obsidian-patch-publisher-cover-editor' });
  const shadow = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = original.ownerDocument.getElementById('icard-theme-style').textContent + `
    *, *::before, *::after { box-sizing: border-box; }
    .icard-page { transform-origin: top left; }
    .icard-cover-interactive-image-wrap { pointer-events: auto; cursor: grab; user-select: none; }
    .icard-cover-interactive-image-wrap.is-dragging { cursor: grabbing; }
  `;
  const page = doc.importNode(original, true);
  shadow.append(style, page);
  const target = page.querySelector('[data-scale]');
  if (!target) { host.remove(); return; }
  const width = original.offsetWidth;
  const fit = () => { page.style.transform = 'scale(' + box.clientWidth / width + ')'; };
  const observer = new doc.defaultView.ResizeObserver(fit);
  observer.observe(box);
  fit();
  const stop = attachCoverImagePanZoom(target, (crop, commit) => {
    host.classList.add('is-editing');
    changed(crop, commit);
  });
  return () => { stop(); observer.disconnect(); host.remove(); };
}
