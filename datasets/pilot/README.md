# Pilot v2 · review queue

Run `npm run build`. The printed `.local/snapshot-*` directory contains local review artifacts. Only `train.jsonl` is a training projection, currently zero bytes. Never give drafts, validation files or a whole snapshot to a trainer. Two fresh builds with `npm run verify` compare every output byte digest, including the input and output manifest. `node tools/build.js withdraw domain` builds a separate snapshot with all dependent rows withheld. This is a dry withdrawal drill. It does not delete or silently replace earlier snapshots.

## Data card

| Population | Count and disposition |
| --- | --- |
| New draft rows | 500 pending rights, factual, bilingual and quality review. 0 accepted, 0 rejected, 0 eligible. |
| Domain | 40 families × 10 tasks = 400. 80 authoring, 80 repair, 40 each planning, design, SDK reasoning, coding, quantitative reasoning and uncertainty. |
| General | 10 families × 10 tasks = 100. 20 each planning, conversation, coding, reasoning and uncertainty. |
| Language | 290 English and 210 Ukrainian. Domain 240/160 and general 50/50. Labels describe the primary surrounding language, not syntax. |
| Excluded | Seven prior public demonstrations. Validation, final allocation, development inputs and packs are separate namespaces, never pilot candidates. |
| Exposure | Draft share 80% domain. Eligible share undefined with zero rows. No token exposure measured. |

These are assistant-drafted scenarios and targets with unresolved generation rights. No author has independently accepted them. Reusing ten task types for each of forty different calculations creates correlated examples. They represent **40 domain scenarios**, not 400 independent products. Repeated response structure, brief arithmetic controls and language/task imbalance need manual review. In particular domain authoring is English, while repair and UI guidance are Ukrainian. Add independent counterexamples in the other language before fitting. Do not fill quotas by translating a held-out case.

The repository contains no verified repair traces, independently run generated plugins, production SDK examples cleared for training, reviewed product updates or evidence of bilingual proficiency. The 80 proposed repair and review answers illustrate reasoning. They are not red/green verification records. Relative to the original pilot budget, authoring is 40 short, verified repairs are 100 short, design is 20 short and FDO planning is 20 short. Review broad ecosystem coverage separately. No category has approved examples.

## How the factory works

- [Inventory](inventory.json) pins the only files read as draft sources by file name, exact SHA-256, revision, origin, license marker, review, use scope and ordered parent references. Three domain inputs describe local calculations, implementation decisions and unsupported inferences. Each keyed line refers to one family. General blocks start with `#family` and contain five English and five Ukrainian tasks. Editing any input invalidates its digest. The compiler, lockfile and evaluation inputs also enter the output manifest.
- [Intake](../../tools/lib/factory.js) enforces the [inventory schema](../../schemas/v2/inventory.json), regular bounded files, a flat supplied directory, no links or traversal, exact bytes, restricted licenses and scope, and a heuristic sensitive-text scan. No external content is imported from the review pointers. Check the current installed SDK and design sources manually for applicability. The scanner cannot prove privacy, rights or semantic novelty. Quarantine and human review are required before supplying any real file.
- A source ID is a canonical document identity across revisions. Keep it stable. `lineage` identifies a scenario ancestor across rewrites. [Partitioning](../../tools/lib/split.js) unions shared provenance before expansion. Fixed namespace reservations take precedence over the seeded 80/10/10 fallback for unassigned components. The pilot explicitly reserves its draft families for train consideration. Evaluation families remain independently reserved. A cross-version source or shared parent cannot straddle partitions. Persist `assignment.json` with its source revision. Do not move previously evaluated families into new training snapshots.
- Prompt comparison uses NFKC, lowercase and whitespace normalization. Exact aliases, consistently renamed code, duplicate intent IDs and token five-gram Jaccard ≥0.8 trigger controls. Two shared concepts in a small bilingual vocabulary flag semantic review. Suspect pairs are recorded and cannot automatically enter training. Use shared intent IDs for genuine paraphrases. A zero-length queue is no substitute for manual semantic comparison, especially across languages and code changes. For every snapshot review all families, target claims and canonical source aliases. Keep rejected pairs excluded. Corrections require another digest-bound decision.
- `drafts.jsonl` preserves family, parents, task, intent, draft oracle, review pointers where applicable and digest. A rubric key requests review of that task against the brief. For planning apply the outcome-first rubric. For implementation and repair compare exact inputs, constraints and negative cases, require reproducible evidence before making a verification claim. For design review focus, error and empty states. For uncertainty check the unsupported inference and next evidence. For conversation check language, tone and directness. Correctness of the proposed answers is unverified.
- `reverse.json` maps each source including transitive ancestors to affected IDs. Rebuild with withdrawn IDs, invalidate every prior snapshot containing them, block any dependent adapter or release and retain lawful audit records. A source-level withdrawal is deliberately conservative. Removing one domain input invalidates all 400 domain rows. Never infer that deleting files removes learned behavior.

## Explicit reviewed local input

The programmatic entry point `build({dir, inventory})` accepts a dedicated directory and parsed inventory. No directory walk or remote import occurs. To extend the standard local run supply only reviewed public files in this folder and explicitly add their entries to the inventory. Use a new canonical ID for each independent document and a stable revision ID. Required notice text, provenance and review ID must resolve to retained rights evidence. A pending draft can only be synthetic and review-only. A cleared local source needs `public-stable-training` scope, a listed license and a review ID beginning `approved-`. These fields are declarations by a trusted reviewer. Code does not authenticate a reviewer. Never enter a pretend approval.

A supplied `<source-id>.json` contains an array of families. Example shape for a new review-only synthetic task follows.

```json
[{"family":"parcel-sort","lineage":"sorting-desk","bucket":"general","tasks":[
  {"language":"en","task":"plan","intent":"parcel-failure","prompt":"How should the desk handle a torn label?","target":"Set the parcel aside for review. Verify it cannot enter the outgoing batch without a readable replacement."}
]}]
```

Use `parents` to retain source ancestry. Each record decision must name its exact ID, row digest, disposition and review reference. Rebuild after any source change. The four text inputs are permanently draft-only. Fresh, independently reviewed material must resolve generation rights before any separate publication scope is declared. Even accepted rows are exported only when every ancestor is eligible, the split is train and no contamination flag remains. The exporter constructs fresh user and assistant messages from the reviewed training pair. It never serializes prompts from evaluation cases, scorer keys, review notes, runtime evidence or optional packs. Record-level scope review must also detect concealed or paraphrased copies.
