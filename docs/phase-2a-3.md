# Phase 2A.3 protected-program exclusion

Reviewed input tree `f36f82d3fe13afc735d1a873a38d44d705cc56ca` on base `8a72a93e0395d5434eafbec6d58c243100551840`. The change is limited to the [exclusion rules](../tools/lib/exclusion.js), [expression scanner](../tools/lib/program.js), six appended [authority regressions](../tests/authority.test.js), the freeze and its archive, and documentation.

## Reproduction and outcomes

The signed synthetic projection previously exported both `cedar` (renamed collection difference with spread operands) and `quartz` (literal destructured acknowledgement). In both, JavaScript could consume the period and the word “Example” as a property access. Both now receive hard exclusions. Only the unrelated English `quince` and Ukrainian `tulip` controls reach the isolated simulation's training file. No simulation key or decision enters production.

The matcher matrix checks 32 programs × 2 forms × 10 boundaries × 4 fields. Each cell compares one field with its own reference so another collision cannot hide a miss. Boundaries include plain endings, English and Ukrainian labels, a new sentence, comma, semicolon, newline, inline code, question mark and parenthetical note. The counts below describe comparisons, not training records.

| Protected comparisons | Hard exclusions | Review only | Missed entirely |
| --- | ---: | ---: | ---: |
| Reviewed literal | 864 | 368 | 48 |
| Reviewed renamed | 864 | 344 | 72 |
| Corrected literal | 1,280 | 0 | 0 |
| Corrected renamed | 1,280 | 0 | 0 |

**False negatives.** The reviewed matcher missed 120 comparisons outright and sent 712 more to review. The correction missed 0/2,560 and required no discretionary review for those copies. All 32 literal spans also stayed excluded after exhausting candidate starts.

**False positives.** Across 80 unrelated prose comparisons from two bilingual controls, the controller checks produced zero hard exclusions and zero review holds before and after. Seven longer expressions with changed behavior received review holds and zero hard matches. Four unresolved synthetic rows stayed quarantined despite signed source and row decisions. Those controls test conservative handling. The prose result cannot estimate a general false-positive rate.

**Human boundary.** Literal matching runs independently of extraction. Scoped syntax comparison and bounded token boundaries cover the tested variants. Other program-like submissions can require separate adjudication, including legitimate code. Reviewers must check lineage and behavior for refactors, translations, split fragments and unsupported syntax under the [authority rules](../datasets/authority/README.md). The checks cannot establish universal semantic equivalence or independent authorship.

## Independent offline reproduction

Use Node `26.15.1` and npm `11.21.3` with the lockfile packages already cached. Run from the corrected worktree, including untracked files.

```sh
node --version
npm --version
npm ci --offline --ignore-scripts --no-audit --no-fund
node --test --test-skip-pattern '2A\.3 ' tests/*.test.js
node --test --test-name-pattern '2A\.3 ' tests/authority.test.js
npm run check
node tools/build.js drill domain
git diff --check
```

The original 96 tests passed on both trees. The full check passed 102/102 and compared all 11 output hashes from two fresh builds. The isolated drill also compared 11/11, with 400 withdrawn, 100 pending and zero eligible. `node tools/custody.js` separately exits 1 as expected with no independent attestation. Production remains at 500 pending, 0 approved, 0 eligible, 0 training bytes and 0/80 sealed.

For a before-and-after check, run the six new tests with the appended test file in a disposable copy of the reviewed tree. The matrix emits counts for each form. Compare `evaluations/history/phase-2a-2-freeze.json` byte for byte with the reviewed `evaluations/freeze.json`. All 52 previous input hashes verified against that tree. The corrected freeze verifies 53 inputs, adding the archived freeze and changing only the two matcher hashes. All six historical dataset files, both older archived freezes, Q1 thresholds, measurement sources, synthetic gate commitments, authority registry and Phase 2B plan remained byte-identical.

| SHA-256 subject | Digest |
| --- | --- |
| Archived 2A.2 freeze | `f38d8d7a659244e7ab5c4c1fbc982392318351ce30327bd080fb546ad6f19ab2` |
| Current freeze | `29a3597233672b90ef4d28670341b3bead9e81a5eba21eac985bd914df2d5d8f` |
| Unchanged Q1-offline-v3.2 suite | `0643d2ca2bc967a08649b63a15a2d7a70505594887a63b91da2f56807f80da05` |
| Production manifest, 2027-01-01 UTC | `924aa32c81782df543d22d16abbd76dbc8e0854f6750c6122d272be17fb2b9ac` |
| Withdrawal manifest, same day | `b3b652117c8287776a8ca7d77ca72e4e6e6091dd094f9125fdb2636a14e9fef7` |

The manifest includes the UTC day. On another day compare the two builds from that day. These are offline data-integrity results only.
