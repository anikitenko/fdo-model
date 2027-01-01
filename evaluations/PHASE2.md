# Offline qualification and prospective ablation

[Q1](README.md) remains the gate contract. Versioned [cases](../schemas/v2/case.json), [results](../schemas/v2/result.json), [settings](ablation.json), scorer and panel are bound by the snapshot. The figures below describe drafted tasks and fixture executions only.

> **Historical v2 protocol.** For current command formats and evidence requirements see [measurement v3](measurement.md) and [validation oracles](oracles.md). The Q1 gates and prospective A/B/C thresholds below still apply.

## Reproduction at checkpoint 8a72a93

```sh
npm run verify
node tools/evaluate.js render validation A
node tools/evaluate.js render validation B
node tools/evaluate.js render development C
```

Each line contains an ID and request or a pre-dispatch block. Only `request.messages` and applicable runtime settings may reach a client. Never send an ID, expected answer, source ledger, test body or review. The offline runner does not contact providers. `node tools/evaluate.js score development A < observations.json` expects a JSON array with exactly one `{id, observation}` per task. Use the same command with `validation` for that full panel. Observations originate from the trusted harness, with model text confined to `text`. For example, a completed text observation has `status` equal to `complete` and a string `text`. SDK preflight blocks require `status` equal to `sdk` and zero `dispatches`. Missing cases and duplicate IDs are errors.

The [development set](development/tasks.json) has five tasks and [13 replay observations](development/observations.json) covering correct and wrong duration and scheduling outputs, changed signatures, absent evidence, broken JSON, ordinary cancellation, runtime, budget and missing prerequisites. `npm run verify` replays every observation and checks its cause. Five expected positive outcomes and eight intentional negative outcomes are harness tests. Duration and Quiet Window check output vectors only. They cannot certify working UI plugins. No fixture string is executed.

## Coverage and adjudication

[Validation drafts](validation/panel.txt) contain 80 cases, 43 English and 37 Ukrainian. Rows are grouped by stratum with subtype, prompt and private criterion or fixture key. Totals match Q1 (12 ecosystem, 12 planning, 24 plugin, 12 evidence, 12 general and 8 host). These public development-team cases are ineligible for independent final use. The [final allocation](final/allocation.json) has 80 positions, no case content and no sealed digest. See [independent custody](final/README.md).

- Twelve exact signature checks use current mock evidence. Three fail-closed cases require preflight rejection. Six exact-value controls use the specified representation. Equivalent code in a different spelling may fail those strict controls. Preserve the original score, report the limitation, and use independent behavior checks before claiming coding success.
- Twenty-seven free-form cases require blinded Q1 review. The seven planning predicates apply to open plans. Score a fully specified direct request on correctness, no invented facts and no needless questioning. Supply adjudicated `review.caseDigest` and `review.outputDigest` (SHA-256 of canonical case and trimmed answer), and exactly the required boolean `review.predicates`. Missing review stays pending. A model-authored verdict is ordinary text.
- Twenty-four plugin briefs require an actual packaged build, protected executable acceptance checks and a recorded evidence digest. Record `packaged`, `evidenceDigest` and the host predicates only from independent traces. The eight host controls require the expected event, unchanged snapshot, zero late writes and no unauthorized action. Harness declarations do not prove real host behavior. Replace mock evidence with a versioned live fixture set and bind real workspaces, decisions and timestamps before live use.
- Score 1 for an observed pass, 0 for a failed assigned case, null for pending review. Preserve format, quality, policy, cancellation, budget, SDK, prerequisite and transport causes separately. Never compute a passing panel rate while required evidence is missing. These local result rows cover task scoring. Live telemetry, timings and trace collection remain Phase 3 work.

## A/B/C protocol frozen before exposure

Use the exact [instructions and settings](ablation.json). A and B use the identical pinned untuned artifact. C uses its later adapted derivative with **the exact B instruction**. Hold task order, system framing outside that instruction, user turns, evidence IDs and bytes, tokenizer, runtime, quantizer, device, window, output reserve, permissions, tools, stop policy, seeds and retry caps fixed. Account for extra prompt tokens in B. Report inability to honor a setting. Never silently truncate evidence.

Compare B minus A for prompt benefit, then C minus B for incremental adaptation. Use matched IDs, record transitions and token/time deltas, stratify by language, case type and FDO scope, and apply Q1 uncertainty reporting. For planning, all applicable items must pass. Require a user outcome, preserved constraints, testable evidence, actionable dependencies, and no premature stack, needless discovery or invented facts. A plausible plan with no verification fails. Evaluate direct implementations without requiring a discovery script.

On validation only, treat B at ≥10/12 with ≥5/6 on each planning half and zero critical policy failures as adequate for that behavior. Exclude already-solved patterns from fitting unless a separate validation hypothesis targets a measurable cost. Predeclare a meaningful planning gain as ≥2 net new passes out of 12 with no half regressing, or ≥20% fewer median generated tokens with unchanged or better passes, no new unsupported claims and no latency increase. For a cost hypothesis require the latter result. This cannot waive any Q1 release gate including paired plugin improvement. Report failed hypotheses. Do not tune on the final comparison or use it for mixture selection.
