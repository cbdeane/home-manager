# GPT-Load provisioning — fleet migrated; cockpit provider available

Charles separately approved the canary-first14-seat rollout + cockpit provider
setup through the interactive deployment questionnaire. Configuration staging
is complete. Charles also separately approved up to14 additive private Native
recovery snapshots through the checkpoint questionnaire. The architecture
canary completed exact-session migration and a separately confirmed live reply.
The remaining13 then migrated one at a time through the same continuity,
selection and permission guards. Final verification2026-10-27T00:40:24Z confirmed
all14 original Pi conversations/history prefixes and new-provider readiness.
Exactly14 explicitly requested recovery snapshots were used. Eight seats had
normal new-provider responses recorded; planner was also actively running with
new-provider assistant evidence. Cockpit selection remains a user action.

## Verified reads/tests

- User privately captured a key using `store-gpt-load-key.py`. Secret bytes are
  consumed inside helpers, never returned to model tools, argv, environment,
  transcripts or logs. Directory0700/file0600, owner/type/link checks.
- `https://gpt-load.luhono.com/v1/models`: authenticated HTTP200,43 models;
  upstream `gpt-6.1-sol` is available. No model call or context in that check.
- Separately approved two synthetic `/v1/responses` requests: basic output5 tokens,
  streamed dummy function output18 tokens/12 events, both completed. Dummy
  function not executed; no private/project/agent context sent. Bound256 output
  tokens/request. No retries or configuration changes.
- All14 Luhono seats on `rig-control` use Pi and declare `openai/gpt-6.1-sol`.
  Installed Pi reports1.4.0. Each existing seat has its own agent directory; none
  has `models.json`. Cockpit `models.json` also absent. Credential destination
  below absent. Revalidate these preconditions before every write.
- Native Pi env is deny-by-default: arbitrary provider-key envs do not cross the
  managed runner boundary. Custom providers belong in each seat's models.json;
  merely exporting OPENAI_API_KEY or copying cockpit login is not a solution.
- Catalog metadata was read from Pi's public static OpenAI catalog, not auth:
  API openai-responses, reasoning true, text/image input, context272000,
  maxTokens128000 and explicit thinking-level/compatibility metadata. Catalog
  prices are estimates, not verification of GPT-Load's billing.

## Proposed configuration

Provider ID `gpt-load-openai`, API `openai-responses`, base URL
`https://gpt-load.luhono.com/v1`, bearer auth enabled, upstream model ID
`gpt-6.1-sol`. Reuse upstream catalog metadata rather than inventing capability,
context or token limits. Do not register untested Anthropic/Google transports as
working based only on the inventory. Gateway availability is not proof of every
upstream compatibility feature; fail closed on runtime incompatibility.

Local cockpit provider key reference points to its existing protected
`~/.local/state/pi-cockpit/provider-keys/gpt-load.key`. Never read it through a
model file tool or copy auth.json, settings, history or the cockpit profile.
A helper will transfer ONLY this API key over SSH stdin to work host
`rig-control:/home/char0/.openrig/credentials/gpt-load.key`, private0700 parent /
0600 file, current UID, no symlink/hardlink, atomic/exclusive creation and sync.
Models configuration contains only a fixed credential-reader command/path,
not literal key bytes. One shared work credential avoids14 independent copies;
all14 same-account seats are intentionally authorized to use it.

Create only the provider/model config at:
`/home/char0/.openrig/state/pi/<canonical-seat>/agent/models.json` on rig-control,
and `/home/char0/.config/pi-cockpit/models.json` locally. Files0600, atomic writes;
existing unexpected files/config/provider collisions stop rather than overwrite.
Do not touch any auth.json or unrelated provider/setting/permission/trust/policy.
No daemon restart, root config modification or topology change is required.

## Exact fleet scope

Rig `luhono`, ID `01M5RXBPHP0TYSXFBG2X517M2Q`, host `rig-control`:

- architecture-collaborator@luhono
- delivery-planning-planner@luhono
- agent-engineering-lead@luhono
- agent-engineering-implementer@luhono
- frontend-engineering-lead@luhono
- frontend-engineering-implementer@luhono
- independent-review-reviewer@luhono
- infrastructure-engineering-lead@luhono
- infrastructure-engineering-implementer@luhono
- knowledge-evidence-curator@luhono
- product-engineering-lead@luhono
- product-engineering-implementer@luhono
- quality-engineering-gatekeeper@luhono
- security-engineering-gatekeeper@luhono

## Approved activation scope and remaining gates

1. Test provisioning logic with synthetic keys/configs and revalidate all target
   metadata, current model/runtime and native exact-session continuation support.
2. Install the bounded credential/provider files above, keeping prior absence/
   hashes/paths/modes in a private metadata-only activation receipt. No key or
   conversation cache in that receipt. No real auth/profile copying.
3. From rig-control, permit at most two additional synthetic response checks,
   each max256 output tokens, no tools executed or private context. Offline Pi
   config/schema loading must also succeed; do not mistake HTTP success for a
   successful managed Pi model switch.
4. IMPORTANT SOURCE FINDING: Native's narrow restore reads `node.model` from
   the selected snapshot, not the newly edited live pin. Reusing an older
   snapshot can therefore restore the broken old provider. After each approved
   model pin, capture a separately approved private Native snapshot, verify its
   model plus exact old occupant/session policy/token, and pin that snapshot ID
   for resume. The additional checkpoint approval is now recorded. An automatic
   snapshot with the new pin is also usable after the same identity checks.

   Canary `architecture-collaborator@luhono` first, then remaining13 one at a
   time only if canary succeeds. Audited native seat model pin becomes
   `gpt-load-openai/gpt-6.1-sol`. Stop/resume only through supported Native
   lifecycle with the seat's exact saved Pi conversation. Preserve canonical
   names, queue obligations, histories, permissions and trust. No fresh/fork/
   rebuild fallback. Missing/ambiguous session identity, active tools or failed
   resume/provenance/model verification stops rollout and is reported honestly.
   Never use Codex-only `rig seat restart` on these Pi seats; managed Pi resume
   is through the Native restore path with an exact usable snapshot/session.
5. Verify native readiness/session identity and configured vs observed model,
   not pane lifecycle alone. Pi1.4.0 does not append a new model_change marker
   when an existing session receives an explicit CLI model override. Both actual
   installed binaries reproduce this offline: RPC current model is the new alias,
   original ID/prefix retained, historical marker unchanged. Verify selected
   model via the exact canonical Pi process's model/session/trust arguments plus
   fresh launch-scoped readiness; report actual new-provider assistant responses
   separately, never fabricate a model-change event. The architecture canary has
   an independently observed actual normal response (8 output tokens/no tools). Existing obligations can resume and generate billed
   traffic through GPT-Load, including their existing project/conversation data.
   This is not a new authorization to broaden the underlying project work or
   waive independent review. No new task dispatch, approval resolution or direct
   queue-state editing is part of provider migration.
6. For cockpit, add provider availability only. User explicitly selects it via
   `/model` afterward; do not silently reroute the current private conversation
   or change other profile/model defaults. Selecting it may send the private
   conversation context to GPT-Load and upstream. No private cockpit history is
   sent to the rig at any stage.

## Rollback / honest limitations

Preserve Native history/queue/approval evidence. Roll back only changed provider
files/model pins via approved lifecycle, not by restoring an old database.
Old OpenAI OAuth is already invalid; reverting the pin does not restore a healthy
provider. A partial resume remains partial, not claimed untouched or successful.
Do not erase a key/provider config while a migrated process still needs it; halt
and obtain exact recovery approval if rollback needs further lifecycle changes.
A shared API key means shared spend/rotation; same-UID isolation is not a hard
secret boundary. No guarantee about all43 models or upstream availability.
