# FDO Model

**FDO-3B** is the working name for a standalone local language model from the developer of FDO. The intended download is an adapted, quantized model with its own version, license bundle, checksums and model card. The name leaves the parameter count open.

**Phase 2A.3 · protected-program exclusion correction ready for independent review.** There are no weights, trained adapters, inference results or supported hardware claims. The governing plan is [FDO epic #159](https://github.com/anikitenko/fdo/issues/159) (revision read 2026-12-31, updated 11:19:23 UTC). The [working-backwards brief](docs/product.md) also applies to general users who have never installed FDO.

| Review area | Current evidence |
| --- | --- |
| [2A.3 exclusion checks](docs/phase-2a-3.md), [2A.2 delta](docs/phase-2a-2.md), [2A.1 review record](docs/phase-2a-1.md) and [2A map](docs/phase-2a.md) | [Retained authority](datasets/authority/README.md), prospective v3 receipts and Q1 checks. |
| [Historical data card](datasets/pilot/README.md) and [Phase 2B intake](datasets/phase-2b.md) | 500 pending drafts, 50 families, 400 nominal domain / 100 general, **zero eligible**. No verified repair traces. |
| [Measurement](evaluations/measurement.md) and [oracles](evaluations/oracles.md) | 13 offline observations, 80 synthetic validation cases, [80 final slots](evaluations/final/README.md) awaiting independent authorship, approval and custody. |
| [Pack and SDK fixtures](knowledge/README.md) | Synthetic controls only. No approved public packs. |
| [Next baseline](docs/phase-3.md) | Three pinned, unranked candidates. Acquisition and live inference remain separate authorization gates. |

## What a successful installation should do

A user should be able to verify one download, import it into Ollama or Docker Model Runner, open a local chat or API client, and get help turning an idea into a testable specification. A developer should also be able to select a local model in packaged FDO, review a proposed plugin, validate it, and recover from a failed change. Neither workflow should require cloud keys, telemetry, metered inference or a source checkout after installation.

The model supplies text and proposals. FDO controls the installed SDK evidence, validation, approvals, permissions, recovery and local memory. The external MCP server used by IDEs such as Junie has a separate lifecycle. No MCP connection or new Gateway is needed.

**Compatibility finding.** The reviewed Docker Model Runner source has [specific gaps in FDO's local-only path](docs/integration.md#docker-contract-mismatch). Keep standalone Docker and native Ollama trials independent. Both runtimes still need live qualification.

## Reproduce the checks

Use **Node.js 26.15.1 LTS** with its bundled **npm 11.21.3**. With nvm, run the following in the repository root. Other version managers can read `.node-version`. CI reads the same exact release from `.nvmrc`.

```sh
nvm install
nvm use
node tools/runtime.js
npm --version
npm ci --ignore-scripts --no-audit --no-fund
npm run check
node tools/build.js drill domain
git diff --check
```

The package declares `>=26.15.1 <27` compatibility. Development scripts and CI require the exact pin for repeatable checks. Snapshot manifests record the actual Node and npm versions alongside input digests. To reproduce the frozen environment, compare both versions with [the qualification manifest](evaluations/freeze.json). Ajv validates schemas and Acorn parses bounded controller spans without running supplied JavaScript. No Python environment, GPU, FDO checkout or provider is required. Future ML tooling will pin Python and its dependencies separately.

Only installation needs registry access on a cold cache. Add `--offline` to `npm ci` with the locked packages cached. After setup, `npm run validate` prints split counts and the observed domain share. `npm test` runs positive and rejection tests. Tests use temporary synthetic keys and mock train projections under ignored `.local/`. No approval enters the project registry. Git's ordinary diff check covers tracked changes only.

`npm run check` runs the original example checks, the complete offline test suite and `npm run verify`. Verification compares hashes across two clean output directories. `npm run build` writes a single snapshot under ignored `.local/`. The drill replays a copied registry twice with 400 dependent drafts withheld. The separate `withdraw` subcommand permanently records source withdrawal. Do not use it as a smoke test. Treat snapshots as internal mixed-scope audit data. Only the current `train.jsonl` is a training projection, presently empty.

The original seven Phase 1 fixtures are **example-only**, visible to everyone and ineligible for fitting or real qualification. The 80% target measures a proposed data mixture. It says nothing about skills.

## Decisions and work areas

| Question | Start here |
| --- | --- |
| How should the model handle an idea, constraint or direct request? | [Product and engineering philosophy](docs/product.md) |
| Which bases, rights, memory budgets and runtime routes merit tests? | [ADR 0001](docs/adr-0001.md) and [read-only integration review](docs/integration.md) |
| What may enter a dataset? | [Factory specification](datasets/README.md), [manifest](schemas/v1/manifest.schema.json), [records](schemas/v1/record.schema.json), [example](datasets/example/records.jsonl) |
| What changes without training? | [Knowledge lifecycle](knowledge/README.md) |
| How will success and failure be measured? | [Qualification protocol](evaluations/README.md) and [pilot design](training/README.md) |
| What would ship? | [Distribution and rollback](distribution/README.md), [model card template](model-cards/TEMPLATE.md) |
| What comes next? | [Nine phases and Phase 2 checklist](docs/roadmap.md) |

Start with the [original validator](tools/corpus.js), [snapshot writer](tools/lib/snapshot.js) and [offline runner](tools/evaluate.js). Keep private material outside this repository. No license is granted here for redistribution of upstream artifacts or example training use. Model downloads, training, hosted inference, paid compute and publication are outside this phase.
