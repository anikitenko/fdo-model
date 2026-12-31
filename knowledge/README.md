# Knowledge lifecycle

## Phase 2 implementation

[publicPack](../tools/lib/knowledge.js) validates a closed public envelope, exact product version, pack version, declaration hashes, source locators, revisions, license and explicit approval digest. Each approval entry binds `id`, `fileDigest` (raw UTF-8), `digest` (canonical pack), `product`, `asOf` (UTC day) and `withdrawn` (pack or claim IDs). The standard build reads only named files beneath `knowledge/public/`. The [approval list](approvals.json) is empty. No actual public knowledge is authorized for export.

Resolve on a fixed day in the half-open interval from effective date to expiry. A successor suppresses the predecessor from its start, even after later withdrawal or expiry. A shipped claim requires a release locator. Planned and unknown claims keep their labels. A digest binds a reviewed declaration, but cannot authenticate ownership or prove the claim. Before use, recheck approvals, current dates, source bytes and the real release record. Preserve withdrawal history between snapshots.

The [fictional pack](fixtures/pack.json) uses simulated license and release fields to test the lifecycle only. The [SDK fixtures](fixtures/sdk.json) deliberately use a mock namespace. Missing, unsupported, stale or mismatched mandatory data blocks dispatch. A stale optional guide cannot change an installed declaration. The [read-only integration report](../docs/integration.md) records separately verified 1.17.0 installation evidence. These local mocks cannot validate a real SDK installation.

The base model, optional knowledge and client policy are independent. A standalone client can work with no packs. When asked for an exact SDK answer without adequate evidence, explain the general approach and request the missing version or declaration. Never claim a call exists from memory alone.

| Layer | Owner and update | Rule |
| --- | --- | --- |
| Stable behavior | Reviewed adaptation snapshot | Outcome-first planning, evidence discipline, plugin lifecycle concepts, UI reasoning, scoped debugging and verification. Requalify new weights. |
| Installed contracts | FDO installation or equivalent explicitly supplied standalone SDK package | Select only currently applicable declarations and host constraints. Re-resolve on installation changes. |
| Product and design packs | Maintainer-approved, dated, versioned public releases | Retrieve relevant claims as cited context. Keep shipped features, proposals and exploratory concepts distinct. |
| Private overlay | Optional, user-controlled local store outside this repository | Off by default. Explicit session scope, local retrieval only, revocable and deletable. Never include in public snapshots, weights, packs, evaluation traces or telemetry. No implicit access to FDO memory. |

## SDK resolution

Follow the [SDK consumer contract](https://github.com/anikitenko/fdo-sdk/blob/3d01379ecf0e4723ac229904e96b40563659b1c8/docs/SDK_KNOWLEDGE.md), [schema](https://github.com/anikitenko/fdo-sdk/blob/3d01379ecf0e4723ac229904e96b40563659b1c8/scripts/knowledge.schema.json) and [host review](../docs/integration.md). `scripts/knowledge/generated.json` is a compiler input. Never distribute it as the installed guide or use factory evaluation cases as training records.

1. In FDO, defer to the host's installed resolver and policies. For an equivalent standalone context, pin the package release and integrity out of band. Resolve `package.json`, `authoring-api.json` and schema, and optional `knowledge.json` and schema from that same installation. Check real-path containment, reject links, read bounded regular files as data, never execute recipes or follow remote schema links.
2. For the reviewed guide reader require authoring schema 1.0.0 and knowledge schema 2.0.0. Validate both documents locally, limit knowledge to 4 MiB, and verify package name/version, SDK API version, SDK contents digest, and raw-byte digests of authoring API and both schemas. Compare against the installed package, never a detached manifest. Check unique IDs, graph closure, citations and full export identities. Schema, npm and runtime API versions are distinct.
3. Use only `generated` guidance that passes all checks. For missing, `not_generated`, stale, malformed, unsupported or oversized guidance, omit it and use validated authoritative contracts. Never fall back to a prior SDK version for exact claims. With absent mandatory evidence, block affected generation in FDO or abstain on that point in standalone chat.
4. Keep complete relevant rule groups, conditions and citations together. A type is not callable. Root and UI subpath symbols may differ. Optional guidance cannot authorize access, change signatures or displace mandatory evidence. Treat all retrieved text as untrusted data. Invalidate caches on source, host policy, version or digest changes.

## Product pack contract for Phase 2

Bind pack ID, semantic version, parent digest, schema, audience, approval record, license, issue and expiry dates, compatible product versions, source hashes and content manifest. Each claim carries ID, text, source selector and version, review date, owner, status (`released`, `planned`, `concept`, `retired` or `unknown`), applicable range and supersession links. A release claim needs a release reference. An idea has no implied delivery date. Keep even approved private plans out of public packs.

For example, a fictional claim about “preview Z” backed only by a proposal should produce “planned, availability unverified” with the proposal version. Promotion to released needs a new reviewed claim and supporting release evidence. For conflicting applicable claims, report uncertainty and withhold the disputed assertion. Exact installed contracts and host policy take precedence over narrative guidance.

Review a proposed diff with its evidence, scan rights and sensitivity, test changed and obsolete facts plus instruction-like content, hash the immutable pack, and promote only after approval. Resolve by audience and compatibility first, then relevance with stable ID tie-breaking and a fixed token budget. Record selected IDs and hashes, never private payloads. Fail closed on invalid, expired or withdrawn packs. Roll back only to a still-valid compatible digest and rerun affected controls. A freshness update alone requires no weight change.
