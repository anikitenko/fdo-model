# Independent custody boundary

**0 independent cases, 0 approvals, 0 sealed.** The [allocation](allocation.json) commits only to 80 planned slots. It cannot establish content, correctness or custody. The [retained metadata list](retained.json) is empty.

## Work outside this repository

An independent author prepares a new [Q1](../README.md) panel in a separate controlled environment. No final prompts, tests, SDK payloads, answer keys or candidate responses belong in this workspace. A separate reviewer verifies semantic coverage, rights, exact contracts, discriminating checks, red-to-green evidence, negative controls, version isolation and contamination against all frozen development, validation and training inputs. The independent custodian records chain of custody, access history, adjudications, source and family commitments, audit results and the identity of the approver. Resolve overlaps or reject the affected panel before sealing it.

Use secret, panel-specific salts for commitments that could reveal material by guessing. Within one panel derive equal commitments for equivalent normalized prompts and repeated source, family and lineage identities. Use real externally reviewed identities for role commitments. Keep salts, detailed manifests and evidence under independent custody. The reviewer must verify that representations of the same role or family were not relabeled to satisfy quotas.

## Metadata-only preflight

The ordinary [custody command](../../tools/custody.js) takes **no stdin or panel path**. It refuses an absent or unreviewed commitment. For a future independent run, supply one authorized `custody/v3` metadata document in the custodian's ignored `.local/custody/<digest>.json`, encoded as canonical JSON without a trailing newline. The approved digest of those bytes must also be the sole entry in `retained.json` and the list must match its frozen digest. No change to this list is authorized by a successful coverage test.

- The closed envelope binds `allocationDigest`, `protocolDigest` (raw Q1 document), `caseDigest` (whole case set), `fixtureDigest`, `auditDigest`, `reviewDigest` and `isolationDigest`. Distinct opaque `author`, `reviewer` and `custodian` commitments identify the independent roles.
- Each of the 80 `slots` binds `caseDigest`, `promptDigest`, `familyDigest`, `lineageDigest`, `sourceDigest`, `oracleDigest`, `stratum`, `kind`, `language`, `group` and `assessment`. Language labels cover English and Ukrainian in each stratum. Planning requires each subtype once per `fdo` and `other` group. Other strata use a null group. Each plugin subgroup needs at least four family and lineage commitments.
- [Semantic coverage](../../tools/lib/panels.js) checks prescribed subtype totals, distinct prompt and case commitments, compatible assessment labels, protected behavior checks for coding, repair-specific checks and the presence of both evidence-block and abstention controls. The command returns only the attestation digest and counts on success. It can validate consistency of declared metadata only. No checksum or role label authenticates a person, proves a real execution, or establishes that the unseen content matches its declarations.

The previous raw-array receipt path is disabled. The independent authority remains responsible for a real seal, audit and authorization. Never consume a held-out case for tuning. Retire any exposed material before iterating.
