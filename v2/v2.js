import { renderProgram } from './program.js?v=3';
import { renderOptionalSections } from './options.js';
import { mountContactWidget } from './contact-widget.js?v=2';

renderProgram(document.getElementById('program-content'));
renderOptionalSections();

const navToggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('navigation');
navToggle.hidden = false;

function closeMenu() {
  navToggle.setAttribute('aria-expanded', 'false');
}

navToggle.addEventListener('click', () => {
  const expanded = navToggle.getAttribute('aria-expanded') === 'true';
  navToggle.setAttribute('aria-expanded', String(!expanded));
});
nav.addEventListener('click', closeMenu);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    navToggle.focus();
  }
});

if ('IntersectionObserver' in window) {
  const diagram = document.querySelector('.diagram');
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      diagram.classList.add('is-visible');
      observer.disconnect();
    }
  });
  observer.observe(diagram);
}

for (const cover of document.querySelectorAll('.video-cover')) {
  const button = cover.querySelector('button');
  const player = cover.querySelector('template');
  button.hidden = false;
  button.addEventListener('click', () => {
    cover.replaceChildren(player.content.cloneNode(true));
    cover.querySelector('iframe').focus({ preventScroll: true });
  }, { once: true });
}

const params = new URLSearchParams(location.search);
const allowedParents = new Set(['https://psy-sng.ru', 'https://www.psy-sng.ru']);
const parentOrigin = params.get('parent');
const embedded = window.parent !== window && params.get('embed') === '1' && allowedParents.has(parentOrigin);
const paymentPanel = document.querySelector('.offer-purchase');
if (!embedded) mountContactWidget({ getProtectedRect: () => paymentPanel.getBoundingClientRect() });
if (embedded) {
  const page = document.getElementById('page');
  const cartButton = paymentPanel.querySelector('[data-checkout="full"]');
  const installmentButton = paymentPanel.querySelector('[data-checkout="installment"]');
  const installmentStatus = document.getElementById('installment-status');
  let ready = false;
  let installmentLoading = false;
  let questions = [];
  let lastPayment = '';
  let resizeFrame = 0;
  let lastHeight = 0;

  function send(type, payload = {}) {
    window.parent.postMessage({ channel: 'sng-basic-v2', type, ...payload }, parentOrigin);
  }

  function sendHeight() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      const height = Math.ceil(page.getBoundingClientRect().height);
      const rect = paymentPanel.getBoundingClientRect();
      const payment = { top: Math.floor(rect.top + window.scrollY), bottom: Math.ceil(rect.bottom + window.scrollY) };
      const paymentKey = payment.top + ':' + payment.bottom;
      if (height > 0 && (height !== lastHeight || paymentKey !== lastPayment)) {
        send('height', { height, payment });
        lastHeight = height;
        lastPayment = paymentKey;
      }
    });
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== parentOrigin ||
        event.data?.channel !== 'sng-basic-v2') return;
    if (event.data.type === 'installment-status') {
      const state = event.data.state;
      if (!['loading', 'unavailable', 'opened'].includes(state)) return;
      installmentLoading = state === 'loading';
      installmentButton.disabled = installmentLoading;
      installmentStatus.textContent = {
        loading: 'Подключаем форму Т-Банка…',
        unavailable: 'Форма Т-Банка не загрузилась. Попробуйте ещё раз.',
        opened: ''
      }[state];
      installmentStatus.hidden = state === 'opened';
      return;
    }
    if (event.data.type !== 'init') return;
    ready = true;
    cartButton.disabled = event.data.checkout !== true;
    installmentButton.disabled = installmentLoading || event.data.installment !== true;
    questions = Array.isArray(event.data.questions) ? event.data.questions : [];
    document.documentElement.classList.toggle('sng-contact-mounted', event.data.widget === true);
    lastHeight = 0;
    sendHeight();
    if (location.hash) requestAnimationFrame(sendHashAnchor);
  });

  new ResizeObserver(sendHeight).observe(page);
  window.addEventListener('load', sendHeight);
  document.fonts?.ready.then(sendHeight);
  document.addEventListener('toggle', sendHeight, true);
  sendHeight();

  document.addEventListener('pointerdown', () => { if (ready) send('dismiss-contact'); });
  document.addEventListener('keydown', (event) => {
    if (ready && event.key === 'Escape') send('dismiss-contact');
  });

  cartButton.addEventListener('click', () => send('checkout', { kind: 'full' }));
  installmentButton.addEventListener('click', () => {
    installmentLoading = true;
    installmentButton.disabled = true;
    send('checkout', { kind: 'installment' });
  });

  document.addEventListener('click', (event) => {
    if (!ready || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    if (!link) return;
    const question = link.dataset.question;
    if (question && questions.includes(question)) {
      event.preventDefault();
      send('question', { kind: question });
      return;
    }
    const hash = link.getAttribute('href');
    if (!hash?.startsWith('#')) return;
    const anchor = document.getElementById(hash.slice(1));
    if (!anchor || !anchor.getClientRects().length) return;
    event.preventDefault();
    anchor.setAttribute('tabindex', '-1');
    anchor.focus({ preventScroll: true });
    send('anchor', { offset: Math.max(0, Math.round(anchor.getBoundingClientRect().top + window.scrollY)) });
  });

  function sendHashAnchor() {
    const anchor = document.getElementById(location.hash.slice(1));
    if (anchor?.getClientRects().length) {
      send('anchor', { offset: Math.max(0, Math.round(anchor.getBoundingClientRect().top + window.scrollY)) });
    }
  }

  window.addEventListener('hashchange', sendHashAnchor);
}
