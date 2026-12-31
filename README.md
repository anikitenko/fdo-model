# FDO Model

**FDO-3B** is the working name for a standalone local language model from the developer of FDO. The intended download is an adapted, quantized model with its own version, license bundle, checksums and model card. The name leaves the parameter count open.

**Phase 1 · architecture and qualification contract.** This repository contains specifications, synthetic format examples and runnable offline data checks. There are no weights, trained adapters, inference results or supported hardware claims. The governing plan is [FDO epic #159](https://github.com/anikitenko/fdo/issues/159) (revision read 2026-12-31, updated 11:19:23 UTC). The [working-backwards brief](docs/product.md) also applies to general users who have never installed FDO.

## What a successful installation should do

A user should be able to verify one download, import it into Ollama or Docker Model Runner, open a local chat or API client, and get help turning an idea into a testable specification. A developer should also be able to select a local model in packaged FDO, review a proposed plugin, validate it, and recover from a failed change. Neither workflow should require cloud keys, telemetry, metered inference or a source checkout after installation.

The model supplies text and proposals. FDO controls the installed SDK evidence, validation, approvals, permissions, recovery and local memory. The external MCP server used by IDEs such as Junie has a separate lifecycle. No MCP connection or new Gateway is needed.

**Compatibility finding.** The reviewed Docker Model Runner source has [specific gaps in FDO's local-only path](docs/integration.md#docker-contract-mismatch). Keep standalone Docker and native Ollama trials independent. Both runtimes still need live qualification.

## Reproduce the checks

Use Node.js 22+ with npm (tested here with Node 24). One direct development dependency, Ajv, validates Draft 2020-12 schemas. Node supplies hashing and the test runner. There is no Python, GPU, FDO installation, sibling repository or provider requirement.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
git diff --check
```

Only installation needs registry access on a cold cache. Add `--offline` to `npm ci` with the locked packages cached. After setup, `npm run validate` prints split counts and the observed domain share. `npm test` runs positive and rejection tests. Neither command fetches data, invokes a model or exports training files. Git's ordinary diff check covers tracked changes only.

Expect four domain and one general example in the illustrative train split, one general validation example and one domain held-out example. All seven are **example-only**, visible to everyone and ineligible for fitting or real qualification. The 80% figure measures example records. It says nothing about skills.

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

Implementation starts with the [data validator](tools/corpus.js) and [tests](tests/corpus.test.js). Keep private material outside this repository. No license is granted here for redistribution of upstream artifacts or example training use. Model downloads, training, hosted inference, paid compute and publication are outside Phase 1.
