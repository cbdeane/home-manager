# GPT-Load configuration-stage evidence

## Implemented / installed

- `provision-gpt-load.py` transfers only the dedicated API key over constrained
  SSH stdin to rig-control. It never puts bytes in argv/environment/output.
- Work secret `/home/char0/.openrig/credentials/gpt-load.key`:0600, directory0700.
-14 newly created seat `agent/models.json` files0600; one public model descriptor
  and a fixed key-reader command, not literal credentials. Owner/real-path/
  ancestor checks and exclusive atomic publication prevent silent replacement.
- Cockpit `~/.config/pi-cockpit/models.json`0600 similarly references its existing
  protected credential. Current model/defaults/history/auth unchanged.
- Work receipt `.openrig/backups/gpt-load-provider-v1/receipt.json`: metadata
  only,0600. No credential hash/bytes or conversation content in that receipt.
- Existing Native home0700 remains the access boundary for existing0775 seat
  directories. Their modes were not changed. Existing cockpit config root0755
  is owned/non-symlink/non-other-writable and remains0755; key parents stay0700.
- Provider `gpt-load-openai`, `openai-responses`,
  `https://gpt-load.luhono.com/v1`, upstream `gpt-6.1-sol`.

## Tests / actual checks

-21 synthetic provisioning/metadata verification tests passed, including mode,
  wrong-owner, symlink, existing-key/config/receipt refusal, no-overwrite atomic
  publication, partial failure, metadata-only key verification and profile drift.
- Actual Pi1.4.0 on both hosts loaded this model in isolated temporary profiles,
  zero messages, no tools/extensions/context/project trust/network.
- Actual installed credential references passed isolated Pi `auth check` on both
  hosts. No `--credentials` or credential-print command was used. Only public
  model metadata plus the key-reader reference is copied to these test profiles;
  no actual auth.json/profile/history/key bytes are copied there.
- All14 installed work profiles verified identical, owner-correct0600/single-link;
  credential metadata verified0600/private ancestor. Cockpit profile likewise.
- Authenticated GET inventory from cockpit:43 models, current upstream ID found.
- Exactly2 separately approved local synthetic Responses POSTs passed:
  basic output5 tokens, streamed strict dummy function18 tokens/12 events.
- Exactly2 separately approved work-origin synthetic Responses POSTs passed:
  basic output5 tokens, streamed strict dummy function18 tokens/12 events.
- Each POST capped256 output tokens, store:false, no redirects/proxies/retries,
  bounded responses, no private/project/agent context and no function execution.
- API inventory and these tests do not certify all43 models, billing, every
  compatibility feature or successful real managed-seat work.

## Canary — exact-session migration and live response verified

-22 synthetic migration guards passed: Native pin→fresh snapshot→stop→exact
  resume ordering, old runtime vs new future pin distinction, active tools/TCP/
  process/identity/history/permission/sibling drift, no fresh fallback/retry,
  snapshot policy/token/occupant/model guards and exact immutable rig identity.
- Actual read-only architecture-collaborator@luhono preflight passed: original
  Pi header/session ID, exact snapshot token and resume_if_possible policy;
  completed last assistant turn, no outstanding tool calls, only bash/node/pi
  process tree, no established TCP sockets and stable history/process samples.
- Native hook activity remains stale/unknown. It is NOT re-labelled idle;
  independent positive process/history/connection checks underlie the preflight.
- Native modelObservation was unknown before any new response; do not substitute
  lifecycle running for model-work success. Selected provider and observed new
  assistant response are different facts, both reported explicitly.
- Source inspection: narrow Native restore takes the saved snapshot model.
  Charles separately approved up to14 additive private Native recovery snapshots.
- Canary pin→fresh snapshot→Native stop→exact-session resume completed. Snapshot
  `01M5XBASX73JKY5A9J8PWFAVT8`; one of14 approved snapshots used. Initial final
  check halted on `new_model_not_recorded`; no other seat was changed at that time.
- Pi1.4.0 `dist/core/sdk.js` initializes model_change only for NEW sessions, not
  existing-session CLI overrides. Actual isolated offline restored-session RPC
  probes on BOTH installed binaries show the new selected provider/model with
  original ID/prefix preserved while the old model_change marker remains. No
  generation/network/key or real conversation used in these regression probes.
- Corrected verification compares this canonical managed Pi child's fixed
  model/session/trust argv internally, plus fresh launch-scoped readiness and
  original history/identity/permissions. No raw argv/environment/credentials
  emitted. It separately reports actual new-provider assistant messages.
- An additional exact-destination/message informational diagnostic was separately
  interactively confirmed and sent to architecture-collaborator@luhono. The send
  tool returned rendered-unconfirmed with stale prior-generation telemetry, NOT
  delivery/approval evidence. Subsequent native session records independently
  confirmed the exact requested GPT-Load ready reply, new provider/model/API,
  normal stop,8 output tokens, zero tool calls. No forged sender/approval claim
  was made or acted on; no further model-generation probe is implicitly allowed.
- Followup verification2026-10-27T00:29:23Z: original Pi conversation, entire old
  history prefix and effective/resource-trust permissions preserved; new runner
  ready, correct explicit model argument, other13 pins/lifecycle unchanged.
  Original halted activation receipt remains intact; separate0600 metadata file
  `verification-architecture-collaborator@luhono.json` records the positive
  followup. No lifecycle retry, database restore, queue edit or fresh fallback.
- Refocusing script reports topology/work TRACE GAP because this private cockpit
  is not an assigned rig seat/work node. No parent/seat/context was fabricated;
  the approved explicit deployment plan and Native source are the scope anchors.

## Preserved failures and corrections

1. Initial static catalog import attempted removed `getModel` export. Corrected
   to the public static OPENAI_MODELS catalog; no credential/runtime initialized.
2. Initial provisioning fixture expected0755 after mkdir under077 umask; actual
   mode was0700. Corrected fixture chmod and retested rather than weakening guard.
3. First real apply refused the existing cockpit root0755 BEFORE credential read,
   transfer or any configuration write. Configuration root is not a secret
   directory: now require owner/no symlink/no other-write, preserve0755 and create
   models0600. New tests distinguish safe0755 vs unsafe0775 config roots.
   Actual key directories still require0700; later approved apply passed.
4. First read-only migration preflight failed closed because `rig ps --rig` filters
   by NAME, whereas launch accepts an ID. Corrected filter to luhono, explicitly
   verified immutable rig ID and Pi runtime for every row, added regression tests.
   Subsequent actual read-only preflight passed. No lifecycle/model mutation.
5. Native snapshot creation CLI has no --json flag. Approved helper parses only
   its fixed snapshot-ID receipt then verifies the exact Native record; never
   emits raw snapshots/errors/session text. Canary snapshot successfully created.
6. Initial post-resume guard incorrectly required a new model_change marker.
   Halted after Native resume, preserved receipt and other13 seats, diagnosed
   against exact installed source and both actual binaries, then obtained the
   additional live diagnostic confirmation. No rerun was used to erase the
   historical halted result.22 migration tests now cover explicit selection vs
   historical marker vs actual assistant response, wrong/duplicate/unsafe argv,
   real-response evidence and absence of a fictitious new marker.

## Fleet completion

- Remaining13 completed sequentially without additional messages/probes/retries.
  Each audited Native pin→fresh recovery snapshot→stop→exact-session resume
  verified original Pi UUID/file/history prefix, fresh runner readiness, explicit
  selected model/session/resource-trust args, unchanged effective permissions,
  and unchanged sibling pins/lifecycle for that step.
- Final verification2026-10-27T00:40:24Z:14/14 provider-ready,14/14 original
  conversations and old history prefixes preserved. Exactly14 explicitly
  requested recovery snapshots used. No daemon restart or direct queue edit.
- Final private0600 metadata receipt:
  `rig-control:/home/char0/.openrig/backups/gpt-load-provider-v1/fleet-verification.json`.
  Initial canary halted receipt and separate positive followup remain intact.
- At that snapshot,8 seats had completed normal new-provider responses (including
  Agent Engineering lead); planner additionally had new-provider assistant
  evidence and a fresh running activity signal. Five remaining seats had no new
  assistant response observed yet, so do NOT label all14 actively working. All14
  exact current process selections and launch-scoped readiness were verified.
- Both-host credential/config re-verification passed after rollout, including
  all14 identical work model configs0600, private credential metadata and
  isolated Pi auth readiness. Verifier emits only safe metadata; the SDK consumes
  credential-reader output internally, never through model/tool output.
- Default recovery also checked, not merely explicit manual snapshots:
  auto-periodic `01M5XCXP3CJ5PY7RQCSHQSP5A0`, captured2026-10-27 00:42:18,
  verified00:46:07Z, contains all14 new provider model pins and all14 exact
  current Pi session-file tokens with resume policies. No fifteenth explicit
  snapshot was created. Separate private0600 metadata receipt
  `default-recovery-verification.json` preserves this check.
- Use Native continuation with its audited pin/new checkpoint. A standalone Pi
  resume without an explicit model could still restore the historical old
  model_change choice; do not fabricate session entries to hide this limitation.
- Selected read-only queue metadata after provider repair:
  - authorization-origin `qitem-20261025193007-18e7db14`:done/terminal,
    destination Agent Engineering lead, updated2026-10-27T00:37:09.939Z;
  - recovery `qitem-recovery-c565a1fa798a5f58`:done/terminal,
    destination planner, updated2026-10-27T00:37:18.646Z.
  These are observed work-state changes by the existing system/workers, not
  cockpit queue edits or a new grant of project/release authority. The historical
  review item `qitem-20261025192755-d9931b7a` was already done sinceOct25; its
  terminal state is NOT proof a separate current engineering/release gate passed.
  Existing exclusions and independent/exact-head review requirements remain.
- First metadata-only queue read selected wrong legacy field names and established
  no state facts; corrected to Native QueueItem state/destinationSession/tsUpdated
  and pickup metadata before reporting the observations above. No bodies exposed.

## Cockpit selection

Provider availability is installed, but this private conversation/defaults were
not switched. `/model` reloads models.json itself (a full `/reload` is not needed);
select `gpt-load-openai/gpt-6.1-sol`. That explicit selection may route the private
conversation context through GPT-Load and upstream. Save a default only if the
user independently chooses to do so. No private cockpit context was sent to rig.
