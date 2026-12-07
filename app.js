// Plan tabs
const tabs = Array.from(document.querySelectorAll('.tab'));
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((t) => {
      const active = t === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !active;
    });
  });
});

// FAQ accordion
document.querySelectorAll('.faq-q').forEach((button) => {
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!open));
    const answer = button.closest('.faq-item').querySelector('.faq-a');
    if (answer) answer.hidden = open;
  });
});

// Email form
const form = document.querySelector('.email-form');
const status = form && form.querySelector('.form-status');

if (form) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = form.querySelector('#email');
    const value = (input.value || '').trim();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

    status.classList.toggle('is-error', !valid);
    if (!valid) {
      status.textContent = value
        ? 'Enter a valid email address.'
        : 'Enter your email to continue.';
      input.focus();
      return;
    }
    status.textContent = 'Check ' + value + ' for a sign-in link.';
  });
}

// OAuth buttons are stubs in this recreation
document.querySelectorAll('[data-oauth]').forEach((button) => {
  button.addEventListener('click', () => {
    if (!status) return;
    status.classList.remove('is-error');
    status.textContent = button.dataset.oauth + ' sign-in is not connected in this recreation.';
  });
});
