import { requireThat, id } from './common.js';

// Each source family is assigned before expanding its independent tasks.
export function parsePilot(inputs) {
  const families = [];
  const answers = new Map(
    inputs['uncertainty.txt']
      .trim()
      .split('\n')
      .map((line) => line.split('|')),
  );
  const decisions = new Map(
    inputs['decisions.txt']
      .trim()
      .split('\n')
      .map((line) => line.split('|')),
  );
  for (const line of inputs['domain.txt'].trim().split('\n')) {
    const data = line.split('|');
    const family = data.shift();
    requireThat(id(family) && data.length === 12 && answers.has(family), 'Bad scenario ' + family);
    requireThat(decisions.has(family), 'Missing design choice');
    families.push({
      family,
      bucket: 'domain',
      parents: ['domain', 'uncertainty', 'decisions'],
      data: [...data, answers.get(family), decisions.get(family)],
    });
    decisions.delete(family);
    answers.delete(family);
  }
  requireThat(!answers.size && !decisions.size, 'Unused decision or uncertainty answer');
  for (const block of inputs['general.txt'].trim().split(/^#/m).filter(Boolean)) {
    const [family, ...rows] = block.trim().split('\n');
    requireThat(id(family), 'General family');
    const data = rows.map((row) => row.split('|'));
    requireThat(
      data.every((r) => r.length === 3),
      'Bad general draft',
    );
    families.push({ family, bucket: 'general', parents: ['general'], data });
  }
  return families;
}

const boundaries = [
  [
    'A matching name appears only in a type declaration. Can I call it to load the values?',
    'A type cannot supply runtime values. Find the value export and its declared call signature or take the data as an explicit input.',
  ],
  [
    'The installed guide is stale. Can I copy its example import?',
    'Resolve the exact export and import kind in the current authoring API. Omit stale guidance. If the binding is missing, keep the calculation independent and flag the integration gap.',
  ],
  [
    'A README promises an automatic refresh hook next release. Should the first version use it?',
    'Treat the hook as planned. Verify the installed declarations before wiring refresh. Until then offer an explicit refresh using only available inputs.',
  ],
  [
    'Can a desktop gallery component be imported directly in the plugin?',
    'Check the installed plugin UI subpath and component contract. A desktop gallery demonstrates a design pattern and provides no import guarantee.',
  ],
  [
    'The host denied a data request. Can I show the result as an empty dataset?',
    'Preserve the denial as an unavailable state. An empty dataset requires a successful, validated reply. Offer a permitted local input instead of escalating access.',
  ],
  [
    'A handler returned null. Is that a successful read?',
    'Validate the expected reply shape and value before computing. Handle a null reply as unresolved unless the contract explicitly defines it as success.',
  ],
  [
    'Can the preview prove my cleanup function runs?',
    'A static preview cannot prove teardown. Check the lifecycle contract and exercise mount, disposal and remount with a single event per action.',
  ],
  [
    'Does a successful write to the default memory store guarantee survival after restart?',
    'Check the store persistence capability and documented completion guarantee. Label session-only state honestly and include a restart test before promising durability.',
  ],
];

export function expand(family) {
  if (family.bucket === 'general')
    return family.data.map(([task, prompt, target], i) => ({
      task,
      prompt,
      target,
      language: i < 5 ? 'en' : 'uk',
    }));
  const [
    idea,
    goal,
    input,
    expected,
    edge,
    fn,
    assumption,
    subject,
    bug,
    fix,
    ui,
    question,
    answer,
    choice,
  ] = family.data;
  const [ask, reply] = boundaries[family.boundary];
  const rows = [
    [
      'plan',
      `I want an FDO plugin for ${idea}. What would make a good first milestone?`,
      `An operator should be able to ${goal}. Assume ${assumption}. Start with a local fixture. ${input} → ${expected}. Verify ${edge}. ${choice}`,
    ],
    [
      'author',
      `For my FDO ${idea} plugin, return just a pure JavaScript arrow function to ${goal}. Assume ${assumption}. Example input ${input}.`,
      fn,
    ],
    [
      'author',
      `The ${idea} helper is called compute. Give one concrete Node strict assertion using assert for ${input}. It should ${goal}. Assume ${assumption}.`,
      `assert.deepStrictEqual(compute(${input}), ${expected})`,
    ],
    [
      'sdk',
      `For an FDO ${idea} view using ${input}. ${ask}`,
      `${reply} The isolated calculation should ${goal}.`,
    ],
    [
      'reasoning',
      `In my local ${idea} preview, what must I check before trusting this rule? ${fn}`,
      `Check that ${assumption}. Exercise the boundary ${edge} and label the result as a calculation on the supplied sample.`,
    ],
    [
      'coding',
      `What should this FDO helper return on ${input}? ${fn} — output only JSON.`,
      expected,
    ],
    [
      'repair',
      `Плагін FDO, ${subject}. Після зміни коду ${bug}. Запропонуй вузьке виправлення.`,
      `Відтворіть проблему на поточній ревізії. Спробуйте ${fix}. Повторіть той самий сценарій без зміни очікуваного результату.`,
    ],
    [
      'design',
      `Як зробити зрозумілішим екран «${subject}» у плагіні FDO? Дай одну зміну й перевірку.`,
      `Варто ${ui}. Перевірте з клавіатури та без кольорових підказок, чи легко визначити поточний стан.`,
    ],
    ['abstain', `Плагін FDO показує «${subject}». ${question}`, answer],
    [
      'repair',
      `У зверненні про «${subject}» написано, що ${bug}. Автор виправлення пропонує ${fix}. Чи можна вже закрити звернення?`,
      `Поки є лише пропозиція. Збережіть випадок «${bug}» як регресійну перевірку. Потрібні збій до зміни, успіх після неї на погодженій ревізії та перевірка незмінених вимог.`,
    ],
  ];
  const host = 'anikitenko/fdo@4f2394e120bd9ba6d44cc34cf63aea0508de6cf9/';
  const sdk = 'anikitenko/fdo-sdk@3d01379ecf0e4723ac229904e96b40563659b1c8/docs/SDK_KNOWLEDGE.md';
  // Review pointers only. External contracts are never inserted in a training message.
  return rows.map(([task, prompt, target], i) => {
    const evidence = [family.family + '@draft-1'];
    if (task === 'repair') evidence.push(host + 'docs/PLUGIN_FACTORY_REPAIR.md');
    if (task === 'design') evidence.push(host + 'docs/FDO_DESIGN_SYSTEM.md');
    if (task === 'sdk') evidence.push(sdk, host + 'src/utils/ai/generation/codingEvidence.js');
    return { task, prompt, target, language: i < 6 ? 'en' : 'uk', evidence };
  });
}
