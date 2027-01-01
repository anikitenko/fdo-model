# Phase 2A.1 review evidence

The starting worktree, including nonignored untracked files, reconstructed to Git tree `cb4efb855f2220f5c1dfef4b4e01c0dee69e9b61` on base `8a72a93e0395d5434eafbec6d58c243100551840`. The independent review's local synthetic source fixtures and exported rows were available. I could not locate a standalone narrative report. The groupings below follow the requested corrections. They do not assert the reviewer's exact numbering or independent closure.

## Reproduced behavior

| Finding | Reviewed tree | Phase 2A.1 result |
| --- | --- | --- |
| P0 · Protected answers in prose | The signed simulation exported `halibut`, a renamed line-reversal controller preceded by prose, and `marigold`, an object count preceded by “Use”. | Both are hard exclusions. Parameter normalization starts at the function boundary. Bounded expressions are extracted from ordinary text. Signed tests cover prompts, responses, separate code and evidence. The retired v2 simulation uses the same protection before projection. |
| P0 · Causal gain from failed execution | Three base timeouts could manufacture a three-pass improvement. | Both routes must be comparable. Seven simulated failure classes each retain 3 raw wins in 80 pairs but give 0 wins in 68 jointly evaluable answers, excluding eight host controls, one intentional SDK block and the three failures. No adaptation gain is awarded. The prior three-versus-two genuine synthetic threshold test still passes. |
| P1 · Vocabulary collisions | The detached oracle word `plugin` blocked `neptune`, an FDO tidal forecast task. A separate lifecycle example collided with `sdk`, `local` and `panel`. | The English and Ukrainian positive controls survive a synthetic signed projection. Exact SDK declaration `honey` remains blocked. Rejection removes the relevant record and alias withdrawal removes all dependents. Ambiguous overlaps still require review. A finite recognizer cannot prove semantic novelty. |
| P1 · Replay and independence | Reusing a blind trace allowed a B review to be copied to C. The outer capture omitted proof identity. | Run, request, sequence, prior attempt and wire bind the blind subject. Cross-arm trace and wire reuse fails. Independent execution and review commitments detect mutation even after recomputing the outer capture. Pending review retains the assigned count and withholds attribution. All packaged scores stay null. |
| P1 · Lost failure details | A format status could discard a recoverable invented binding. Policy could mask a runtime error. | Complete triples in malformed responses can contribute unsupported and critical claims with zero credit. Primary causes, secondary failures and policy details survive separately per attempt. |
| P1 · Coding oracle | Parenthesized equivalents could fail. `xs[-2:5]` and `xs[-2:999]` passed short inputs. Invalid `xs[-02:]` passed too. | The 22 original vectors remain intact. Another 19 checks cover longer lists, signs, values and unusual keys. Equivalent expressions pass, truncated slices fail behavior and leading-zero Python decimals fail format. Only closed grammars run. |
| P2 · Real intake | A single simulated principal could sign source and row decisions. That demonstration established no real independence. | Production separates rights, record and conflict signing keys and requires an independent review pin. Even pinning the single-key fixture leaves it ineligible under real intake rules. People, authorship, competence and substantive review still require independent confirmation. |
| P2 · Product applicability | A reviewed 1.0.0 pack could be returned on a 1.0.1 request. | A different exact version returns no applicable claims. A wildcard fails. Nonempty production selection requires an exact frozen product. Isolated single-version catalog inspection confers no product applicability. |

## Changed files relative to the reviewed tree

The patch changes 22 files and adds two. Braces below enumerate exact paths with a shared directory.

| Area | Paths |
| --- | --- |
| Authority and knowledge | `tools/lib/{exclusion,factory,registry,snapshot,knowledge}.js`, `datasets/authority/README.md`, `knowledge/README.md` |
| Scoring | `tools/lib/{measurement,metrics,qualification}.js`, `evaluations/fixtures/{coding,grounded}.js`, `schemas/v3/{run,measurement}.json` |
| Protocol | `evaluations/{measurement.md,oracles.md,freeze.json}`, added `evaluations/history/phase-2a-freeze.json` |
| Regressions | `tests/{authority,lifecycle,measurement,qualification}.test.js` with original bytes preserved as prefixes |
| Handoff | `README.md`, added `docs/phase-2a-1.md` |

## Reproduction on 2027-01-01 UTC

Node `26.15.1` and npm `11.21.3` resolved the five locked packages offline. From the repository root with those executables active, run

```sh
node tools/runtime.js
npm ci --offline --ignore-scripts --no-audit --no-fund
npm ls --all
node --test tests/corpus.test.js tests/factory.test.js tests/knowledge.test.js tests/runner.test.js tests/runtime.test.js
node --test --test-skip-pattern '2A\.1 ' tests/*.test.js
npm run check
node tools/build.js drill domain
git diff --check
```

- Original **47/47**, reviewed **78/78**, full **89/89**. The 11 additions are software regressions. No model was exercised. The custody command separately exited 1 as expected.
- [Q1-offline-v3.1](../evaluations/freeze.json) verifies 49 input digests. Suite SHA-256 `c56ed26733ffbcc546895688cfbb5e5cc7285b723635e84851a2045ae6a27e12`. The [previous freeze](../evaluations/history/phase-2a-freeze.json) is a byte copy. The original Q1 gates, settings, registry, six historical archive files and Phase 2B plan matched their pre-patch hashes.
- Production manifest SHA-256 `7f1f150f4a6625283249c6b9d0496f20364f1aa8e1b25bf32e4ede4008e2b9bf` matched across two fresh builds. All 11 files matched. A different verification day changes the manifest.
- The isolated withdrawal drill matched across both builds at `47f37784f55053bb55de433bafe9a72b364c7b4a99e95174d871d139578280e4` with 400 withheld and 100 pending. Production retained 500 pending historical drafts, zero approvals, zero eligible rows and zero sealed cases out of 80. No new source was admitted.

The [Phase 2B plan](../datasets/phase-2b.md) still calls for 50 examples within the 500-example target. External evidence authentication, independent review and separate final custody remain outstanding. No inference, training, release or readiness claim follows from these checks.
