# Phase 2A.2 correction record

Reviewed input tree `d31db3915aac8749d1c64abff64e8ff2dbcc1ea1` on `8a72a93e0395d5434eafbec6d58c243100551840`. This delta addresses two remaining blockers. The local review artifacts included the signed collection-difference example and bilingual controls. No separate narrative identifying the second controller was available. The regression therefore covers the entire bank.

## Protected controller recognition

On the reviewed tree, a signed simulation exported `cedar` alongside `quince` and `tulip`. With renamed locals and surrounding prose, 10 of 32 controllers lacked a hard controller match. This count describes the matcher, not ten observed exports.

The [bounded parser](../tools/lib/program.js) now compares lexical bindings, including array and object destructuring, rest and spread, nested scopes and closed-over variables. It retains public keys, method names, globals, operators and literal values. No submitted JavaScript runs. The [signed projection tests](../tests/authority.test.js) independently rename all 32 controllers, embed each in prose with a following sentence, require 32 hard controller matches and verify an empty training file. The smaller mixed projection checks collection differences, area and aliased reply comparison. Only the unrelated English and Ukrainian FDO rows project in the simulation. Changed keys, values, operand identity and malformed fragments go to review. The structural check is bounded and cannot prove novelty or equivalence under arbitrary rewrites.

## Protocol and resource evidence

Previously a changed probe could survive recapture with stale attempt commitments. Cross-role replay between arms also escaped checks. The [3.2 measurement contract](../evaluations/measurement.md) commits all observations to two distinct gate purposes and checks the commitments against [12 frozen synthetic profiles](../evaluations/fixtures/gates.json) held outside submitted runs. A shared identity set covers both arms, including proof, probe, trace, wire, execution, review and gate records. A person cannot change roles.

The [regressions](../tests/measurement.test.js) change protocol flags, probe identity, cold and warm samples, RAM, swap, cancellation and review notes. Stale inline evidence fails. Rebuilding every submitted hash or dropping the inline copy cannot enroll an altered panel. The test matrix rejects 36 cross-arm substitutions and 12 within-arm role collisions. The synthetic two-win control fails the improvement threshold and the three-win control passes. Altered inputs still show three raw wins in 80 assignments but cannot authorize a gain. Seven infrastructure failure controls retain 80 assignments, 24 plugin cases and 68 jointly evaluable answers with zero behavioral wins.

Receipt IDs and repair wire stubs in existing test builders are distinct per scenario, arm and attempt. All 89 existing test names remain. Fixture commitments assume a trusted checkout and only test scoring logic. No real evidence store, independent observer or final custodian was established. Packaged scores and comparisons remain null. Q1, the validation tasks and the Phase 2B plan are unchanged.

## Offline verification on 2027-01-01 UTC

Node `26.15.1` and npm `11.21.3`. Acorn `8.16.0` was available in the local npm cache. The following commands require cached packages.

```sh
npm ci --offline --ignore-scripts --no-audit --no-fund
node --test --test-skip-pattern '2A\.2 ' tests/*.test.js
npm run check
node tools/build.js drill domain
git diff --check
```

The reviewed input passed 89/89. The correction passed 89/89 separately and 96/96 including seven new tests. All 52 frozen input digests verified. The six historical dataset files and the older 2A freeze matched the reviewed input byte for byte. The archived 2A.1 freeze matches its original bytes. Each build pair matched all 11 files. Snapshot manifests bind the UTC day.

| SHA-256 subject | Digest |
| --- | --- |
| Production manifest | `771eb2a68f46265d6c9164bdf83463416bb5a654a36d44ef2afd66b520bbf0e5` |
| Isolated domain withdrawal manifest | `0e71801e632c16f8004ad2ef7de311e50108d5a881427371a216426ea88a1ef8` |
| Previous freeze | `80cfa27181a03bfa5d68334828e3dd357e46d4895d1f9fa4f23e3142dfdbd9a8` |
| Prospective freeze | `f38d8d7a659244e7ab5c4c1fbc982392318351ce30327bd080fb546ad6f19ab2` |
| Scoring suite | `0643d2ca2bc967a08649b63a15a2d7a70505594887a63b91da2f56807f80da05` |
| Detached fixture commitments | `84859fcc8054aca92d04788c7aa5a5fa3b4f3513d9bcfc2ede7adde0c8bb8dd4` |

The unchanged production authority leaves 500 drafts pending, zero approved or eligible and zero training bytes. The drill withdrew 400, retained 100 pending and projected zero. `node tools/custody.js` exits 1 as expected with no independent attestation. Sealed coverage stays 0/80.

## Exact delta against the reviewed tree

- Added `tools/lib/program.js`, `evaluations/fixtures/gates.json`, `evaluations/history/phase-2a-1-freeze.json` and `docs/phase-2a-2.md`.
- Updated `tools/lib/exclusion.js`, `tools/lib/measurement.js`, `tools/lib/metrics.js`, `tools/lib/snapshot.js`, `tests/authority.test.js` and `tests/measurement.test.js`.
- Updated `package.json`, `package-lock.json`, `evaluations/freeze.json`, `evaluations/measurement.md`, `datasets/authority/README.md` and `README.md`.
