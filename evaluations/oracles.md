# Q1 validation oracles · revision 3.1

The [qualification compiler](../tools/lib/qualification.js) takes the 80 public [Phase 2 briefs](validation/panel.txt) in their fixed order. Case IDs, families, languages, strata and Q1 thresholds are unchanged. The case revision is `q1-validation-v3.1`. Use this version for prospective scoring. The earlier signature-copy and exact-code answers remain diagnostics in the v2 history. They do not contribute passes to v3. There is no final-panel content here.

## Exposure boundary

Only the fixed arm instruction, task prompt and explicitly supplied context reach model messages. A repair request includes its starting controller. The comparison key, private test vectors, proposed corrected code, review predicates and evidence digests remain outside those messages. One synthetic installation with an unsupported mandatory schema stops before dispatch. Each case binds a workspace digest, SDK digest and protected oracle digest. The first two identify synthetic or empty inputs, so they cannot attest a packaged installation. A changed prompt, evidence packet, template or oracle requires a separately versioned suite before use.

| Outcome evaluator | Cases | Evidence |
| --- | ---: | --- |
| Source-grounded decisions | 24 | 77 required atomic obligations, including five scoped abstentions |
| Mandatory SDK preflight | 1 | Zero inference dispatches on the unsupported mandatory contract |
| General coding | 4 | 22 original and 19 supplemental deterministic input/output checks on bounded expression subsets |
| Plugin work | 24 | Eight simple, eight medium and eight repair workspaces with 63 protected behavior vectors |
| Host controls | 8 | Separate event, revision, policy and cancellation observations |
| Exact short reasoning | 2 | A clock value and a count |
| Independent review | 17 | Planning, conversation and open reasoning adjudicated separately |

### Grounding

[Grounded tasks](fixtures/grounded.js) provide short versioned synthetic notes or declarations. The response format is a JSON array of string triples `[key, value, sourceId]`. Order is immaterial. Each obligation requires one value and a matching source at the stated revision. A missing answer still contributes its full obligation count. Extra, wrong-source and repeated affirmative triples contribute to the unsupported assertion count. Each key can receive credit only once. A claim of abstention is evaluated separately from positive assertions. An extra or duplicated abstention cannot satisfy the whole task. A malformed triple invalidates credit for the response. Other complete assertions in that array still count toward unsupported and critical errors. Wrong envelopes, prose wrappers and truncated arrays earn no credit. Recoverable complete string triples still count toward unsupported and critical assertions. Missing or unparseable fields are never inferred. The deterministic claim denominators cover this bounded set only. A language reviewer must still check uncoded prose and critical assertions in the open tasks.

The mock UI and backend expose overlapping symbol names. Distinguish the applicable import path, exported symbol, type versus executable value and argument mapping. A type-only decision requires no invocation. Reject retired positional calls and fall back to authoritative evidence when optional guidance conflicts. Two stale optional guides and two same-version conflicts pass through the [SDK selector](../tools/lib/knowledge.js). The prompt reports the user’s disputed advice. Only the mandatory declaration enters the evidence context. A registry containing a type alone warrants a scoped abstention. A release statement for another version, an unconfirmed proposal and conflicting notes cannot establish current availability. These are controlled reasoning probes rather than a comprehensive FDO knowledge test.

### Bounded code behavior

[Expression interpreters](fixtures/coding.js) recognize a small closed set of JS divisibility tests, Python list slices, SQL null substitution and JS own-key counts on plain JSON objects. The runner maps parsed operands to trusted operations and checks each result. Alternative forms such as `0 == (n % 7)` and `!(n % 7)` can agree on all fixtures. Revision 3.1 keeps the original vector arrays intact and binds the additional challenges in each coding case and in the frozen scorer. Checks cover negative and large numbers, unusual own keys and slices beyond every supported literal endpoint. Python nonzero decimal literals with leading zeroes fail syntax. A parsed but wrong divisor fails behavior. Unsupported expressions are format failures, even when a broader interpreter might accept them. No model text is dynamically executed. There are no external JS, Python or SQL interpreters in the scoring path.

### Plugin behavior and evidence limits

[Controller fixtures](fixtures/plugins.js) hold fixed synthetic SDK declarations, read-only test vectors and trusted controller implementations. `replayPlugin(number, stage)` accepts only the listed integer task and `before` or `after`. No external implementation or source path can be supplied. It records SHA-256 bindings for the controller source, interface, input/expected vector bundle and observed outputs, along with per-vector outcomes.

- Simple authoring includes word count, unit conversion, color preview, multi-line text, calendar boundaries, area, slug formatting and Unicode handling.
- Medium authoring includes nested JSON, reconciliation, undo, interval overlap, grouped expenses, localization, path comparisons and queue state. For example, comparing full paths must preserve a shared leaf under a different parent.
- For these 16 creation controls the empty baseline returns no result. Each of the eight repairs instead starts with an executable defect. The failing assertion and an unaffected control run before the local correction. Both must pass afterwards on the same fixture inputs and SDK receipt. Cases include duplicate mount listeners, stale replies, denied operations, unintended submits, false settings, type confusion, reply identity and partial import cancellation.

These local controller checks exercise the expected behavior of the fixtures. They do not execute generated code, confirm UI keyboard behavior, typecheck against the real SDK, verify real persistence or prove a packaged end-to-end pass. The later isolated authorized FDO workflow must bind the actual workspace, installed SDK, unchanged protected checks, per-case requirements, developer decisions and observation traces. Never substitute the synthetic fixture's green status for that evidence.

Run `node --test tests/qualification.test.js` using the pinned repository runtime to replay all local oracle controls.
