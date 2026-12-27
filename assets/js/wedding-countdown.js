// @ts-check

/** @param {number} target @param {number} [now] */
function getCountdownParts(target, now = Date.now()) {
  if (!Number.isFinite(target) || !Number.isFinite(now)) throw new Error('Countdown requires valid timestamps.');
  const totalSeconds = Math.max(0, Math.ceil((target - now) / 1000));
  return {
    totalSeconds,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor(totalSeconds % 86400 / 3600),
    minutes: Math.floor(totalSeconds % 3600 / 60),
    seconds: totalSeconds % 60,
  };
}

/** @param {HTMLElement} root */
function mountWeddingCountdown(root) {
  if (root.dataset.countdownInitialized) return;
  const value = root.dataset.countdownTarget;
  if (!value || !/(?:Z|[+-]\d{2}:\d{2})$/.test(value)) throw new Error('Countdown target must include a timezone offset.');
  const target = Date.parse(value);
  if (!Number.isFinite(target)) throw new Error('Invalid wedding countdown target.');

  /** @param {string} selector */
  function requiredElement(selector) {
    const element = root.querySelector(selector);
    if (!(element instanceof HTMLElement)) throw new Error(`Missing countdown element: ${selector}`);
    return element;
  }
  const values = requiredElement('[data-countdown-values]');
  const fallback = requiredElement('[data-countdown-fallback]');
  const finished = requiredElement('[data-countdown-finished]');
  const heading = requiredElement('[data-countdown-heading]');
  const runningLabel = root.dataset.countdownLabel ?? 'Until our wedding';
  const finishedLabel = root.dataset.countdownFinishedLabel ?? 'Our wedding day';
  // After the wedding day ends (local midnight), the whole countdown is hidden rather than left celebrating.
  const dayEnd = root.dataset.countdownDayEnd ? Date.parse(root.dataset.countdownDayEnd) : NaN;
  /** @type {Array<'days' | 'hours' | 'minutes' | 'seconds'>} */
  const units = ['days', 'hours', 'minutes', 'seconds'];
  const counters = units.map(unit => ({ unit, element: requiredElement(`[data-countdown-unit="${unit}"]`) }));
  /** @type {number | undefined} */
  let interval;
  /** @type {number | undefined} */
  let dayEndTimer;
  root.dataset.countdownInitialized = 'true';

  function stop() {
    if (interval !== undefined) window.clearInterval(interval);
    if (dayEndTimer !== undefined) window.clearTimeout(dayEndTimer);
    interval = undefined;
    dayEndTimer = undefined;
  }

  function update() {
    const now = Date.now();
    if (Number.isFinite(dayEnd) && now >= dayEnd) {
      root.hidden = true;
      root.dataset.countdownState = 'over';
      stop();
      return false;
    }
    const remaining = getCountdownParts(target, now);
    root.hidden = false;
    fallback.hidden = true;
    if (remaining.totalSeconds === 0) {
      values.hidden = true;
      finished.hidden = false;
      if (heading.textContent !== finishedLabel) heading.textContent = finishedLabel;
      root.dataset.countdownState = 'finished';
      stop();
      if (Number.isFinite(dayEnd)) dayEndTimer = window.setTimeout(update, dayEnd - now);
      return false;
    }
    for (const { unit, element } of counters) {
      const text = String(remaining[unit]).padStart(2, '0');
      if (element.textContent !== text) element.textContent = text;
    }
    // On Hindi pages the visible values and translated units already name the timer.
    if (document.documentElement.lang !== 'hi') {
      values.setAttribute('aria-label', units.map(unit => `${remaining[unit]} ${remaining[unit] === 1 ? unit.slice(0, -1) : unit}`).join(', ') + ' until the wedding');
    }
    root.classList.toggle('countdown-long-days', remaining.days >= 1000);
    if (heading.textContent !== runningLabel) heading.textContent = runningLabel;
    values.hidden = false;
    finished.hidden = true;
    root.dataset.countdownState = 'running';
    return true;
  }

  function resume() {
    stop();
    // Recalculate from the clock, rather than decrementing a counter that can drift.
    if (update() && !document.hidden) interval = window.setInterval(update, 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else resume();
  });
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', resume);
  resume();
}

if (typeof document !== 'undefined') {
  for (const root of document.querySelectorAll('[data-wedding-countdown]')) {
    if (root instanceof HTMLElement) mountWeddingCountdown(root);
  }
}
