import { assessCode } from '../../evaluations/fixtures/coding.js';
import { programsIn, protectedProgram } from './program.js';
import { hash } from './common.js';
import { normalize, topics } from './split.js';

// No parser here executes supplied text. Keep fields separate even when an answer
// reappears inside another prompt, evidence quotation or fenced code block.
const words = (text) => normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const codeLike = /=>|\b(?:function|def|return|select|const|let|import|export|class)\b|[()[\]{}%=]/i;
function syntax(text, rename = false) {
  let s = normalize(text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''))
    .replace(/\bfunction\s*[\w$]*\s*\(([^)]*)\)\s*{\s*return\s+([^}]+)}/g, '($1)=>$2')
    .replace(/=>\s*{\s*return\s+([^}]+)}/g, '=>$1')
    .replace(/\s*\.\s*/g, '.')
    .replace(/===/g, '==');
  const names = new Map();
  if (rename)
    s = s.replace(/[a-z_$][a-z0-9_$]*/g, (token, i) => {
      if (
        s[i - 1] === '.' ||
        /^(true|false|null|function|const|return|import|def|let|export|select)$/.test(token)
      )
        return token;
      if (!names.has(token)) names.set(token, 'v' + names.size);
      return names.get(token);
    });
  return s.replace(/[\s;`'"()]/g, '');
}

// Keep existing comparisons for non-controller contracts and lineage.
// Start renaming at the function boundary. Identifiers from surrounding
// prose must not perturb the local parameter numbering.
function codeSpans(raw) {
  const spans = [];
  const start = /\bfunction\b|(?:\(\s*)?\b[$\w]{1,128}\s*\)?\s*=>/g;
  for (const m of raw.matchAll(start)) {
    if (spans.length === 64) return null;
    spans.push(syntax(raw.slice(m.index, m.index + 4096), true));
  }
  return spans;
}

// Try the trusted, finite grammar on bounded expression spans, including
// prose, markdown and assignments. No input is executed or sent to a parser service.
const starts = {
  65: /!\s*\(|\b(?:Number\s*\.|n\s*\)?\s*%|0\s*==)/g,
  66: /\bxs\s*\[/g,
  67: /\b(?:coalesce\s*\(|ifnull\s*\(|case\s+when\b)/gi,
  68: /\b(?:Object|Reflect)\s*\.\s*(?:keys|entries|values|getOwnPropertyNames|ownKeys)\b/g,
};
function bounded(raw, task) {
  let count = 0;
  for (const m of raw.matchAll(starts[task])) {
    if (++count > 64) return 'ambiguous-code';
    const span = raw
      .slice(m.index, m.index + 160)
      .replace(/((?:Object|Reflect)\s*\.\s*\w+\s*\(\s*)[a-zA-Z_$][\w$]*(\s*\))/, '$1obj$2');
    for (const end of span.matchAll(/[\w)\]](?=$|\W)/g)) {
      if (assessCode({ task }, span.slice(0, end.index + 1)) === 'ok') return 'equivalent-code';
    }
  }
  if (count) return 'ambiguous-code';
}

function piece(field, text) {
  const tokens = words(text);
  const grams = new Set(tokens.slice(4).map((_, i) => tokens.slice(i, i + 5).join(' ')));
  const code = codeLike.test(text);
  return {
    field,
    raw: text,
    program: field === 'evaluation-code' ? protectedProgram(text) : null,
    tokensCount: tokens.length,
    plain: normalize(text),
    tokens: ' ' + tokens.join(' ') + ' ',
    grams,
    syntax: syntax(text),
    renamed: code ? syntax(text, true) : '',
    topics: topics(text),
  };
}

export function segments(row) {
  const parts = [piece('prompt', row.prompt), piece('target', row.target)];
  if (row.code) parts.push(piece('code', row.code));
  for (const text of row.evidence ?? []) parts.push(piece('evidence', text));
  for (const part of parts) {
    part.owner = row.digest;
    part.spans = codeSpans(part.raw);
  }
  return parts;
}

export function reserve(entries) {
  return entries
    .filter(([, value]) => typeof value === 'string' && value.trim())
    .map(([field, value]) => piece(field, value));
}

function match(a, b) {
  // A literal protected span is conclusive even past the parser's budget.
  if (b.program && a.raw.includes(b.raw)) return 'embedded';
  const similarSyntax =
    b.renamed &&
    b.renamed.length >= 6 &&
    (a.renamed === b.renamed || a.spans?.some((span) => span.startsWith(b.renamed)));
  if (b.program) {
    a.programs ??= programsIn(a.raw);
    if (a.programs.exact.has(b.program.exact)) return 'equivalent-code';
    if (similarSyntax || a.programs.shapes.has(b.program.shape)) return 'ambiguous-code';
    return;
  }
  if (b.field === 'bounded-code') return bounded(a.raw, Number(b.raw));
  // The historical bank also contains detached oracle atoms ("plugin",
  // "local", vector values). A word is not the contract that contains it.
  const atom = b.field === 'evaluation-material' && b.tokensCount <= 1 && !b.renamed;
  if (a.plain === b.plain) return atom && /^\p{L}+$/u.test(b.plain) ? 'short' : 'exact';
  if (b.field === 'runtime-contract' && a.syntax.includes(b.syntax)) return 'embedded';
  if (similarSyntax) return 'equivalent-code';
  if (b.renamed && b.syntax.length >= 8 && a.syntax.includes(b.syntax)) return 'embedded';
  if (atom && /^\p{L}+$/u.test(b.plain)) return;
  if (b.tokensCount >= 4 && a.tokens.includes(b.tokens)) return 'embedded';
  if (b.plain.length >= 5 && a.plain.includes(b.plain) && !atom)
    return b.tokensCount >= 3 || b.renamed || b.plain.includes('/') ? 'embedded' : 'short';
  if (
    b.tokensCount > 0 &&
    b.tokensCount < 4 &&
    a.tokens.includes(b.tokens) &&
    (b.tokensCount >= 2 || /^-?\d+$/.test(b.plain))
  )
    return 'short';
  if (a.grams.size && b.grams.size) {
    let count = 0;
    for (const g of a.grams) if (b.grams.has(g)) count++;
    if (count / (a.grams.size + b.grams.size - count) >= 0.8) return 'near';
  }
  if (a.topics.length >= 2 && a.topics.filter((t) => b.topics.includes(t)).length >= 2)
    return 'semantic';
}

// Only uncertain similarities are reviewable. Exact protected material, equivalent
// programs and embedded references are permanently ineligible in this revision.
export function findings(record, bank) {
  const result = new Map();
  for (const a of segments(record)) {
    let controllerFinding = false;
    for (const b of bank) {
      const reason = match(a, b);
      if (!reason) continue;
      if (b.program) controllerFinding = true;
      const key = hash([record.digest, a.field, b.field, b.owner ?? null, b.plain, reason]);
      result.set(key, {
        key,
        field: a.field,
        other: b.field,
        reason,
        hard: !['near', 'semantic', 'short', 'ambiguous-code'].includes(reason),
      });
    }
    // One adjudication for unresolved function syntax, including an apparent
    // shorter expression that could be a fragment of a longer controller.
    // Bind it to the whole controller bank, not to an arbitrary guessed match.
    if (!controllerFinding && a.programs?.candidate) {
      const references = bank.filter((b) => b.program).map((b) => b.program.exact);
      const reason = 'ambiguous-code';
      const key = hash([record.digest, a.field, hash(a.raw), references, reason]);
      result.set(key, { key, field: a.field, other: 'evaluation-code', reason, hard: false });
    }
  }
  return [...result.values()];
}
