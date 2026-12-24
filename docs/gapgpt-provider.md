# GapGPT provider configuration

The server-side Chat Completions provider can be selected without changing the
other Manus Forge integrations.

## Environment variables

| Variable | Required | Default |
|---|---:|---|
| `AI_PROVIDER` | No | `forge` |
| `GAPGPT_API_BASE_URL` | No | `https://api.gapgpt.ir/v1` |
| `GAPGPT_API_KEY` | Yes when GapGPT is selected | unset |
| `GAPGPT_MODEL` | No | `gpt-6-luna` |

Set `AI_PROVIDER=gapgpt` only in the Preview/staging environment after
`GAPGPT_API_KEY` has been added as a server-side secret. Never use a
`VITE_*` variable for the key. Do not commit credentials or paste them into
source files, issues, or logs.

When `AI_PROVIDER=gapgpt`, all existing `invokeLLM` calls use the configured
GapGPT model even if an older caller still passes a Forge model ID. The
provider returns the model and token usage reported by the upstream response.
The Forge provider remains the default and is used when `AI_PROVIDER` is
unset or set to `forge`.

This switch applies only to the generic Chat Completions wrapper. Manus Forge
remains in place for storage, image generation, maps, notifications, voice,
and other platform services.

## Safe activation sequence

1. Add `GAPGPT_API_KEY` as a Preview/server secret (use a newly rotated key).
2. Set `AI_PROVIDER=gapgpt` in Preview only.
3. Run the provider routing tests and a single low-cost authenticated smoke test.
4. Verify the returned model ID and `usage.prompt_tokens`,
   `usage.completion_tokens`, and `usage.total_tokens`.
5. Do not switch Production until response-format compatibility and the
   weighted-credit reservation/settlement flow have passed their tests.

Rollback in Preview by setting `AI_PROVIDER=forge` or removing the variable.
