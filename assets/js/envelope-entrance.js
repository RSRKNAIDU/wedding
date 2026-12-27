// @ts-check

/** @param {HTMLDialogElement} dialog */
function mountEnvelopeEntrance(dialog) {
  if (dialog.dataset.initialized) return;
  const form = dialog.querySelector('form');
  const button = dialog.querySelector('[data-envelope-open]');
  if (!(form instanceof HTMLFormElement) || !(button instanceof HTMLButtonElement)) {
    throw new Error('Invalid envelope entrance markup.');
  }
  const root = document.documentElement;
  if (root.dataset.invitationEntrance === 'unavailable') return;
  dialog.dataset.initialized = 'true';
  button.disabled = false;
  let opening = false;
  let finished = false;
  let finishTimer = 0;

  function resetInvitationPosition() {
    if (location.hash) {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  function finish() {
    if (finished) return;
    finished = true;
    window.clearTimeout(finishTimer);
    delete root.dataset.invitationEntrance;
    dialog.close();
    const target = document.getElementById('couple-names');
    if (target instanceof HTMLElement) {
      const hadTabindex = target.hasAttribute('tabindex');
      if (!hadTabindex) target.setAttribute('tabindex', '-1');
      target.setAttribute('data-envelope-focus', '');
      target.addEventListener('blur', () => {
        if (!hadTabindex) target.removeAttribute('tabindex');
        target.removeAttribute('data-envelope-focus');
      }, { once: true });
      target.focus({ preventScroll: true });
    }
    resetInvitationPosition();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (opening || finished) return;
    opening = true;
    button.disabled = true;
    // Reset behind the opaque envelope, before the invitation becomes visible.
    resetInvitationPosition();
    dialog.classList.add('is-opening');
    finishTimer = window.setTimeout(finish, 3500);
    // Dispatch synchronously: awaiting the animation would lose the tap's audio permission.
    document.dispatchEvent(new Event('invitation:open'));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
  });
  dialog.addEventListener('animationend', (event) => {
    if (event.target === dialog && event.animationName === 'envelope-dismiss') finish();
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    finish();
  });
  dialog.addEventListener('close', () => {
    if (!finished) finish();
  });
  dialog.showModal();
  root.dataset.invitationEntrance = 'open';
  button.focus({ preventScroll: true });
}

if (typeof document !== 'undefined') {
  for (const dialog of document.querySelectorAll('[data-envelope-entrance]')) {
    if (dialog instanceof HTMLDialogElement) mountEnvelopeEntrance(dialog);
  }
}
