// Enable only after the owners confirm the materials and launch the chat.
const options = {
  community: false,
  teachers: { enabled: false, entries: [] }, // Each entry: { name, text, image }
  reviews: { enabled: false, entries: [] }, // Each entry: { name, text }
};

export function renderOptionalSections() {
  document.getElementById('community').hidden = !options.community;
  document.querySelector('[data-community-benefit]').hidden = !options.community;

  for (const id of ['teachers', 'reviews']) {
    const { enabled, entries } = options[id];
    if (!enabled || entries.length === 0) continue;
    const section = document.getElementById(id);
    const grid = section.querySelector('[data-records]');
    for (const { name, text, image } of entries) {
      const card = document.createElement('article');
      if (id === 'teachers' && image) {
        const photo = document.createElement('img');
        photo.src = image;
        photo.alt = '';
        photo.loading = 'lazy';
        photo.decoding = 'async';
        card.append(photo);
      }
      const heading = document.createElement('h3');
      heading.textContent = name;
      const copy = document.createElement(id === 'reviews' ? 'blockquote' : 'p');
      copy.textContent = text;
      card.append(heading, copy);
      grid.append(card);
    }
    section.hidden = false;
  }
}
