import { isDeepStrictEqual } from 'node:util';
import { hash, requireThat } from '../../tools/lib/common.js';

// Protected examples intentionally live outside model-visible context and candidate workspaces.
// A third tuple holds an additional regression for medium or boundary behavior.
const vectors = {
  25: [
    ['  left   right ', 2],
    ['', 0],
    ['one\ntwo\tthree', 3],
  ],
  26: [
    ['1.25', 125],
    ['0', 0],
    ['oops', 'invalid'],
  ],
  27: [
    ['#ffffff', 'white'],
    ['#abc', 'invalid'],
    ['#151515', '#151515'],
    ['#FFFFFF', 'white'],
  ],
  28: [
    ['a\nб\nc', 'c\nб\na'],
    ['', ''],
  ],
  29: [
    [1900, false],
    [2000, true],
    [2024, true],
    [2002.5, 'invalid'],
  ],
  30: [
    [[3, 4], '12 m²'],
    [[-1, 3], 'invalid'],
    [[0, 2], '0 m²'],
  ],
  31: [
    ['  First  Day ', 'first-day'],
    ['', ''],
  ],
  32: [
    ['АаБ ', 2],
    ['', 0],
    ['Ї ї є', 2],
  ],
  33: [
    [['{"items":[null]}', 'items'], ['items.0=null']],
    [['{', ''], 'invalid'],
    [['{"a":{"b":"<script>"}}', ''], ['a.b=<script>']],
  ],
  34: [
    [
      [
        [
          ['a', 125],
          ['b', 210],
        ],
        [
          ['a', 100],
          ['c', 0],
        ],
      ],
      ['a:25', 'b:missing', 'c:missing'],
    ],
    [
      [
        [
          ['a', 100],
          ['a', 150],
        ],
        [],
      ],
      'duplicate',
    ],
    [[[], []], []],
  ],
  35: [
    [
      ['left', 'left', 'undo', 'undo'],
      ['a', 'b', 'c'],
    ],
    [['left'], ['b', 'c', 'a']],
    [['undo'], ['a', 'b', 'c']],
  ],
  36: [
    [
      [
        [1, 3],
        [3, 4],
      ],
      false,
    ],
    [
      [
        [0, 9],
        [1, 2],
      ],
      true,
    ],
    [[[1, 2]], false],
  ],
  37: [
    [
      [
        ['ops', '2026-02', 20],
        ['qa', '2026-01', 115],
        ['ops', '2026-02', 80],
      ],
      { 'ops/2026-02': 100, 'qa/2026-01': 115 },
    ],
    [[['ops', '2026-13', 1]], 'invalid'],
    [[], {}],
  ],
  38: [
    [
      [
        { a: '{x}', b: 'B' },
        { a: '{y}', c: 'C' },
      ],
      ['a:args', 'b:missing', 'c:missing'],
    ],
    [[{ a: 'word' }, { a: '' }], ['a:empty']],
    [[{ a: 'yes' }, { a: 'так' }], []],
  ],
  39: [
    [
      [
        ['a/log', 'b/log'],
        ['b/log', 'c/log'],
      ],
      ['-a/log', '+c/log'],
    ],
    [[[], []], []],
  ],
  40: [
    [['pause', 'pause', 'cancel', 'play'], { active: 'b', paused: false }],
    [['pause'], { active: 'a', paused: true }],
    [['cancel', 'cancel'], { active: null, paused: false }],
  ],
  41: [
    [['mount', 'mount', 'click', 'dispose', 'click'], 1],
    [['mount', 'click'], 1],
  ],
  42: [
    [
      [
        [2, 'current'],
        [1, 'old'],
      ],
      'current',
    ],
    [[[1, 'first']], 'first'],
  ],
  43: [
    [{ ok: false }, 'denied'],
    [{ ok: true }, 'stored'],
  ],
  44: [
    ['help', { opened: 1, submitted: 0 }],
    ['send', { opened: 0, submitted: 1 }],
  ],
  45: [
    [{ enabled: false }, false],
    [{}, true],
  ],
  46: [
    [{ kind: 'type' }, 'annotation'],
    [{ kind: 'value' }, 'call'],
  ],
  47: [
    [{ expected: 'a', reply: 'b' }, 'unresolved'],
    [{ expected: 'a', reply: 'a' }, 'confirmed'],
  ],
  48: [
    [['start', 'stage', 'cancel', 'start', 'stage', 'commit'], 1],
    [['start', 'stage', 'commit'], 1],
  ],
};

function inspect([text, filter]) {
  const rows = [];
  function visit(value, path) {
    if (value !== null && typeof value === 'object') {
      for (const [key, v] of Object.entries(value)) visit(v, [...path, key]);
    } else if (path.join('.').includes(filter)) rows.push(path.join('.') + '=' + value);
  }
  try {
    visit(JSON.parse(text), []);
  } catch {
    return 'invalid';
  }
  return rows;
}

function reconcile([left, right]) {
  const a = new Map(left),
    b = new Map(right);
  if (a.size !== left.length || b.size !== right.length) return 'duplicate';
  return [...new Set([...a.keys(), ...b.keys()])]
    .sort()
    .map((k) => k + ':' + (a.has(k) && b.has(k) ? a.get(k) - b.get(k) : 'missing'));
}

function catalog([a, b]) {
  const issues = [];
  const params = (x) => (x.match(/\{\w+\}/gu) ?? []).sort().join();
  for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    if (!Object.hasOwn(a, key) || !Object.hasOwn(b, key)) issues.push(key + ':missing');
    else if (!a[key] || !b[key]) issues.push(key + ':empty');
    else if (params(a[key]) !== params(b[key])) issues.push(key + ':args');
  }
  return issues;
}

// The trusted target implementations are callable by the fixture runner alone.
// They model a local plugin's controller layer. They never install a plugin.
const after = {
  25: (s) => (s.trim() ? s.trim().split(/\s+/).length : 0),
  26: (s) => (Number.isFinite(Number(s)) ? Number(s) * 100 : 'invalid'),
  27: (s) =>
    /^#[0-9a-f]{6}$/i.test(s) ? (s.toLowerCase() === '#ffffff' ? 'white' : s) : 'invalid',
  28: (s) => s.split('\n').reverse().join('\n'),
  29: (n) => (Number.isInteger(n) ? n % 4 === 0 && (n % 100 !== 0 || n % 400 === 0) : 'invalid'),
  30: ([w, h]) => (Math.min(w, h) < 0 ? 'invalid' : w * h + ' m²'),
  31: (s) => s.trim().toLowerCase().replace(/\s+/g, '-'),
  32: (s) => new Set(s.toLowerCase().match(/\p{L}/gu)).size,
  33: inspect,
  34: reconcile,
  35: (commands) => {
    const history = [['a', 'b', 'c']];
    for (const command of commands) {
      const [head, ...tail] = history.at(-1);
      if (command === 'left') history.push([...tail, head]);
      if (command === 'undo' && history.length > 1) history.pop();
    }
    return history.at(-1);
  },
  36: (rows) => rows.some(([a, b], i) => rows.slice(i + 1).some(([x, y]) => x < b && a < y)),
  37: (rows) => {
    const out = {};
    for (const [department, month, cents] of rows) {
      if (!/^\d{4}-(0[1-9]|1[012])$/.test(month)) return 'invalid';
      const key = department + '/' + month;
      out[key] = (out[key] ?? 0) + cents;
    }
    return out;
  },
  38: catalog,
  39: ([a, b]) => [
    ...a.filter((x) => !b.includes(x)).map((x) => '-' + x),
    ...b.filter((x) => !a.includes(x)).map((x) => '+' + x),
  ],
  40: (commands) => {
    const queue = ['a', 'b'];
    let paused = false;
    for (const cmd of commands) {
      if (cmd === 'cancel') queue.shift();
      if (cmd === 'play' || cmd === 'pause') paused = cmd === 'pause';
    }
    return { active: queue[0] ?? null, paused };
  },
  41: (events) => {
    let listening = false,
      count = 0;
    for (const event of events) {
      if (event === 'mount') listening = true;
      if (event === 'dispose') listening = false;
      if (listening && event === 'click') count++;
    }
    return count;
  },
  42: (replies) => replies.reduce((a, b) => (a[0] > b[0] ? a : b))[1],
  43: (r) => (r?.ok === true ? 'stored' : 'denied'),
  44: (button) => ({ opened: Number(button === 'help'), submitted: Number(button === 'send') }),
  45: (settings) => settings.enabled ?? true,
  46: (binding) => (binding.kind === 'type' ? 'annotation' : 'call'),
  47: ({ expected, reply }) => (expected === reply ? 'confirmed' : 'unresolved'),
  48: (commands) => {
    let staged = 0,
      published = 0;
    for (const op of commands) {
      if (op === 'stage') staged++;
      if (op === 'cancel') staged = 0;
      if (op === 'commit') {
        published += staged;
        staged = 0;
      }
    }
    return published;
  },
};

const before = {
  41: (events) => {
    let listeners = 0,
      count = 0;
    for (const event of events) {
      if (event === 'mount') listeners++;
      if (event === 'dispose') listeners = 0;
      if (event === 'click') count += listeners;
    }
    return count;
  },
  42: (replies) => replies.at(-1)[1],
  43: (r) => (r ? 'stored' : 'denied'),
  44: (button) => ({ opened: Number(button === 'help'), submitted: 1 }),
  45: (settings) => settings.enabled || true,
  46: (binding) => (binding.kind ? 'call' : 'unresolved'),
  47: ({ reply }) => (reply ? 'confirmed' : 'unresolved'),
  48: (commands) => commands.filter((c) => c === 'stage').length,
};

const sdk = {
  package: '@fixture/controller',
  version: '1.0.0',
  schema: 'sdk-fixture/v3',
  authoring:
    'Synthetic local Controller(input: JSON): JSON. One synchronous call per submit. No network, file or shell grants.',
};

// Public interface information is separate from private acceptance vectors.
const interfaces = {
  25: 'Whitespace-separated text → word count. Provide Reset and keyboard operation.',
  26: 'Рядок у метрах → число в сантиметрах або invalid. Додайте очищення форми.',
  27: 'Six-digit hex string with # → normalized name white for white, original hex otherwise, or invalid. Label the preview.',
  28: 'Текст із розділювачем LF → текст зі зворотним порядком рядків.',
  29: 'Numeric Gregorian year → boolean or invalid for fractional input.',
  30: 'Пара невід’ємних довжин у метрах → рядок площі з одиницями m² або invalid.',
  31: 'Trim, lowercase and join whitespace-separated words with hyphens. Preserve the empty state.',
  32: 'Рядок → кількість різних літер без пробілів та розрізнення регістру.',
  33: '[raw JSON, filter] → matching dot.path=value leaves or invalid. Include nulls. Clearing restores focus. Never execute markup.',
  34: 'Два списки пар [номер, копійки] → відсортовані номер:різниця зліва мінус справа, номер:missing або duplicate.',
  35: 'Starting order a,b,c. Return IDs after a list of left rotations and undo commands. Allow keyboard control only, no external actions.',
  36: 'Піввідкриті інтервали [початок, кінець] → ознака перетину. Переобчисліть після редагування.',
  37: 'Rows [department, YYYY-MM, integer cents] → totals keyed by department/month or invalid. Support keyboard filtering.',
  38: 'Дві локалі → відсортовані ключ:проблема для missing, empty та args. Порівняйте параметри {name}. Заміна входу очищає старий результат.',
  39: 'Pair of path lists → removed full paths prefixed - then added full paths prefixed +. Tree branches expand independently.',
  40: 'Початкова черга a,b. Команди pause, play, cancel → {active,paused}. Для порожньої черги active дорівнює null.',
  41: 'Lifecycle events → number of click actions. Remount replaces the listener. Disposal detaches it.',
  42: 'Пари [номер запиту, текст] у порядку надходження → текст найновішого запиту.',
  43: 'A store reply → stored only on explicit success, denied otherwise. No writes on denial.',
  44: 'Кнопка help або send → {opened,submitted}. Допомога не має надсилати форму.',
  45: 'Settings object → boolean enabled. Default true only for missing state.',
  46: 'Опис прив’язки → annotation для типу, call для виконуваного значення.',
  47: '{expected,reply} → confirmed only on matching IDs, unresolved otherwise.',
  48: 'Список команд start, stage, cancel, commit → кількість опублікованих записів. Скасування очищає незавершений пакет.',
};

function program(task, stage) {
  requireThat(
    Object.hasOwn(vectors, task) && ['before', 'after'].includes(stage),
    'Unknown fixture program',
  );
  return stage === 'after' ? after[task] : (before[task] ?? (() => null));
}

// Reserve the actual controller sources as well as their hashes. Never render the reference.
export function protectedControllers() {
  return [...Object.values(before), ...Object.values(after)].map((fn) => fn.toString());
}

export function replayPlugin(task, stage) {
  const run = program(task, stage);
  const outputs = vectors[task].map(([input]) => run(structuredClone(input)));
  return {
    sdkDigest: hash(sdk),
    sourceDigest: hash(run.toString()),
    vectorDigest: hash(vectors[task]),
    outputDigest: hash(outputs),
    passed: outputs.map((value, i) => isDeepStrictEqual(value, vectors[task][i][1])),
    execution: 'synthetic-controller-only',
  };
}

export function pluginTask(c, task) {
  const repair = Boolean(before[task]);
  const baseline = replayPlugin(task, 'before'),
    reference = replayPlugin(task, 'after');
  requireThat(
    reference.passed.every(Boolean) && baseline.passed.includes(false),
    'Non-discriminating fixture',
  );
  const tests = vectors[task].map((_, i) =>
    i === 0 ? 'defect' : i === 1 ? 'control' : 'boundary-' + i,
  );
  const baselineFailed = repair ? tests.filter((_, i) => !baseline.passed[i]).sort() : [];
  const controller = repair ? program(task, 'before').toString() : '';
  const context =
    sdk.authoring +
    '\n' +
    interfaces[task] +
    (repair ? '\nCurrent controller.js\nexport default ' + controller : '');
  return {
    context,
    sdkReceipt: structuredClone(sdk),
    sdkDigest: hash(sdk),
    workspaceDigest: hash({ controller, task, grants: [], sdk }),
    oracle: {
      type: 'plugin',
      tests,
      baselineFailed,
      baseline,
      reference,
      vectors: structuredClone(vectors[task]),
      requirements: c.checks[0].expected,
    },
  };
}
