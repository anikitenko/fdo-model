# Delivery sequence for [#159](https://github.com/anikitenko/fdo/issues/159)

Each phase produces reviewable evidence. A stop condition blocks promotion until addressed. Nothing here authorizes spending, model downloads, hosted inference, training or publication.

The [Phase 2A correction map](phase-2a.md) and [Phase 2B curation plan](../datasets/phase-2b.md) track the current offline work. The original Phase 2 checklist below remains historical context.

| Phase | Exit evidence | Stop when |
| --- | --- | --- |
| 1 · Architecture and qualification | Reviewed sources, two candidates, rights screen, working-backwards policy, offline example and frozen prospective gates | Missing contract, unverifiable assumption presented as fact or failed data tests |
| 2 · Dataset factory | Reproducible reviewed snapshots, versioned packs, leakage report, runnable oracles and independently sealed panels | Unclear rights, private content, leakage, mutable oracles or incomplete coverage |
| 3 · Untuned baseline | Pin and acquire authorized candidates locally, run smoke and validation through actual providers, record raw failure categories and choose on Q1 evidence | Required route cannot preserve local policy, no eligible candidate or missing measurements |
| 4 · Efficient adaptation | Separately approved one-epoch pilot with immutable lineage, checkpoints and validation choice | Missing approval, no behavioral gap, budget overrun, invalid supervision or regression |
| 5 · Independent comparison | Custodian compares frozen Q4 artifacts under identical conditions on sealed families and reports every gate | No improvement, leakage or regression. Retire exposed cases before iterating |
| 6 · Local distribution | Rebuilt and verified release candidate, GGUF, runtime packaging, checksums, licenses, card, offline recipes and rollback target | Unexplained differences, rights gaps or incompatible rendering |
| 7 · Provider acceptance | Independent client and packaged FDO on both local backends, actual authoring and repair, correct permissions, cancellation and approved selection | Remote dependency, missing checks, unapproved fallback or any required path unproven |
| 8 · Resources and UX | Measured 16 GB envelope, separate exploratory 8 GB report, health guidance and recovery rehearsal | Mandatory tier misses Q1. An 8 GB failure limits support claims |
| 9 · Evolution | Review and release sign-offs, opt-in intake, independent regression, retained lawful versions and tested rollback | No owner, no withdrawal path, missing repeat qualification or absent publication authorization |

## Phase 2 implementation order

The original checklist below defines the exit criteria. See the [factory review card](../datasets/pilot/README.md), [offline evaluation status](../evaluations/PHASE2.md) and [Phase 3 handoff](phase-3.md). Independent approval, rights evidence, final custody and live workspaces remain outstanding.

1. **Intake and audit ledger.** Add a versioned source-ledger schema and local importer for explicitly supplied files only. Record canonical document identity, exact bytes and selectors, upstream revision, complete parent graph, license and notice evidence, generator terms, permitted scopes, expiry and approval IDs. Reject outside-root paths, unapproved sources, secret and personal-data fixtures and missing review. Retain exclusions by ID. Start with synthetic briefs and separately reviewed SDK and design excerpts. No automatic harvesting.
2. **Reproducible assignment.** Implement the [component split](../datasets/README.md) as an offline command with a fixed seed and a persisted split map. Add normalized code and near-duplicate reports, adjudication records and cross-version fixture tests. Check that renaming or paraphrasing a repair, changing a source alias or moving an evaluation oracle cannot leak it into training. Reserve independent families before authoring more variants.
3. **Knowledge and provenance.** Implement the [pack contract](../knowledge/README.md) with public-only export, status, effective version, expiry, supersession and withdrawal tests. Build synthetic installed-contract fixtures for present, absent, changed, stale and unsupported evidence. Assert that optional material never overrides mandatory evidence. Keep the SDK's own compiler, tests and evaluation corpus outside the dataset.
4. **Executable case contracts.** Add versioned case and run-result schemas, a deterministic fixture runner, allowlisted assertions, decision scripts and a scorer for [Q1](../evaluations/README.md). Start with the duration and Quiet Window public controls. Show passing and deliberately broken implementations, changed signatures, truncated streams, denied tools and cancellation give expected classifications offline. Verify no hidden fixture or reference answer enters the rendered input.
5. **Curation and custody.** Obtain review for the [500-example pilot target](../training/README.md) and both disjoint 80-case panels. Cover all strata, preserve failing-before and passing-after repair evidence, measure counts and document gaps. Transfer final material to independent controlled storage before baseline work. Keep only its digest and coverage report in the development workspace. Never substitute demonstration rows for missing data.
6. **Build and release the internal snapshot for review.** Add train-only projection, redacted data card, versioned checksums and reverse-lineage withdrawal. Rebuild twice from clean inputs. Verify identical hashes, no unauthorized rows or orphaned sources, and a full withdrawal drill. Run the offline suite and whitespace checks. Token counts and rendering parity require the eventual pinned tokenizer. Finish those checks before any fit.
7. **Hand off to Phase 3.** Freeze the evaluation manifests, environment plan, package and runtime versions, acceptance thresholds and proposed acquisition list. Recheck immutable upstream licenses and hashes. Obtain separate authorization to download models and run local provider trials. Preserve negative results, including an unqualified Docker route.

## Remaining decisions

- Which base and exact quantized size meet the quality and memory gates? Resolve using validation runs, including Qwen3's catalog discrepancy.
- Which DMR build, if any, resolves the [verified source-level gaps](integration.md#docker-contract-mismatch) in native metadata, schema and termination? Recheck usage and abort handling too. Preserve host policy and keep dual-runtime release blocked until proven.
- Which documents and verified traces carry explicit downstream rights, which language groups have enough independently reviewed cases, and who holds final custody? Resolve at intake and before sealing.
- Which backend, laptop profiles and adapter precision fit approved resources? Measure the local baseline first. Leave publication license for original additions, support matrix and hosting channel to the rights and release review.
