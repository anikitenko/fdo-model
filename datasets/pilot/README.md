# Pilot v2 · review queue

Run `npm run build`. The printed `.local/snapshot-*` directory contains local review artifacts. Only `train.jsonl` is a training projection, currently zero bytes. Never give drafts, validation files or a whole snapshot to a trainer. Two fresh builds with `npm run verify` compare every output byte digest, including the input and output manifest. `node tools/build.js drill domain` builds a separate snapshot with all dependent rows withheld. This is a dry withdrawal drill. It does not delete or silently replace earlier snapshots.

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

## Historical boundary

Phase 2A reads the [archived bytes](../history/8a72a93/) and verifies the original manifest before replay. The four source files and their labels are immutable. Use the [v3 authority](../authority/README.md) for new inputs, reservations and withdrawal. The former v2 approval strings have no standing. See the [curation handoff](../phase-2b.md) for task-level findings and the proposed bilingual intake.
