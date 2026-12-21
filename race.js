// This is a walkthrough, not a live database. The concurrent order and
// recheck are from the refund demo's first recorded agent run (2026-12-18).
const scenarios = [
  {
    story: 'The ordinary tests pass because B finishes before A starts. When A reads the order, it’s already marked refunded. Only one refund is recorded.',
    events: [
      ['B', 'Read', 'B sees a paid order.'],
      ['B', 'Insert', 'B records the first refund.', 1],
      ['B', 'Update', 'B marks the order refunded.', 1, true],
      ['A', 'Read', 'A sees “refunded” and stops.', 1, true],
    ],
  },
  {
    story: 'B records a refund. Before B updates the order, A reads “paid” and refunds it again. Seria reproduced the failure in all three replays.',
    events: [
      ['B', 'Read', 'B sees a paid order.'],
      ['B', 'Insert', 'B records a refund. The order still says “paid”.', 1],
      ['A', 'Read', 'A reads the same “paid” status.', 1],
      ['A', 'Insert', 'A records a second refund for the same order.', 2],
      ['A', 'Update', 'A marks the order refunded.', 2, true],
      ['B', 'Update', 'B updates the order too. Two refunds remain.', 2, true],
    ],
  },
  {
    story: 'A coding agent combined the conditional update and refund insert in one statement. It reran the check. Neither of the two schedules explored produced a duplicate.',
    events: [
      ['B', 'Claim', 'B claims the paid order and inserts a refund atomically.', 1, true],
      ['A', 'Claim', 'A finds no paid order to claim. No refund is inserted.', 1, true],
      ['A', 'Read', 'A confirms the order exists and returns a conflict.', 1, true],
    ],
  },
];

const get = id => document.getElementById(id);
const modes = document.querySelector('.modes');
const tracks = document.querySelector('.tracks');
const play = get('play');
const previous = get('previous');
const next = get('next');
let events, cursor, timer;

function render() {
  const [, , detail, refunds = 0, refunded] = events[cursor];
  get('status').textContent = refunded ? 'refunded' : 'paid';
  get('count').textContent = refunds;
  get('count').classList.toggle('broken', refunds > 1);
  get('position').textContent = (cursor + 1) + ' / ' + events.length;
  const result = get('result');
  result.textContent = refunds > 1 ? 'Rule broken' : cursor === events.length - 1 ? 'Rule holds' : '';
  result.classList.toggle('broken', refunds > 1);
  if (get('step').textContent !== detail) get('step').textContent = detail;
  tracks.querySelectorAll('button').forEach((node, i) => {
    node.setAttribute('aria-current', String(i === cursor));
    node.classList.toggle('pending', i > cursor);
  });
  previous.setAttribute('aria-disabled', String(cursor === 0));
  next.setAttribute('aria-disabled', String(cursor === events.length - 1));
  play.dataset.playing = Boolean(timer);
  play.textContent = timer ? 'Pause' : cursor === events.length - 1 ? 'Replay' : 'Play';
}

function stop() {
  clearInterval(timer);
  timer = null;
}

function seek(index) {
  if (index < 0 || index >= events.length) return;
  stop();
  cursor = index;
  render();
}

function selectScenario(index) {
  const scenario = scenarios[index];
  events = scenario.events;
  get('story').textContent = scenario.story;
  modes.querySelectorAll('button').forEach((button, i) => {
    button.setAttribute('aria-pressed', String(index === i));
  });

  tracks.replaceChildren();
  events.forEach(([lane, action, description], i) => {
    const node = document.createElement('button');
    node.className = lane;
    const [, , , refunds = 0, refunded] = events[i];
    for (const text of ['0' + (i + 1), lane, action, refunded ? 'refunded' : 'paid', refunds]) {
      const cell = document.createElement('span');
      cell.textContent = text;
      node.append(cell);
    }
    node.setAttribute('aria-description', description);
    node.addEventListener('click', () => seek(i));
    tracks.append(node);
  });
  seek(events.length - 1);
}

modes.querySelectorAll('button').forEach((button, index) => {
  button.addEventListener('click', () => selectScenario(index));
});
previous.addEventListener('click', () => seek(cursor - 1));
next.addEventListener('click', () => seek(cursor + 1));
play.addEventListener('click', () => {
  if (timer) {
    stop();
  } else {
    if (cursor === events.length - 1) cursor = 0;
    timer = setInterval(() => {
      cursor++;
      if (cursor === events.length - 1) stop();
      render();
    }, 1900);
  }
  render();
});

document.querySelectorAll('[data-step]').forEach(link => {
  link.addEventListener('click', () => {
    selectScenario(1);
    seek(Number(link.dataset.step));
  });
});

modes.hidden = false;
document.querySelector('.player').hidden = false;
selectScenario(1);

// Each branch consumes the next statement of one request. No branch
// reorders a request internally. These are model schedules, not run results.
function schedules(a, b, prefix = '') {
  if (!a || !b) return [prefix + 'A'.repeat(a) + 'B'.repeat(b)];
  return [...schedules(a - 1, b, prefix + 'A'), ...schedules(a, b - 1, prefix + 'B')];
}

function drawMatrix(svg, orders, width, height, gap) {
  for (const [x, order] of orders.entries()) {
    const column = document.createElementNS(svg.namespaceURI, 'path');
    const blocks = [...order].map((actor, y) => actor === 'A'
      ? `M${x * width} ${y * height}h${width - gap}v${height - gap}h-${width - gap}Z`
      : '');
    column.setAttribute('d', blocks.join(''));
    svg.append(column);
  }
}

const plot = document.querySelector('.plot');
const chart = plot.querySelector('svg');
const slider = plot.querySelector('input');
const label = document.querySelector('.matrix output');
const orders = schedules(3, 3);
drawMatrix(chart, orders, 34, 56, 3);
drawMatrix(document.querySelector('.endpaper'), schedules(4, 4), 16, 16, 2);

function inspect() {
  const index = slider.valueAsNumber - 1;
  const text = orders[index].split('').join(' ');
  slider.setAttribute('aria-valuetext', `Schedule ${index + 1} of 20, ${text}`);
  label.textContent = String(index + 1).padStart(2, '0') + ' / 20    ' + text;
  for (const [i, column] of [...chart.children].entries()) {
    column.classList.toggle('selected', i === index);
  }
  plot.style.setProperty('--column', index);
}

// The recorded requests identify a column independently of display order.
const recorded = scenarios[1].events.map(([actor]) => actor).join('');
document.querySelector('.recorded').addEventListener('click', () => {
  slider.value = orders.indexOf(recorded) + 1;
  inspect();
  slider.focus({ preventScroll: true });
});
// A tapped range control does not retain focus in every mobile browser.
document.addEventListener('pointerdown', event => {
  plot.classList.toggle('touched', event.pointerType !== 'mouse' && event.target === slider);
});
slider.addEventListener('input', inspect);
slider.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || event.buttons) return;
  const next = 1 + Math.floor(event.offsetX * orders.length / slider.clientWidth);
  if (next !== slider.valueAsNumber) {
    slider.value = next;
    inspect();
  }
});
inspect();
