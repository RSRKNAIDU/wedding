// @ts-check

/** @param {HTMLElement} root */
function mountImageReveals(root) {
  if (root.dataset.imageRevealsInitialized) return;
  root.dataset.imageRevealsInitialized = 'true';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || !('IntersectionObserver' in window)) return;

  /** @type {HTMLElement[]} */
  const elements = [...root.querySelectorAll('img')].filter((image) => !image.matches('.hero-background-image, .hero-corner'));
  const heroCopy = root.querySelector('.floral-hero-copy, .hero-copy');
  if (heroCopy instanceof HTMLElement) elements.push(heroCopy);
  if (!elements.length) return;
  const pending = new Set(elements);
  /** @type {Set<HTMLElement>} */
  const inView = new Set();
  const events = new AbortController();

  function cleanup() {
    observer.disconnect();
    entranceObserver.disconnect();
    events.abort();
    inView.clear();
  }

  /** @param {HTMLElement} element */
  function reveal(element) {
    if (!pending.delete(element)) return;
    inView.delete(element);
    observer.unobserve(element);
    element.dataset.imageReveal = 'visible';
    if (!pending.size) cleanup();
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const element = entry.target;
      if (!(element instanceof HTMLElement) || !pending.has(element)) continue;
      if (entry.isIntersecting) {
        inView.add(element);
        if (!(element instanceof HTMLImageElement) || element.complete) reveal(element);
      } else {
        inView.delete(element);
      }
    }
  }, { threshold: 0.05, rootMargin: '0px 0px -20px 0px' });

  function startWhenUncovered() {
    const entrance = document.documentElement.dataset.invitationEntrance;
    if (entrance === 'pending' || entrance === 'open') return;
    entranceObserver.disconnect();
    for (const element of pending) observer.observe(element);
  }

  // The envelope can close normally, be skipped, or fail open during startup.
  const entranceObserver = new MutationObserver(startWhenUncovered);
  entranceObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-invitation-entrance'],
  });

  for (const element of elements) {
    element.dataset.imageReveal = 'pending';
    if (element instanceof HTMLImageElement && !element.complete) {
      const ready = () => {
        if (inView.has(element)) reveal(element);
      };
      element.addEventListener('load', ready, { once: true, signal: events.signal });
      element.addEventListener('error', ready, { once: true, signal: events.signal });
    }
  }

  motion.addEventListener('change', () => {
    if (!motion.matches) return;
    for (const element of pending) delete element.dataset.imageReveal;
    pending.clear();
    cleanup();
  }, { signal: events.signal });

  startWhenUncovered();
}

if (typeof document !== 'undefined') {
  for (const root of document.querySelectorAll('[data-image-reveals]')) {
    if (root instanceof HTMLElement) mountImageReveals(root);
  }
}
