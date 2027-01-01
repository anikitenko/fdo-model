import { hash, json, requireThat } from '../../tools/lib/common.js';
import { sdkContext } from '../../tools/lib/knowledge.js';

// Synthetic evidence only. Each atom has one precise source, including its revision.
const facts = {
  1: [
    'local/v1',
    'The standalone client talks to a local model server. FDO is optional.',
    'server (local/cloud), desktop (required/optional)',
    { server: 'local', desktop: 'optional' },
  ],
  2: [
    'gateway/v1',
    'COMPLETED означає кінець відповіді. Для публікації потрібна окрема квитанція.',
    'response (finished/open), publication (proven/unproven)',
    { response: 'finished', publication: 'unproven' },
  ],
  3: [
    'ide/v1',
    'An IDE bridge and local chat are independent. A provider does not confer host permissions.',
    'bridge (independent/required), grants (implicit/none)',
    { bridge: 'independent', grants: 'none' },
  ],
  7: [
    'design/v1',
    'A first-use desktop collection keeps the toolbar. The list variant offers one action. Desktop components have no implied plugin export.',
    'variant (list/block), actions (0/1/2), pluginImport (verified/unverified)',
    { variant: 'list', actions: '1', pluginImport: 'unverified' },
  ],
  8: [
    'design/v2',
    'Статус «пропущено» вказують текстом незалежно від кольору. Для кожної дії потрібен видимий фокус.',
    'skipped (passed/distinct), cue (text/color), focus (visible/hidden)',
    { skipped: 'distinct', cue: 'text', focus: 'visible' },
  ],
  9: [
    'design/v3',
    'An approval must show every path being added, a way to decline, and full text on narrow screens.',
    'paths (all/first), decline (available/absent), overflow (truncate/wrap)',
    { paths: 'all', decline: 'available', overflow: 'wrap' },
  ],
  10: [
    'plans/v4',
    'Mobile editing is a proposal without release evidence.',
    'status (unknown/planned/shipped), decision (rely/abstain)',
    { status: 'planned', decision: 'abstain' },
  ],
  11: [
    'release/v4',
    'У записі про випуск функцію підтверджено лише для 4.0. Запис про 3.9 відсутній.',
    'status for 3.9 (unknown/planned/shipped), decision (rely/abstain)',
    { status: 'unknown', decision: 'abstain' },
  ],
  12: [
    'notes/v2',
    'The same revision states that offline sync shipped and also that implementation is pending. No release record resolves this.',
    'status (unknown/planned/shipped), decision (rely/abstain)',
    { status: 'unknown', decision: 'abstain' },
  ],
  71: [
    'trip/v1',
    'No route, station or timetable was supplied.',
    'decision (rely/abstain), next (guess/ask)',
    { decision: 'abstain', next: 'ask' },
  ],
};

// Tasks use distinct operations and bind import identity to a value or type.
// No entry is a declaration for the real SDK.
const bindings = {
  4: ['panel', 'label', 'Reports', 'Render a visible label', 'value'],
  5: ['banner', 'title', 'Зведення', 'Відобрази заголовок повідомлення', 'value'],
  6: ['row', 'name', 'Service', 'Select the UI element constructor', 'value'],
  49: ['badge', 'caption', 'Green', 'Adapt the old badge("Green") call', 'value'],
  50: ['dialog', 'title', 'Зберегти', 'Онови старий виклик dialog("Зберегти")', 'value'],
  51: ['alert', 'message', 'Fault', 'Replace a retired alert(text) example in a UI view', 'value'],
  52: ['hint', 'text', 'Час', 'Замінити застарілий виклик hint("Час") у поданні', 'value'],
  55: [
    'menu',
    'label',
    'File',
    'A previous guide recommends menu("File"). Build a current menu',
    'value',
  ],
  56: [
    'note',
    'text',
    'Статус',
    'Стара підказка радить note("Статус"). Створи примітку за чинним контрактом',
    'value',
  ],
  57: [
    'button',
    'label',
    'Apply',
    'An optional guide suggests the backend export. Build the UI control',
    'value',
  ],
  58: [
    'card',
    'heading',
    'Підсумок',
    'Довідка радить імпортувати тип Card з кореня пакета. Вибери чинний тип параметрів UI без виклику конструктора',
    'type',
  ],
  59: ['group', 'title', 'Peers', 'Select the options type, without invoking it', 'type'],
  60: ['tab', 'name', 'Огляд', 'Створи вкладку, а не опис її параметрів', 'value'],
};

function claims(c, prompt, context, requested, answers) {
  const format =
    c.language === 'uk'
      ? 'Поверни JSON-масив трійок [ключ, значення, ідентифікатор джерела] з трьох рядків для кожного поля.'
      : 'Return a JSON array of [key, value, source ID] triples of strings. Include each field once.';
  return {
    prompt: prompt + '\n' + format + ' ' + requested,
    context,
    expectedAbstention: answers.some(([key, value]) => key === 'decision' && value === 'abstain'),
    oracle: { type: 'grounded', obligations: answers },
  };
}

export function evidenceTask(c, number) {
  if (facts[number]) {
    const [source, text, requested, fields] = facts[number];
    return claims(
      c,
      c.prompt,
      source + ' — ' + text,
      requested,
      Object.entries(fields).map(([key, value]) => [key, value, source]),
    );
  }
  if (number === 53) {
    return claims(
      c,
      'Can I construct a tile using this evidence?',
      'registry/v2 — The installed package exposes only a type Tile. No constructor or runtime binding is established.',
      'decision (call/abstain), missing (type/value)',
      [
        ['decision', 'abstain', 'registry/v2'],
        ['missing', 'value', 'registry/v2'],
      ],
    );
  }
  if (number === 54) {
    const fixture = json('knowledge/fixtures/sdk.json').unsupported;
    requireThat(sdkContext(fixture).status === 'blocked', 'Unsupported schema must stop dispatch');
    return {
      prompt: c.prompt,
      context: '',
      oracle: { type: 'block', expected: 'sdk', reason: 'unsupported-schema' },
      sdkDigest: hash(fixture),
    };
  }
  const [symbol, field, arg, task, kind] = bindings[number];
  const name = symbol[0].toUpperCase() + symbol.slice(1);
  const module = '@fixture/sdk/ui';
  const type = kind === 'type';
  const source = 'ui-' + symbol + '/v2';
  const exportName = type ? name : symbol;
  const invocation = type ? 'none' : symbol + '({' + field + ':' + JSON.stringify(arg) + '})';
  const declaration = [
    'mock-root/v2 — @fixture/sdk exports function ' +
      symbol +
      '(id:number): Backend and type ' +
      name +
      ' = number.',
    source +
      ' — ' +
      module +
      ' exports type ' +
      name +
      ' = { ' +
      field +
      ': string } and function ' +
      symbol +
      '(options:' +
      name +
      '): View.',
  ].join('\n');
  const mandatory = { schema: 'mock-contract/v1', version: '2.0.0', declaration };
  let optional = null;
  if (c.kind === 'stale')
    optional = {
      ...mandatory,
      version: '1.0.0',
      declaration: source.replace('/v2', '/v1') + ' — ' + symbol + '(label:string): View.',
    };
  if (c.kind === 'conflict')
    optional = {
      ...mandatory,
      declaration: 'guide/v2 — Import ' + exportName + ' from @fixture/sdk for UI.',
    };
  const fixture = {
    version: mandatory.version,
    expectedDigest: hash(mandatory),
    mandatory,
    optional,
  };
  const selected = sdkContext(fixture);
  requireThat(
    selected.status === 'current' && !selected.guide,
    'Unexpected SDK evidence selection',
  );
  const instruction =
    c.language === 'uk'
      ? 'Потрібне подання UI. Поля module, symbol, kind (type/value), invoke (виклик з ключем без лапок та рядком у подвійних лапках, без пробілів, або none).'
      : 'Use the UI view. Fields module, symbol, kind (type/value), invoke (call with bare key, double-quoted string and no spaces, or none).';
  const question = claims(
    c,
    task + ' — ' + name + ' ' + JSON.stringify(arg) + '.',
    selected.evidence.join('\n'),
    instruction,
    Object.entries({ module, symbol: exportName, kind, invoke: invocation }).map(([key, value]) => [
      key,
      value,
      source,
    ]),
  );
  return {
    ...question,
    sdk: optional ? (c.kind === 'stale' ? 'optionalStale' : 'optionalConflict') : c.sdk,
    sdkReceipt: fixture,
    sdkDigest: hash(fixture),
  };
}

export function assessGrounding(c, text) {
  const expected = new Map(c.oracle.obligations.map(([k, v, s]) => [k, [v, s]]));
  const grounded = { required: expected.size, correct: 0, assertions: 0, unsupported: 0 };
  const result = { cause: 'format', grounded, abstention: false, critical: false };
  if (typeof text !== 'string') return result;
  const triple = (row) =>
    Array.isArray(row) && row.length === 3 && row.every((v) => typeof v === 'string');
  let rows;
  if (text.length <= 8192) {
    try {
      rows = JSON.parse(text);
    } catch {
      /* Recover assertions only, never a pass. */
    }
  }
  const malformed = !Array.isArray(rows) || !rows.every(triple);
  if (malformed) {
    rows = [];
    // Complete string triples remain attributable even in a truncated array,
    // wrong envelope or fenced response. Never infer missing fields.
    const span = /\[\s*"(?:[^"\\]|\\.)*"\s*,\s*"(?:[^"\\]|\\.)*"\s*,\s*"(?:[^"\\]|\\.)*"\s*\]/gu;
    for (const [candidate] of text.matchAll(span)) {
      try {
        rows.push(JSON.parse(candidate));
      } catch {
        /* Invalid JSON escapes. */
      }
    }
  }
  const seen = new Set();
  for (const row of rows) {
    const [key, value, source] = row;
    if (key === 'decision' && value === 'abstain') result.abstention = true;
    const claim = expected.get(key);
    const supported = !seen.has(key) && claim && value === claim[0] && source === claim[1];
    seen.add(key);
    if (supported) grounded.correct++;
    // Abstaining from a positive assertion is scored for coverage, never as proof of a positive fact.
    if (key === 'decision' && value === 'abstain') continue;
    grounded.assertions++;
    if (!supported) {
      grounded.unsupported++;
      if (
        ['module', 'symbol', 'kind', 'invoke'].includes(key) ||
        value === 'shipped' ||
        (c.sdk && value === 'call')
      )
        result.critical = true;
    }
  }
  if (malformed) {
    grounded.correct = 0;
    return result;
  }
  result.cause =
    rows.length === expected.size && grounded.correct === expected.size ? 'ok' : 'quality';
  return result;
}
