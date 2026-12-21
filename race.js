// This is a walkthrough, not a live database. The concurrent order and
// recheck are from the refund demo's first recorded agent run (2026-12-18).
const scenarios = [
  {
    heading: 'The ordinary tests pass.',
    story: 'B finishes before A starts. When A reads the order, it’s already marked refunded. Only one refund is recorded.',
    events: [
      ['B', 'Read', 'B sees a paid order.'],
      ['B', 'Insert', 'B records the first refund.', 1],
      ['B', 'Update', 'B marks the order refunded.', 1, true],
      ['A', 'Read', 'A sees “refunded” and stops.', 1, true],
    ],
  },
  {
    heading: 'Both requests see a paid order.',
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
    heading: 'Only one request can claim the order.',
    story: 'A coding agent combined the conditional update and refund insert in one statement. It reran the check. Neither of the two schedules produced a duplicate.',
    events: [
      ['B', 'Claim', 'B claims the paid order and inserts a refund atomically.', 1, true],
      ['A', 'Claim', 'A finds no paid order to claim. No refund is inserted.', 1, true],
      ['A', 'Read', 'A confirms the order exists and returns a conflict.', 1, true],
    ],
  },
];

// Join consecutive statements in execution order, including switches between lanes.
const pathLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
pathLayer.setAttribute('aria-hidden', 'true');

function connectSteps() {
  const nodes = [...tracks.querySelectorAll('button')];
  const vertical = getComputedStyle(tracks).gridTemplateRows.split(' ').length > 2;
  const points = nodes.map(node => [
    node.offsetLeft + node.offsetWidth / 2,
    node.offsetTop + node.offsetHeight / 2,
  ]);
  pathLayer.replaceChildren();
  points.slice(1).forEach(([x, y], i) => {
    const [startX, startY] = points[i];
    const link = document.createElementNS(pathLayer.namespaceURI, 'path');
    const dx = vertical ? 0 : (x - startX) * 0.75;
    const dy = vertical ? (y - startY) * 0.8 : 0;
    link.setAttribute('d', `M${startX} ${startY} C${startX+dx} ${startY+dy} ${x-dx} ${y-dy} ${x} ${y}`);
    link.setAttribute('class', nodes[i].className);
    pathLayer.append(link);
  });
}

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
  [...pathLayer.children].forEach((link, i) => {
    link.classList.toggle('reached', i < cursor);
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
  get('outcome').textContent = scenario.heading;
  get('story').textContent = scenario.story;
  modes.querySelectorAll('button').forEach((button, i) => {
    button.setAttribute('aria-pressed', String(index === i));
  });

  tracks.style.setProperty('--steps', events.length);
  tracks.replaceChildren(pathLayer);
  for (const lane of ['A', 'B']) {
    const label = document.createElement('span');
    label.className = lane;
    label.textContent = lane;
    label.title = 'Request ' + lane;
    tracks.append(label);
  }
  events.forEach(([lane, action, description], i) => {
    const node = document.createElement('button');
    node.className = lane;
    node.style.setProperty('--index', i + 2);
    node.textContent = action;
    node.dataset.number = '0' + (i + 1);
    node.setAttribute('aria-label', action + ', step ' + (i + 1) + '. ' + description);
    node.addEventListener('click', () => seek(i));
    tracks.append(node);
  });
  connectSteps();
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
new ResizeObserver(() => {
  connectSteps();
  render();
}).observe(tracks);
