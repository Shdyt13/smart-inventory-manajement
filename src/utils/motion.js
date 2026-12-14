const moneyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 2,
});
const quantityFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 });
const integerFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

export const EXIT_DURATION_MS = 150;
export const ENTER_DURATION_MS = 220;
export const MAX_STAGGER_ITEMS = 8;

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function formatRollValue(value, format = 'integer') {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  if (format === 'money') return moneyFormatter.format(num);
  if (format === 'quantity') return quantityFormatter.format(num);
  if (format === 'signed') {
    const rounded = Math.round((num + Number.EPSILON) * 1e6) / 1e6;
    if (rounded === 0) return '0';
    return `${rounded > 0 ? '+' : ''}${quantityFormatter.format(rounded)}`;
  }
  return integerFormatter.format(Math.round(num));
}

export function rollNumberElement(element, targetValue, { format = 'integer', duration = 480 } = {}) {
  if (!element) return;
  const end = Number(targetValue);
  if (!Number.isFinite(end)) {
    element.textContent = '—';
    element.dataset.rollCurrent = '';
    return;
  }
  const previous = Number(element.dataset.rollCurrent);
  const start = Number.isFinite(previous) ? previous : 0;
  element.dataset.rollCurrent = String(end);

  if (prefersReducedMotion() || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function' || start === end) {
    element.textContent = formatRollValue(end, format);
    return;
  }

  if (element._rollFrame) window.cancelAnimationFrame(element._rollFrame);
  const startTime = performance.now();
  const tick = (now) => {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = start + (end - start) * eased;
    element.textContent = formatRollValue(progress >= 1 ? end : current, format);
    if (progress < 1) {
      element._rollFrame = window.requestAnimationFrame(tick);
    } else {
      element._rollFrame = 0;
    }
  };
  element._rollFrame = window.requestAnimationFrame(tick);
}

export function animateRollingNumbers(container) {
  if (!container) return;
  for (const el of container.querySelectorAll('[data-roll-value]')) {
    const value = Number(el.dataset.rollValue);
    const format = el.dataset.rollFormat || 'integer';
    rollNumberElement(el, value, { format });
  }
}

let toastHideTimer = null;
let toastExitTimer = null;

export function showAnimatedToast(root, message, type = 'success', durationMs = 4200) {
  const toast = root?.querySelector('#app-toast');
  if (!toast) return;
  window.clearTimeout(toastHideTimer);
  window.clearTimeout(toastExitTimer);
  const isError = type === 'error' || type === true;
  const isWarning = type === 'warning';
  const variant = isError ? 'toast-error' : isWarning ? 'toast-warning' : 'toast-success';
  toast.textContent = message;
  toast.className = `app-toast motion-reduce:transition-none is-visible ${variant}`;

  toastHideTimer = window.setTimeout(() => {
    if (prefersReducedMotion()) {
      toast.className = 'app-toast';
      return;
    }
    toast.classList.add('is-exiting');
    toastExitTimer = window.setTimeout(() => {
      toast.className = 'app-toast';
    }, EXIT_DURATION_MS);
  }, durationMs);
}

export function closeAnimatedDialog(dialog) {
  if (!dialog || !dialog.open) return;
  if (prefersReducedMotion()) {
    dialog.close();
    return;
  }
  if (dialog.dataset.closing === 'true') return;
  dialog.dataset.closing = 'true';
  dialog.classList.add('is-exiting');
  window.setTimeout(() => {
    dialog.classList.remove('is-exiting');
    delete dialog.dataset.closing;
    if (dialog.open) dialog.close();
  }, EXIT_DURATION_MS);
}

export function dismissBannerWithExit(banner, onDone) {
  if (!banner) {
    onDone?.();
    return;
  }
  if (prefersReducedMotion()) {
    banner.remove();
    onDone?.();
    return;
  }
  banner.classList.add('is-exiting');
  window.setTimeout(() => {
    banner.remove();
    onDone?.();
  }, EXIT_DURATION_MS);
}

const MORPH_SPINNER = '<svg class="morph-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity="0.25"/><path d="M21 12a9 9 0 0 0-9-9" stroke-linecap="round"/></svg>';
const MORPH_CHECK = '<svg class="morph-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>';

export function setButtonMorphState(button, state, label = '') {
  if (!button) return;
  if (!button.dataset.morphOriginalHtml) {
    button.dataset.morphOriginalHtml = button.innerHTML;
  }
  button.classList.add('morph-button', 'motion-reduce:transition-none');
  button.classList.remove('is-morph-loading', 'is-morph-success');
  if (state === 'loading') {
    button.disabled = true;
    button.classList.add('is-morph-loading');
    button.innerHTML = `${MORPH_SPINNER}<span>${label || 'Memproses…'}</span>`;
  } else if (state === 'success') {
    button.disabled = true;
    button.classList.add('is-morph-success');
    button.innerHTML = `${MORPH_CHECK}<span>${label || 'Berhasil'}</span>`;
  } else {
    button.disabled = false;
    button.innerHTML = button.dataset.morphOriginalHtml;
    delete button.dataset.morphOriginalHtml;
  }
}

export function waitMs(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, prefersReducedMotion() ? Math.min(ms, 180) : ms));
}

export function captureFlipPositions(container, selector = '[data-flip-id]') {
  const positions = new Map();
  if (!container || prefersReducedMotion()) return positions;
  for (const el of container.querySelectorAll(selector)) {
    const id = el.dataset.flipId;
    if (id) positions.set(id, el.getBoundingClientRect());
  }
  return positions;
}

export function playFlipAnimation(container, previousPositions, selector = '[data-flip-id]') {
  if (!container || !previousPositions?.size || prefersReducedMotion()) return;
  const elements = container.querySelectorAll(selector);
  for (const el of elements) {
    const id = el.dataset.flipId;
    const prev = id ? previousPositions.get(id) : null;
    if (!prev) {
      el.classList.add('flip-enter');
      window.setTimeout(() => el.classList.remove('flip-enter'), ENTER_DURATION_MS + 40);
      continue;
    }
    const next = el.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    el.style.transition = 'none';
    el.getBoundingClientRect();
    el.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)';
    el.style.transform = '';
    const cleanup = () => {
      el.style.transition = '';
      el.removeEventListener('transitionend', cleanup);
    };
    el.addEventListener('transitionend', cleanup, { once: true });
  }
}

export function staggerAttrs(index) {
  if (index >= MAX_STAGGER_ITEMS) return '';
  return `class="stagger-item motion-reduce:animate-none" style="--stagger-index:${index}"`;
}

export function withViewTransition(triggerEl, transitionName, updateDom) {
  if (
    prefersReducedMotion()
    || typeof document === 'undefined'
    || typeof document.startViewTransition !== 'function'
  ) {
    return Promise.resolve(updateDom());
  }
  if (triggerEl) triggerEl.style.viewTransitionName = transitionName;
  const transition = document.startViewTransition(async () => {
    if (triggerEl) triggerEl.style.viewTransitionName = '';
    await updateDom();
  });
  return transition.finished.catch(() => {});
}

export function bindSpotlight(container) {
  if (!container || prefersReducedMotion()) return;
  for (const section of container.querySelectorAll('[data-spotlight]')) {
    if (section.dataset.spotlightBound) continue;
    section.dataset.spotlightBound = 'true';
    section.addEventListener('pointermove', (event) => {
      const rect = section.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      section.style.setProperty('--spot-x', `${x.toFixed(2)}%`);
      section.style.setProperty('--spot-y', `${y.toFixed(2)}%`);
      section.classList.add('is-spotlight-active');
    });
    section.addEventListener('pointerleave', () => {
      section.classList.remove('is-spotlight-active');
    });
  }
}

export function bindMagneticButtons(container) {
  if (!container || prefersReducedMotion()) return;
  for (const button of container.querySelectorAll('[data-magnetic]')) {
    if (button.dataset.magneticBound) continue;
    button.dataset.magneticBound = 'true';
    const strength = Number(button.dataset.magneticStrength) || 6;
    button.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const rect = button.getBoundingClientRect();
      const relX = (event.clientX - rect.left) / rect.width - 0.5;
      const relY = (event.clientY - rect.top) / rect.height - 0.5;
      button.style.transform = `translate3d(${(relX * strength * 2).toFixed(2)}px, ${(relY * strength * 2).toFixed(2)}px, 0)`;
    });
    button.addEventListener('pointerleave', () => {
      button.style.transform = '';
    });
  }
}

export function bindBeforeAfterSlider(container) {
  if (!container) return;
  for (const hero of container.querySelectorAll('[data-before-after]')) {
    if (hero.dataset.sliderBound) continue;
    hero.dataset.sliderBound = 'true';
    const range = hero.querySelector('.before-after-range');
    const applySplit = (value) => {
      const clamped = Math.max(5, Math.min(95, Number(value) || 50));
      hero.style.setProperty('--split', `${clamped}%`);
    };
    applySplit(range?.value ?? 52);
    range?.addEventListener('input', (event) => applySplit(event.target.value));
  }
}
