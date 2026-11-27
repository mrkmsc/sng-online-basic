const directions = [
  ['Классический гипноз', 'Последовательное погружение с помощью словесных инструкций и расслабления.', 0],
  ['Элмановский гипноз', 'Быстрое погружение с помощью последовательных инструкций и расслабления.', 1],
  ['Эриксоновский гипноз', 'Разговорный подход, косвенные внушения и построение гипнотической коммуникации.', 2],
  ['Эмоционально-образная гипнотизация', 'Работа с чувствами, ощущениями и возникающими внутренними образами.', 4],
  ['Сенсомоторная гипнотизация', 'Работа с восприятием и телесными ощущениями в диалоге.', 3],
  ['Невербальный гипноз', 'Способы гипнотизации с использованием жестов, движений и других невербальных сигналов.', 7],
  ['Система Неформальной Гипнотизации', 'Авторский подход школы, объединяющий разные методы гипнотизации.', 5],
  ['Мгновенный гипноз', 'Изучение быстрых способов введения в гипнотическое состояние.', 6],
];

const modules = [
  {
    title: '02. Механизмы гипноза',
    topics: [
      ['Гипнотический раппорт', 'Как устанавливается и поддерживается контакт в процессе гипноза.'],
      ['Голос гипнотизёра и гипнотическая речь', 'Как интонация, темп, паузы и выбор слов участвуют в гипнотическом взаимодействии.'],
      ['Антисуггестивные барьеры', 'Какие ожидания и сомнения могут влиять на восприятие внушений.'],
      ['Углубление и развитие гипнотического состояния', 'Как может меняться состояние человека по ходу гипнотизации.'],
      ['Глаза гипнотика', 'На какие особенности взгляда и зрительного внимания обращают внимание во время гипноза.'],
    ],
  },
  {
    title: '03. Практические техники гипноза',
    topics: [
      ['Быстрый гипноз и внушение'],
      ['Быстрые индукции'],
      ['Вибрационные техники'],
      ['Гипноз взглядом — занятие 1'],
      ['Гипноз взглядом — занятие 2'],
      ['Гипноз через деконцентрацию внимания'],
    ],
  },
];

function add(parent, tag, text, className) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  parent.append(element);
  return element;
}

export function renderProgram(container) {
  add(container, 'h3', '01. Восемь направлений гипнотизации', 'program-subheading');
  const grid = add(container, 'ol', '', 'modules');
  for (const [index, [title, description, graphic]] of directions.entries()) {
    const card = add(grid, 'li', '', 'module');
    const number = add(card, 'span', String(index + 1).padStart(2, '0'), 'module-no');
    number.setAttribute('aria-hidden', 'true');
    add(card, 'h4', title);
    add(card, 'p', description);
    // These are fixed SVG figures from V1. Course copy is inserted as text.
    card.insertAdjacentHTML('beforeend', '<svg class="module-figure" viewBox="0 0 100 84" aria-hidden="true">' + figures[graphic] + '</svg>');
  }

  for (const { title, topics } of modules) {
    const panel = add(container, 'details', '', 'program-panel');
    add(panel, 'summary', title);
    const list = add(panel, 'ul', '', 'program-topics');
    for (const [topic, description] of topics) {
      const item = add(list, 'li');
      add(item, 'strong', topic);
      if (description) add(item, 'p', description);
    }
  }
}

const figures = [
  '<circle cx="50" cy="42" r="37"/><circle cx="50" cy="42" r="29"/><circle cx="50" cy="42" r="20"/><circle cx="50" cy="42" r="11"/>',
  '<ellipse cx="50" cy="21" rx="38" ry="12"/><ellipse cx="50" cy="34" rx="38" ry="12"/><ellipse cx="50" cy="47" rx="38" ry="12"/><ellipse cx="50" cy="60" rx="38" ry="12"/>',
  '<path d="M2 35 Q17 48 29 35 T55 35 T80 35 T98 35"/><path d="M2 42 Q17 55 29 42 T55 42 T80 42 T98 42"/><path d="M2 49 Q17 62 29 49 T55 49 T80 49 T98 49"/>',
  '<path stroke-dasharray="1 4" d="M50 75 9 29M50 75 22 17M50 75 36 10M50 75V6M50 75 64 10M50 75 78 17M50 75 91 29"/><circle cx="50" cy="75" r="3" fill="currentColor"/>',
  '<circle cx="50" cy="31" r="26"/><circle cx="50" cy="54" r="29"/>',
  '<circle cx="50" cy="42" r="34"/><circle cx="50" cy="42" r="20"/><path d="M7 42h86M50 0v84"/><circle cx="50" cy="42" r="3.5" fill="currentColor"/>',
  '<path d="m14 70 24-57m-12 57 24-57m-12 57 24-57m-12 57 24-57m-12 57 24-57"/>',
  '<ellipse cx="40" cy="42" rx="25" ry="32"/><ellipse cx="64" cy="42" rx="25" ry="32"/>',
];
