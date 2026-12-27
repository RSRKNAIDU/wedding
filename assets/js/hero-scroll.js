const scrollPrompts = document.querySelectorAll('.hero-scroll-down');

for (const prompt of scrollPrompts) {
  const root = document.documentElement;
  const setVisible = (visible) => {
    prompt.hidden = !visible;
    prompt.style.display = visible ? '' : 'none';
  };
  const updateVisibility = () => {
    const entranceState = root.dataset.invitationEntrance;
    const invitationIsOpen = entranceState === 'pending' || entranceState === 'open';
    setVisible(!invitationIsOpen && window.scrollY <= 20);
  };

  window.addEventListener('scroll', updateVisibility, { passive: true });
  new MutationObserver(updateVisibility).observe(root, {
    attributes: true,
    attributeFilter: ['data-invitation-entrance'],
  });
  updateVisibility();
}