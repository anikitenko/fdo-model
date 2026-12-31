# Independent distribution and rollback

The following is a future build and acceptance procedure. No artifact, release tag or installation command is available yet.

## Immutable chain

1. Assign independent semantic model versions. Use major for incompatible template or client contracts, minor for new adapted behavior or a base change with compatible interfaces, patch for compatible packaging corrections. Give each quantization and runtime package its own digest. Never replace bytes under a published version. Keep dataset, evaluation, SDK, knowledge, converter and runner versions separate.
2. Pin upstream repository and commit, weight shard hashes, tokenizer/config/template hashes, exact licenses and notices. Bind training code, environment, data manifest, adapter and evaluation digests. Merge the verified adapter into a fresh high-precision copy of its exact parent. Compare unmerged and merged reference outputs on a fixed diagnostic set. Stop on unexplained divergence.
3. Pin llama.cpp commit, compiler and build flags. Use `convert_hf_to_gguf.py` for the local high-precision export and `llama-quantize` once to Q4_K_M. Avoid requantizing a lossy file. Record commands, platform, sizes and SHA-256 for each intermediate. Rebuild on a clean machine and compare digests. Resolve nondeterminism before promising reproducibility. Check tokenizer IDs, stops, template, multilingual text and structured replies again. Qualify the actual bytes intended for users.
4. Prepare a local [Ollama import](https://docs.ollama.com/import) with a Modelfile referencing the GGUF and verified template/settings. Separately use [Docker Model Runner packaging](https://docs.docker.com/reference/cli/docker/model/package/) with local `--gguf`, `--license`, context size and tested Jinja template where needed. Keep the package local during acceptance. Verify each wrapper resolves to the same model content and expected template. Pin runtime versions and OCI digest independently.
5. Bundle checksums, authenticated manifest, attribution, change notices, [model card](../model-cards/TEMPLATE.md), evaluation report, install/uninstall and offline recovery instructions. Require independent rights and quality sign-off and separate publishing authorization. Phase 6 produces a private release candidate. Public release waits for packaged and hardware acceptance too.

## Future user journey to verify

Start with a clean machine, supported runtime and verified local files. Import with the runtime-specific recipe, list models and select the exact local identifier. Confirm the loopback server is healthy, then disconnect external networking. Try interactive chat and an independent API client. For Chat Completions, use the [route table](../docs/integration.md) and a request shaped like the following, replacing the placeholder with the returned ID.

```json
{"model":"<local-catalog-id>","messages":[{"role":"user","content":"Define a verifiable outcome for a library pickup desk."}],"stream":false}
```

Verify a completed assistant reply and then a streamed follow-up. Test chat without FDO installed. Next select the approved native local route in packaged FDO with no credentials, author and repair a plugin, cancel a request and check that nothing is applied late. Repeat with current and unavailable optional knowledge. Confirm no source checkout, hidden cloud model, telemetry dependency or remote fallback.

If discovery fails, check loopback binding, DMR TCP enablement, catalog path, tag and server version. For invalid formats, verify package digest, runtime support and template. If context is full, reduce optional history or use a qualified larger window. For memory pressure unload other models or use a documented smaller profile. Preserve mandatory context and host checks. Report unsupported combinations explicitly.

## Promotion and withdrawal

Record the approver, candidate and previous known-good digests, allowed runtimes, pack compatibility ranges, measured limits and rollback rehearsal. Publish only immutable cleared artifacts. Retain prior lawful versions and checksums. Never automatically switch a user's selected provider. Regressions, rights withdrawal, leaked data or host-boundary failures trigger quarantine and a withdrawal notice. Disable affected recommendations, remove access to invalid artifacts, offer a verified compatible prior version, invalidate stale caches, repeat health and negative controls, then rebuild and independently requalify before promotion. An old model must still use current installed evidence. If no safe version remains, stop serving and surface the reason.
