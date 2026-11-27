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

const videoCover = document.querySelector('.video-cover');
const playVideo = videoCover.querySelector('button');
const playerTemplate = videoCover.querySelector('template');

playVideo.hidden = false;
playVideo.addEventListener('click', () => {
  videoCover.replaceChildren(playerTemplate.content.cloneNode(true));
  videoCover.querySelector('iframe').focus({ preventScroll: true });
});

const params = new URLSearchParams(location.search);
const allowedParents = new Set(['https://psy-sng.ru', 'https://www.psy-sng.ru']);
const parentOrigin = params.get('parent');
if (window.parent !== window && params.get('embed') === '1' && allowedParents.has(parentOrigin)) {
  const page = document.getElementById('page');
  let ready = false;
  let checkout = false;
  let resizeFrame = 0;
  let lastHeight = 0;

  function send(type, payload = {}) {
    window.parent.postMessage({ channel: 'sng-basic-v1', type, ...payload }, parentOrigin);
  }

  function sendHeight() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      const height = Math.ceil(page.getBoundingClientRect().height);
      if (height > 0 && height !== lastHeight) {
        send('height', { height });
        lastHeight = height;
      }
    });
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== parentOrigin ||
        event.data?.channel !== 'sng-basic-v1' || event.data.type !== 'init') return;
    ready = true;
    checkout = event.data.checkout === true;
    lastHeight = 0;
    sendHeight();
  });

  new ResizeObserver(sendHeight).observe(page);
  window.addEventListener('load', sendHeight);
  document.fonts?.ready.then(sendHeight);
  document.addEventListener('toggle', sendHeight, true);
  sendHeight();

  document.addEventListener('click', (event) => {
    if (!ready || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    if (!link) return;
    if (checkout && link.dataset.checkout === 'full') {
      event.preventDefault();
      send('checkout', { kind: link.dataset.checkout });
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

  window.addEventListener('hashchange', () => {
    const anchor = document.getElementById(location.hash.slice(1));
    if (anchor?.getClientRects().length) {
      send('anchor', { offset: Math.max(0, Math.round(anchor.getBoundingClientRect().top + window.scrollY)) });
    }
  });
}
