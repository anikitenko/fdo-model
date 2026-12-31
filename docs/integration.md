# Contract review · local inference and FDO

This is a static comparison. “Documented” means endpoints or file formats exist. “Required” describes a future executable check. No row has passed a live interoperability test.

## Reviewed boundaries

[PR #158](https://github.com/anikitenko/fdo/pull/158) merged on 2026-12-31 at 12:26 UTC. The local main ref still pointed to the Phase 1 revision. This review uses [GitHub main 4f2394e](https://github.com/anikitenko/fdo/tree/4f2394e120bd9ba6d44cc34cf63aea0508de6cf9). The remote package manifest and lock entry both pin SDK 1.17.0. Compared the merged reader, evidence, profile and Ollama adapter Git blob identities with the corresponding local committed files. Examined package bytes separately without executing sibling code.

### Installed and staged SDK identity

Read both FDO paths relative to the application root, **node_modules/@anikitenko/fdo-sdk** and **dist/main/node_modules/@anikitenko/fdo-sdk**. Each package, authoring API and generated guide reported version 1.17.0, SDK API 1.2.0. The guide had 218 concepts, 25 rules, 4 recipes and 265 sources. Both copies produced the same values below, consistent with the [merged release anchors](https://github.com/anikitenko/fdo/blob/4f2394e120bd9ba6d44cc34cf63aea0508de6cf9/src/utils/sdk/sdkKnowledgeContract.js).

| SHA-256 input | Installed and staged |
| --- | --- |
| SDK contents, 80 paths | f55980a3c4798229afc200732fe0b76003a52eb9faed5272866054b49d8cf471 |
| Authoring API | 6d8d979f6ab07c696ddb94feda8c13352e629210378e8ac22ceae2219cb21350 |
| Authoring schema | d2cdfc2bb4e5899f6bfbfd4cf013eda7fc4c5f498d0323c3047aed4e4bbf9266 |
| Knowledge | 874581fd3c18a1b2b30f079f749203c482e94c24afb83d3d4837c83f3308fae4 |
| Knowledge schema | 0a2c0719abc089a7a53178f2c0b1f0aad21f758c584e51ce14ae4f132554d10b |
| Public receipt | 9b400e28c5863bfe68a206a08de7629ae41311bbdbea146787912476fe1c3e48 |

For each root, hash original contract bytes. Recompute contents in sorted path order over package.json and dist JS, CJS, MJS and declaration files using path, NUL, lowercase file hash and LF. Recompute the public receipt over snapshot fields minus its own hash plus sources, and the ordered decision digest over candidate and accepted claim hashes. Both matched independently in each root. This checks identity only. A staged directory is no proof of a shipped binary or full host acceptance. Exclude the separate SDK checkout's historical 1.16.1 build from this evidence.

## Compatibility matrix

| Client and route | Published surface | Adapter requirements and disposition |
| --- | --- | --- |
| Standalone Ollama | [GGUF import](https://docs.ollama.com/import) via Modelfile. [Native chat](https://docs.ollama.com/api/chat) on loopback port 11434. [OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility) at `/v1`. | Verify local tag, multi-turn role boundaries, stop tokens and streaming with an independent client. No tool execution or retrieval needed for basic chat. |
| Standalone Docker Model Runner (DMR) | [Local GGUF package](https://docs.docker.com/reference/cli/docker/model/package/) with llama.cpp. [REST API](https://docs.docker.com/ai/model-runner/api-reference/) via enabled host TCP on loopback port 12434, `/engines/v1/models` and `/engines/v1/chat/completions`. | Use the exact catalog identifier including namespace and tag. DMR documents JSON object mode and model-dependent functions. A strict JSON Schema guarantee is unconfirmed. Test plain and streamed replies independently. |
| FDO → Ollama native | Provider `ollama`, compatibility explicitly off, `http://127.0.0.1:11434`, no key. | Primary local-only candidate. GET `/api/tags` needs `models[].name`. POST `/api/show` needs `capabilities` containing `completion`. POST `/api/chat` must yield text, optional tool calls, `done` and a recognized `done_reason`. Test `format` with [structured outputs](https://docs.ollama.com/capabilities/structured-outputs), `think` when supported, `num_ctx` and `num_predict`. |
| FDO → DMR Ollama-compatible surface | Same provider, compatibility off, `http://127.0.0.1:12434`. DMR explicitly documents the three native paths. | **Blocked for the reviewed sources.** Native discovery lacks required completion metadata. Chat schema and termination semantics also differ. Preserve the host rejection. |
| FDO → either server via chat compatibility | Provider `ollama` with compatibility on. Use `http://127.0.0.1:11434/v1` or `http://127.0.0.1:12434/engines/v1`. | Protocol comparison only for local-only qualification. The adapter preserves the prefix and requires `data[].id` from `models`, then Chat Completions. The Gateway **excludes compatible mode and /v1 paths from local-only routing**, even on loopback. Require refusal where that policy applies. |

See [provider sources](https://github.com/anikitenko/fdo/tree/4f2394e120bd9ba6d44cc34cf63aea0508de6cf9/src/utils/ai/providers) (`README.md`, `ollamaProvider.cjs`, `ollama.js`, `openai.js`, `aiProviderClient.js` and `messages.js`), [providerProfile.js](https://github.com/anikitenko/fdo/blob/4f2394e120bd9ba6d44cc34cf63aea0508de6cf9/src/utils/ai/gateway/providerProfile.js) and adjacent `providerRoute.js`. New Ollama configurations default to compatible mode. Select native explicitly. The profile also excludes cloud tags and remote metadata. Check the actual local artifact and block outbound access independently.

In compatibility mode the adapter forces Chat Completions, strips placeholder authorization on keyless requests, and may send `max_tokens`, `stream_options.include_usage`, tools and `response_format.type=json_schema` with strict mode. Context is configured on the server. Verify streamed deltas, indexed tool argument reconstruction, finish reason and trailing usage. Native thinking controls do not travel this path. In either mode, a length stop, missing terminal reason, invalid arguments or reasoning-only answer cannot count as a completed proposal. Test keyless discovery and actual request headers. Do not substitute the default OpenAI Responses path. Image input is outside the text profile.

### Docker contract mismatch

At Docker Model Runner [10b3111](https://github.com/docker/model-runner/tree/10b3111405f41c0ee830cec5864942123cd5712f), compare the following against FDO's [native discovery](https://github.com/anikitenko/fdo/blob/4f2394e120bd9ba6d44cc34cf63aea0508de6cf9/src/utils/ai/providers/ollamaProvider.cjs#L108-L119) and [completion checks](https://github.com/anikitenko/fdo/blob/4f2394e120bd9ba6d44cc34cf63aea0508de6cf9/src/utils/ai/providers/messages.js).

1. Docker's [ShowResponse and ChatRequest](https://github.com/docker/model-runner/blob/10b3111405f41c0ee830cec5864942123cd5712f/pkg/ollama/api.go#L70-L89) omit `capabilities` and the native top-level `format` respectively. The [handler](https://github.com/docker/model-runner/blob/10b3111405f41c0ee830cec5864942123cd5712f/pkg/ollama/http_handler.go#L341-L394) returns model details and forwards chat messages, tools and selected options. A model name in the list is insufficient for FDO inspection. A schema sent as `format` cannot be relied on here.
2. The [streaming terminal event](https://github.com/docker/model-runner/blob/10b3111405f41c0ee830cec5864942123cd5712f/pkg/ollama/http_handler.go#L1033-L1045) and [non-streaming response](https://github.com/docker/model-runner/blob/10b3111405f41c0ee830cec5864942123cd5712f/pkg/ollama/http_handler.go#L1252-L1263) set `done` without populating `done_reason`. FDO requires an accepted reason. Treat this as an adapter incompatibility even if the text looks correct.

Recheck the exact runtime build during Phase 3. Continue standalone DMR qualification and native Ollama trials independently. Block claims of packaged local-only DMR support and dual-runtime release until an independently supported route passes. Never fake capability metadata, synthesize a success reason, disable local-only policy or change FDO to make the test pass.

## From intent to checked changes

1. Follow [Gateway flow](https://github.com/anikitenko/fdo/blob/4f2394e120bd9ba6d44cc34cf63aea0508de6cf9/docs/ai-gateway.md) and `docs/AI_CODING_AGENT.md`. Freeze workspace, approved paths, goal, evidence selection, destination and acceptance tests. Mask secrets and isolate task ownership. No automatic referral to an external provider.
2. `src/utils/sdk/installedAuthoringContracts.js` and `installedSdkKnowledge.js` load installed authoring, DOM, component and preview contracts. `src/utils/ai/generation/codingEvidence.js` resolves exact declaration spans and bindings. `gateway/codingAdmission.js` checks the envelope, schema and output reserve using a byte budget. Keep required blocks intact on every attempt. Missing or oversized required evidence must block dispatch. The merged reader admits reviewed schema 2.0.0 guidance only after authoritative contracts. Selection keeps complete groups within the residual budget and rejects stale or unsupported guides.
3. `generation/codingWorkspaceGeneration.js` selects staged generation for repair paths or eligible checkpointable workspaces. Validate the manifest, then the path-constrained file response (e.g. `{"path":"/index.ts","lines":["..."]}` with individual physical lines). A normal non-CSS step can reserve 6,144 tokens. A small chat window may admit no useful workspace step. Preserve the actual host reservation. Never silently replace the user's tests.
4. `gateway/responseProtocol.js` converts complete replies against captured source. Ignore previews and superseded attempts. Decisions and scope expansion pause for the developer. File events are proposals. `src/components/editor/utils/validateAiWorkspaceCandidate.js` checks candidate files, imports, calls, options, dependencies, publishing and deployment constraints, types, build, tests, interactions and acceptance as applicable. Recheck the revision and approval before application. Report skipped checks. Signing and publication are outside the task.
5. Exercise [repair review](https://github.com/anikitenko/fdo/blob/4f2394e120bd9ba6d44cc34cf63aea0508de6cf9/docs/PLUGIN_FACTORY_REPAIR.md). Reproduce a failure, confirm a scoped brief, preserve protected assertions and verify the fix independently. Re-review changed evidence or routing. `gateway/recoveryBudget.js` shares task limits across retries and resumes. Guarded repairs can charge initial dispatches too. Record effective limits, attempts, local corrections and checkpoints. Cancellation, exhausted budget or stale authorization must stop unsafe continuation. An approved fallback needs an eligible destination and fresh authority.

Use `tests/unit/ollama-provider.test.js`, `coding-ollama-stream.test.js`, `provider-structured-output.test.js`, `ai-provider-route.test.js` and `docs/PLUGIN_FACTORY_ACCEPTANCE.md` as test-design references. Existing simulated providers cannot establish packaged model acceptance. No FDO changes are proposed here.
