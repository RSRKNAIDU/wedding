// @ts-check

/** @param {HTMLElement} root */
function mountMusicPlayer(root) {
  if (root.dataset.initialized) return;
  const audioElement = root.querySelector('[data-music-audio]');
  const buttonElement = root.querySelector('[data-music-toggle]');
  const labelElement = root.querySelector('[data-music-label]');
  const statusElement = root.querySelector('[data-music-status]');
  const sourceValue = root.dataset.src;
  if (!(audioElement instanceof HTMLAudioElement) || !(buttonElement instanceof HTMLButtonElement)
    || !labelElement || !statusElement || !sourceValue) throw new Error('Invalid wedding music player markup.');
  const audio = audioElement;
  const button = buttonElement;
  const label = labelElement;
  const status = statusElement;
  const source = sourceValue;
  root.dataset.initialized = 'true';
  audio.volume = Number(root.dataset.volume);
  root.hidden = false;

  const gestures = new AbortController();
  let pausedByUser = false;
  let wanted = false;
  let pending = false;
  let sequence = 0;
  let autoplayTimer = 0;

  /** @param {'paused' | 'loading' | 'playing' | 'error'} state @param {string} [message] */
  function display(state, message = '') {
    root.dataset.state = state;
    const action = state === 'playing' ? 'Pause music' : state === 'loading' ? 'Cancel music' : 'Play music';
    label.textContent = action;
    button.setAttribute('aria-label', `${action}: ${root.dataset.title ?? 'Wedding music'}`);
    button.setAttribute('aria-pressed', String(state === 'playing'));
    button.setAttribute('aria-busy', String(state === 'loading'));
    status.textContent = message;
  }

  function stopAutomaticAttempts() {
    gestures.abort();
    window.clearTimeout(autoplayTimer);
    window.removeEventListener('load', scheduleAutoplay);
    window.removeEventListener('load', preloadAfterAssets);
  }

  /** @param {boolean} [explicit] */
  function pause(explicit = true) {
    if (explicit) pausedByUser = true;
    wanted = false;
    pending = false;
    sequence++;
    stopAutomaticAttempts();
    audio.pause();
    display('paused');
  }

  /** @param {unknown} error @param {number} attempt */
  function playbackFailed(error, attempt) {
    if (attempt !== sequence || !wanted) return;
    pending = false;
    wanted = false;
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      display('paused', 'Tap Play music to start the soundtrack.');
      return;
    }
    stopAutomaticAttempts();
    if (error instanceof DOMException && error.name === 'AbortError') {
      display('paused', 'Playback was interrupted. Tap Play music to retry.');
      return;
    }
    console.error('Wedding music could not play.', error);
    display('error', 'Music could not load. Check your connection and tap Play music to retry.');
  }

  /** @param {boolean} [manual] */
  function play(manual = false) {
    if (document.hidden || pending || (!manual && pausedByUser)) return;
    if (!audio.paused && !audio.ended) return;
    if (manual) {
      pausedByUser = false;
      stopAutomaticAttempts();
    }
    window.clearTimeout(autoplayTimer);
    wanted = true;
    pending = true;
    const attempt = ++sequence;
    display('loading');
    // Manual-only visits remain download-free; envelope visits may already be buffered.
    if (!audio.getAttribute('src')) audio.src = source;
    if (audio.error) audio.load();
    try {
      // Keep this call synchronous inside the gesture handler to retain browser activation.
      const playback = audio.play();
      playback.then(() => {
        if (attempt !== sequence || !wanted || document.hidden) {
          if (!wanted || document.hidden) audio.pause();
          return;
        }
        pending = false;
        if (!audio.paused) display('playing');
      }, (error) => playbackFailed(error, attempt));
    } catch (error) {
      playbackFailed(error, attempt);
    }
  }

  button.addEventListener('click', () => {
    if (wanted || pending || !audio.paused) pause();
    else play(true);
  });
  audio.addEventListener('playing', () => {
    if (!wanted || pausedByUser || document.hidden) {
      audio.pause();
      return;
    }
    pending = false;
    stopAutomaticAttempts();
    display('playing');
  });
  audio.addEventListener('waiting', () => {
    if (wanted && !audio.paused) display('loading');
  });
  audio.addEventListener('pause', () => {
    if (audio.paused && !pending && root.dataset.state !== 'error') {
      wanted = false;
      display('paused');
    }
  });
  audio.addEventListener('ended', () => pause());
  audio.addEventListener('error', () => {
    wanted = false;
    pending = false;
    sequence++;
    stopAutomaticAttempts();
    console.error('Wedding music loading error.', audio.error);
    display('error', 'Music could not load. Check your connection and tap Play music to retry.');
  });

  /** @param {Event} event */
  function interaction(event) {
    if (!event.isTrusted || (event.target instanceof Node && root.contains(event.target))) return;
    if (event instanceof KeyboardEvent && (event.repeat || event.ctrlKey || event.metaKey || event.altKey
      || ['Shift', 'Control', 'Alt', 'Meta', 'Escape', 'Tab'].includes(event.key))) return;
    play();
  }

  function scheduleAutoplay() {
    autoplayTimer = window.setTimeout(() => play(), 0);
  }

  function preloadAfterAssets() {
    document.fonts.ready.then(() => {
      const entrance = document.documentElement.dataset.invitationEntrance;
      if (document.hidden || pausedByUser || audio.getAttribute('src')
        || (entrance !== 'pending' && entrance !== 'open')) return;
      audio.preload = 'auto';
      audio.src = source;
      audio.load();
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('pagehide', () => pause());
  display('paused');

  if (root.dataset.startOn === 'entrance') {
    document.addEventListener('invitation:open', () => play(true), { once: true });
    if (document.readyState === 'complete') preloadAfterAssets();
    else window.addEventListener('load', preloadAfterAssets, { once: true });
  } else if (root.dataset.autoplay === 'true') {
    for (const event of ['pointerup', 'click', 'keydown']) {
      document.addEventListener(event, interaction, { signal: gestures.signal });
    }
    // Scroll is only a best-effort attempt; it does not grant autoplay permission on most browsers.
    window.addEventListener('scroll', interaction, { once: true, passive: true, signal: gestures.signal });
    if (document.readyState === 'complete') scheduleAutoplay();
    else window.addEventListener('load', scheduleAutoplay, { once: true });
  }
}

if (typeof document !== 'undefined') {
  for (const root of document.querySelectorAll('[data-music-player]')) {
    if (root instanceof HTMLElement) mountMusicPlayer(root);
  }
}
