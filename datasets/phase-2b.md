# Phase 2B intake and curation handoff

**Current disposition** — 500 archived drafts, 500 pending, 0 approved, 0 eligible. The seven Phase 1 examples stay excluded. This is a plan for 50 new FDO-specific candidates within a continuing target of 500 useful examples across the full mix. No data has been commissioned, approved or cleared by this plan.

The Phase 2A brief calls for review of category fit, factual accuracy and language. The independent report was unavailable in this checkout. The counts below come from the [archived rows](history/8a72a93/drafts.jsonl) and [card](history/8a72a93/card.json). The examples and proposed classifications are local review observations. They do not establish an independent review result, an error rate or a proficiency estimate.

## What the historical labels measure

The [source inventory](history/8a72a93/inventory.json) records four `draft-1` inputs with unresolved generator and redistribution rights, `NOASSERTION`, review-only scope and no approval decisions. The old `train` split recorded a proposed assignment. Preserve its bytes, [manifest](history/8a72a93/manifest.json), lineage and exclusions. Never move archived rows into the active training pool by relabeling or paraphrasing them.

| Historical bucket | Families | English | Ukrainian | What the labels cover |
| --- | ---: | ---: | ---: | --- |
| Domain | 40 | 240 | 160 | Each family has six English and four Ukrainian rows |
| General | 10 | 50 | 50 | Each family has one plan, coding, reasoning, conversation and abstention task in each language |
| Total | 50 | 290 | 210 | 500 rows, 10 related tasks per family |

The 400/500 nominal domain share does not measure FDO-specific supervision. The archived v2 generator at `8a72a93:tools/lib/pilot.js` turned each [calculation](pilot/domain.txt) into several tasks using [design choices](pilot/decisions.txt) and [uncertainty notes](pilot/uncertainty.txt). The [general blocks](pilot/general.txt) use separate scenarios.

- **Proposed general development controls** — all 40 domain families' `-02` pure helpers, `-03` Node assertions, `-05` precondition checks and `-06` output predictions. These 160 English rows include `archive-02`, `dns-03`, `cert-05` and `budget-06`. Removing the FDO label leaves the required solution unchanged. Keep these as historical review candidates only. Reassess the other 240 individually before inferring any domain share. The eligible ratio is undefined.
- **Missing proof** — all 80 authoring labels are helper or assertion exercises. The 80 repair labels cover 40 proposed changes and 40 closure decisions. There are no complete plugin workspaces or independently reproduced repairs in this archive. The 40 English SDK answers use eight distinct guidance prefixes before the scenario calculation. A source pointer cannot establish that a binding is available. The 40 Ukrainian design suggestions need an applicable Orbital Precision rule and an observable component check. Audit the 40 English plans and 40 Ukrainian abstentions for host-specific decisions.
- **Factual checks** — `budget-07` recommends selecting events *outside* the current period (`за межами поточного періоду`), perpetuating the reported error. `budget-10` repeats the proposal and requests evidence without flagging the inversion. Require a previous-period incident excluded and a current-period incident included, with explicit boundary times. `cost-01` calls a negative change a “signed absolute difference”. Require signed delta and absolute magnitude to be distinguished. `lag-02` omits offset conventions and continuity, so the arithmetic alone cannot prove a count. `image-01` checks a textual marker only. A digest-shaped substring must never certify a valid pin.
- **Language checks** — the domain tasks confound language with task type. All SDK, planning, reasoning, authoring and output-prediction tasks are English. All repairs, design and abstentions are Ukrainian. Eight repair prompts repeat `Після зміни коду після`, including `lag-07` and `drift-07`. `branches-08` proposes copying the full ref but asks only about recognizing state. A reviewer should test the pasted value and judge natural phrasing separately from correctness. Review each language with fluent practitioners, including units, negation, technical terms and requested level of detail.

Reproduce the counts from the repository root with the pinned Node runtime. This checks the historical manifest and source digests and reads the archived rows without expanding them.

```sh
node --input-type=module <<'JS'
import { archive } from './tools/lib/history.js';
const { drafts } = archive();
const domain = drafts.filter(r => r.bucket === 'domain');
const counts = key => Object.entries(Object.groupBy(drafts, key)).map(([k, v]) => [k, v.length]);
console.table(counts(r => [r.bucket, r.task, r.language, r.disposition].join('/')));
console.log('families', new Set(drafts.map(r => r.family)).size);
console.log('proposed controls', domain.filter(r => /-0[2356]$/.test(r.id)).length);
console.log('SDK prefixes', new Set(domain.filter(r => r.task === 'sdk')
  .map(r => r.target.split(' The isolated calculation')[0])).size);
console.log('repeated wording', domain.filter(r => r.prompt.includes('Після зміни коду після')).length);
JS
```

## New intake budget

Each candidate needs a decision that depends on the FDO host, lifecycle, contract or design system. Ask reviewers what would change if that dependency were removed. Reject generic solutions with product names added. Use different scenarios across languages and count one primary category per candidate.

| Proposed category | EN | UK | Evidence required before acceptance |
| --- | ---: | ---: | --- |
| Complete plugins | 6 | 6 | Three simple and three medium per language. Supply fresh workspaces, allowed paths, manifest, working entry points, UI and lifecycle behavior, SDK receipt, build, protected interactions and negative controls. Exercise cancellation or denied access where applicable. |
| Reproducible repairs | 6 | 6 | Seed scoped defects such as stale replies after disposal or duplicate actions after remount. Capture the failing original, unchanged protected tests, minimal authorized diff, passing rerun and unaffected behavior. Independently reproduce both states. |
| SDK and lifecycle reasoning | 5 | 5 | Cover import identity, type versus value, disposal, unavailable bindings and changed guidance in each language. Require applicable current evidence or an explicit stop when missing. |
| Orbital Precision | 4 | 4 | Ground decisions in an approved rule and applicable plugin component. Check focus order, state without color, empty versus unavailable and recovery using keyboard interaction. Verify plugin availability independently of desktop examples. |
| Outcome-first planning | 4 | 4 | In each language include a vague plugin goal, a direct request with enough detail, a conflict with host permissions and a necessary clarification. Require visible outcomes, measurable acceptance, evidence, dependencies and a handoff that preserves approvals. |
| **Total** | **25** | **25** | **50 proposed, 0 approved** |

1. Register fresh source identities, aliases, versions, notices, permitted uses, generator terms, digests and lineage before drafting. Reserve family and source components before variants. Keep all related revisions and repairs together. Compare prompts, targets, code and evidence against archived and public reserved material. Leave independent final content with its custodian.
2. Retain workspaces, protected assertions, immutable inputs, before/after logs, tool versions and [installed SDK identity](../docs/integration.md) in a separate review bundle. Only an authorized isolated workflow can establish actual plugin behavior. The [offline controller fixtures](../evaluations/oracles.md) are reserved evaluation material. Never repurpose their solutions for this tranche. Keep exact runtime declarations, volatile knowledge, private data and hidden checks outside training messages.
3. Require independent rights, technical, language and contamination decisions bound to the exact source and row digests. Record adverse decisions and unresolved questions. Hold missing, expired or disputed evidence. Corrected versions require fresh review and must preserve prior exclusions. Attach reviewed receipts for any observed outcome. Stop on irreproducible failures, unauthorized scope or leakage.
4. Report submitted, held, withdrawn, rejected and eligible counts by family, language and task. Rebuild twice and compare manifests before proposing an export. A shortfall stays visible. Expand toward 500 only after reviewing this tranche and measuring the need for adaptation against the prompt-only baseline. Recalculate the proposed 80/20 mix on eligible examples and later on loss-bearing tokens.
