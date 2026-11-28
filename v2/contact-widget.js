import { contactChannels } from './contact-config.js?v=2';

const bubble = '<path d="M20.5 11.6a8.5 8.5 0 0 1-8.6 8.1 9.4 9.4 0 0 1-3.5-.7L4 20.5l1.4-3.8a7.9 7.9 0 0 1-2-5.1 8.6 8.6 0 0 1 17.1 0Z"/><circle cx="8.6" cy="11.6" r=".8"/><circle cx="12" cy="11.6" r=".8"/><circle cx="15.4" cy="11.6" r=".8"/>';
const close = '<path d="m6 6 12 12M18 6 6 18"/>';
const icons = {
  telegram: '<path d="m2.8 11.2 17.6-6.8c.8-.3 1.5.2 1.3 1.2l-3 14c-.2.9-.7 1.1-1.5.7l-4.5-3.4-2.2 2.1c-.2.2-.4.4-.8.4l.3-4.6 8.4-7.6c.4-.3-.1-.5-.5-.2L7.5 13.6 3 12.2c-1-.3-1-1 .1-1.4Z"/>',
  vk: '<path d="M3 6.5c.8 6.9 4.4 11.1 10.3 11.1h.3v-4c2.3.2 4 1.9 4.7 4h3.5a10.7 10.7 0 0 0-5-5.8 10.2 10.2 0 0 0 4.4-5.3H18c-.6 2.2-2.6 4.1-4.4 4.3V6.5h-3.2v7.2C8.5 13.2 6.8 11 6.5 6.5H3Z"/>',
  max: '<path fill-rule="evenodd" d="M12 2.2a9.8 9.8 0 0 0-9.9 9.7c0 3 .9 5.1 1.3 7.7.1 1.7 2.7 1.1 4.2-.1 1.5 1 2.8 1.3 4.5 1.3a9.3 9.3 0 1 0-.1-18.6Zm0 4.7a4.7 4.7 0 0 1 0 9.3c-.9 0-1.8-.2-2.5-.7-.5.5-1.4 1.2-1.7 1-.6-.4-1.1-2.1-1.1-3.5a5.6 5.6 0 0 1 5.3-6.1Z"/>',
};

function icon(content, className = '') {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${content}</svg>`;
}

function getChannels() {
  return Object.entries(contactChannels).filter(([id, config]) =>
    Object.hasOwn(icons, id) && config.enabled !== false && /^https:\/\//.test(config.url ?? ''));
}

export function mountContactWidget({ getProtectedRect } = {}) {
  const channels = getChannels();
  if (!channels.length || document.querySelector('.sng-contact')) return false;

  const widget = document.createElement('div');
  widget.className = 'sng-contact';
  widget.innerHTML = `<button class="sng-contact-toggle" type="button" aria-label="Связаться со школой" aria-expanded="false" aria-controls="sng-contact-menu">
    ${icon(bubble, 'sng-contact-bubble')}${icon(close, 'sng-contact-close')}
  </button>
  <ul id="sng-contact-menu" class="sng-contact-menu" aria-label="Мессенджеры школы" inert></ul>`;
  const toggle = widget.querySelector('button');
  const menu = widget.querySelector('ul');

  for (const [index, [id, channel]] of channels.entries()) {
    const item = document.createElement('li');
    item.style.setProperty('--sng-entry', channels.length - index - 1);
    const link = document.createElement('a');
    link.href = channel.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.innerHTML = icon(icons[id]);
    link.append(document.createTextNode(channel.label));
    link.addEventListener('click', () => {
      const counterId = Number(window.mainMetrikaId);
      if (counterId > 0 && typeof window.ym === 'function') {
        window.ym(counterId, 'reachGoal', 'sng_v2_contact_' + id);
      }
      setOpen(false, true);
    });
    item.append(link);
    menu.append(item);
  }
  document.body.append(widget);
  document.documentElement.classList.add('sng-contact-mounted');

  function positionMenu() {
    if (menu.inert) return;
    menu.style.removeProperty('--sng-menu-lift');
    menu.style.removeProperty('--sng-menu-space');
    const area = getProtectedRect?.();
    const button = toggle.getBoundingClientRect();
    const bottom = button.top - 10;
    const maxHeight = menu.scrollHeight;
    if (area && area.bottom > bottom - maxHeight && area.top < bottom) {
      const limit = area.top - 8;
      if (limit >= 60) {
        menu.style.setProperty('--sng-menu-lift', `${bottom - limit}px`);
        menu.style.setProperty('--sng-menu-space', `${limit - 12}px`);
      } else {
        const available = bottom - area.bottom - 8;
        if (available >= 44) menu.style.setProperty('--sng-menu-space', `${available}px`);
      }
    }
  }

  function setOpen(open, restoreFocus = false) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню связи' : 'Связаться со школой');
    menu.inert = !open;
    if (open) positionMenu();
    if (restoreFocus) toggle.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', () => setOpen(menu.inert));
  document.addEventListener('click', (event) => {
    if (!menu.inert && !widget.contains(event.target)) setOpen(false, menu.contains(document.activeElement));
  });
  document.addEventListener('keydown', (event) => {
    if (!menu.inert && event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      setOpen(false, widget.contains(document.activeElement));
    }
  });
  window.addEventListener('scroll', positionMenu, { passive: true });
  window.addEventListener('resize', positionMenu);
  return { dismiss: () => setOpen(false), reposition: positionMenu };
}
