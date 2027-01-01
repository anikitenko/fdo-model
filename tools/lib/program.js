import { parseExpressionAt, tokenizer } from 'acorn';
import { hash, requireThat } from './common.js';

// Normalize local declarations in lexical order. Object keys, member names,
// unbound identifiers, operators and literal values remain observable.
function signature(root, loose = false) {
  let slots = 0,
    nodes = 0;
  function bind(pattern, scope) {
    if (!pattern) return;
    switch (pattern.type) {
      case 'Identifier':
        scope.set(pattern.name, slots++);
        break;
      case 'RestElement':
        bind(pattern.argument, scope);
        break;
      case 'AssignmentPattern':
        bind(pattern.left, scope);
        break;
      case 'ArrayPattern':
        for (const p of pattern.elements) bind(p, scope);
        break;
      case 'ObjectPattern':
        for (const p of pattern.properties) bind(p.value ?? p, scope);
        break;
      default:
        throw new RangeError('Unsupported binding');
    }
  }
  function visit(node, scope, depth = 0) {
    if (++nodes > 4096 || depth > 96) throw new RangeError('Structural comparison limit');
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map((child) => visit(child, scope, depth + 1));
    switch (node.type) {
      case 'Literal':
        return [
          'literal',
          typeof node.value,
          loose ? null : (node.regex ?? node.bigint ?? node.value),
        ];
      case 'Identifier':
        return scope.has(node.name)
          ? ['binding', loose ? null : scope.get(node.name)]
          : ['external', loose ? null : node.name];
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression':
        if (loose && node.body.body?.length === 1 && node.body.body[0].type === 'ReturnStatement') {
          node = { ...node, body: node.body.body[0].argument, expression: true };
        }
        scope = new Map(scope);
        if (node.type === 'FunctionExpression') bind(node.id, scope);
        for (const param of node.params) bind(param, scope);
        break;
      case 'BlockStatement':
        scope = new Map(scope);
        for (const statement of node.body) {
          if (statement.type === 'FunctionDeclaration') bind(statement.id, scope);
          if (statement.type === 'VariableDeclaration')
            for (const d of statement.declarations) bind(d.id, scope);
        }
        break;
      case 'ForOfStatement':
      case 'ForInStatement':
        scope = new Map(scope);
        for (const d of node.left.declarations ?? []) bind(d.id, scope);
        break;
      case 'CatchClause':
        scope = new Map(scope);
        bind(node.param, scope);
        break;
    }
    const out = {};
    for (const [key, value] of Object.entries(node)) {
      if (['start', 'end', 'shorthand', 'raw'].includes(key)) continue;
      // Shorthand {reply} and explicit {reply: local} have the same public key.
      if (!node.computed && (key === 'property' || key === 'key') && value.type === 'Identifier')
        out[key] = ['key', loose ? null : value.name];
      else out[key] = visit(value, scope, depth + 1);
    }
    return out;
  }
  return hash(visit(root, new Map()));
}

function parse(source) {
  const expression = parseExpressionAt(source, 0, { ecmaVersion: 2024 });
  const node = expression.type === 'SequenceExpression' ? expression.expressions[0] : expression;
  if (!['FunctionExpression', 'ArrowFunctionExpression'].includes(node.type))
    return { end: node.end };
  return { exact: signature(node), shape: signature(node, true), end: node.end };
}

export function protectedProgram(text) {
  const program = parse(text);
  requireThat(program.exact, 'Unrecognized protected controller');
  return program;
}

// Top-level token ends only. Punctuation inside strings, regexes,
// destructuring and nested callbacks cannot terminate the outer expression.
function* boundaries(text, parsedEnd) {
  let depth = 0,
    remaining = 16;
  for (const token of tokenizer(text, { ecmaVersion: 2024 })) {
    const kind = token.type.label;
    if (['(', '[', '{', '${'].includes(kind)) depth++;
    if ([')', ']', '}'].includes(kind)) depth--;
    if (depth < 0) break;
    if (depth || ![')', ']', '}', 'name', 'string', 'num', 'true', 'false', 'null'].includes(kind))
      continue;
    const tail = text.slice(token.end);
    // A period followed by prose or a label can be consumed as a member
    // access. Otherwise never shorten a successfully parsed expression.
    if (token.end <= parsedEnd) {
      const consumed = text.slice(token.end, parsedEnd);
      if (!/^\s*\.\s*[\p{ID_Start}$_][\p{ID_Continue}$]*$/u.test(consumed)) continue;
      if (!/^(?:\s*[:.!?…—]|\s+[\p{L}\p{N}])/u.test(text.slice(parsedEnd))) continue;
    } else {
      if (!/^(?:\s*[.,;:!?`…—–]|\s+\()/u.test(tail)) continue;
      if (/^\s*(?:\?[.?]|!=|\.\s*[\p{ID_Start}$_])/u.test(tail)) continue;
    }
    if (!remaining--) break;
    yield text.slice(0, token.end);
  }
}

function recoverable(error) {
  if (!(error instanceof SyntaxError || error instanceof RangeError)) throw error;
}

// Candidate syntax triggers review even if no complete function could be
// extracted. This also covers an unsupported parameter form or exhausted cap.
export function programsIn(text) {
  const exact = new Set(),
    shapes = new Set();
  function collect(source) {
    try {
      const result = parse(source);
      if (result.exact) {
        exact.add(result.exact);
        shapes.add(result.shape);
      }
      return result.end;
    } catch (error) {
      recoverable(error);
    }
    return 0;
  }
  const starts =
    /\bfunction\b(?=\s*[\p{ID_Continue}$]*\s*\()|\((?=[^()]{0,1024}\)\s*=>)|(?<![\p{ID_Continue}$])[\p{ID_Start}$_][\p{ID_Continue}$]{0,127}(?=\s*=>)/gu;
  let count = 0;
  for (const m of text.matchAll(starts)) {
    if (++count > 64) break;
    const span = text.slice(m.index, m.index + 4096);
    const end = collect(span);
    try {
      for (const source of boundaries(span, end)) collect(source);
    } catch (error) {
      // The prose after a valid token boundary can itself fail to tokenize.
      recoverable(error);
    }
  }
  return {
    exact,
    shapes,
    candidate: count > 0 || text.includes('=>') || /\bfunction\s*(?:\*|\/[*/])/u.test(text),
  };
}
