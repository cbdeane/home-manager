# Private OpenRig cockpit board

**Setup now installed/enrolled after exact confirmation:** see `CUTOVER-RECEIPT.md`. Native Node24.22.1/capabilities and installed client read-only handshake verify the scoped software connector; all14 running seats preserved. Local pins/three links active on disk, but this session was NOT reloaded: open a fresh cockpit/Pi profile session for new tools/policy. No question/signature/decision performed. Experimental qualification and separate exact Confirm for every decision remain.

## Recommended choices + native external answers — local candidate only

See `ANSWER-PATH.md` and the paired Native `docs/reference/cockpit-answer.md`. The candidate adds requester-authored or explicitly prepared cockpit **Recommended** options, a final **Type a response…**, separate exact Review/Details/Confirm, and a distinct default-disabled native `answer` contract for direct human requests. Preparing/selecting a choice does not submit anything. Delivery-recovery alerts are not separate questions. New package, additive migration119, separate requester scope/public pins and monitor/plan activation still need an exact deployment proposal and approval. Existing gate `resolve` owners/keys/pins are unchanged. No live external answer or enrollment change has occurred.

The activation paragraphs below describe the prior shipped UI, not activation of this new candidate.

## Question Reply action — activated locally; reload required

See `REPLY-UI.md`. `/openrig questions` and `/openrig inspect ID` now offer **Reply… / Close**. Reply opens free-form drafting, then the existing separate exact-review/Confirm flow; it is not itself approval or submission. `/openrig reply ID` is the clearer command name; `/openrig approve ID` remains an alias. The candidate passes47 Nix tests. Charles separately approved and completed the exact local monitor-link activation. Run `/reload` to load it. It does not widen enrollment scope or alter Native, provider configuration or queue state. No question was signed or resolved during activation.

## Compact + Dracula update — activated locally; reload required

See `COMPACT-UI.md`: compact colored40-column sidebar, brief expandable tool results, Review/Details split retaining the complete confirmation gate, and an explicit Dracula palette throughout the Pi cockpit. Candidate passes43 Nix cases,18+18 native protocol cases and an actual isolated Dracula/typed-answer/receipt smoke. Charles separately approved and completed the exact local monitor/theme links and settings.theme-only activation; all other settings were verified preserved. Run `/reload`. Desktop/application themes remain untouched.

## Prior readable review update — separately activated

See `REVIEW-UI.md`: bordered source/answer review, **Use proposed / Type or edit / Cancel**, a separate immutable exact-decision Confirm, and a leading-hyphen receipt-ID argument-boundary fix. Final candidate passes36 Nix cases,18 protocol cases for each positive/zero revision fixture and an isolated real-Pi typed-answer/native-receipt smoke. Charles separately approved the exact local link activation, now completed; run `/reload` to load it. No live signature/decision occurred during that UI activation. The selected request was subsequently separately confirmed at21:32:47.804Z, action `01M5X22NT06VANSN4D132200R2`; receipt verified. Commit is not owner pickup. Earlier setup-status paragraphs below are historical and superseded by `CUTOVER-RECEIPT.md` and `REVISION-ZERO-FIX.md`.

## Implemented scope

A private read-only board for the existing `luhono` rig on `rig-control`, without joining it, starting a seat, changing topology or injecting messages. Polling never writes queue state. A separate, explicitly enrolled software-key approval path is installed, with capabilities/pins and exact interactive confirmation required for every decision. Host, rig ID, executable paths and the fourteen permitted seats are fixed in code/Nix. It does not export cockpit history, memory, credentials, contacts or unrelated context.

- `/openrig` or `/openrig show`: show a passive right-side **overlay** on terminals at least 120 columns wide. It does not reserve transcript width; `/openrig hide` removes it. A below-editor status widget remains available at narrow widths.
- `/openrig questions`: choose a human request and read its complete source fields, owner, update time, snapshot fingerprint and direct queue dependents. **Reply…** opens drafting; **Close** only closes the viewer. The installed visibility update also lists scoped pending direct external decisions and failed deliveries; unsupported paths stay view-only. The candidate's new external answer path requires its own separately enabled native protocol and scope; no routing shape is guessed.
- `/openrig inspect QITEM_ID`: inspect one current human-blocked request. It fails if ID, owner, state or timestamp differs from the listing. The view is an observed snapshot, not a live authorization capability.
- `/openrig fleet`: all fourteen seats, their lifecycle, activity/freshness and queue counts. A running session is not evidence of active work.
- `/openrig work`: bounded active queue with owners and blockers.
- `/openrig session CANONICAL_SEAT`: one bounded terminal snapshot, only on demand. This is untrusted terminal output, not human approval evidence.
- `/openrig refresh`: immediate read-only refresh. Normal polling is once per 30 seconds, coalesced, with timeouts and last-good data visibly marked stale on failure.
- `/openrig desktop on|off`: opt into desktop notifications **for this session**. Pi notifications are enabled by default. No standalone systemd service is installed; the watcher stops on session shutdown/reload. Notifications contain only queue ID, owner and an inspection hint, never the question body.

Read-only model tools `openrig_human_requests` and `openrig_status` are available when explicitly requested. Automatic UI refreshes use neither model calls nor conversation/session entries. Questions and status live only in the extension's transient UI state. Terminal snapshots are not automatically polled or cached.

The listing deliberately errors if the all-rig bounded CLI result reaches 101 rows; no silent truncation is presented as completeness. Topology changes, wrong rig IDs, duplicate IDs/seats, unexpected response shapes, invalid timestamps, invalid UTF-8, excessive output and failed commands fail closed. Other rigs are filtered from the queue view; the scope of observed owners is checked against the canonical local fleet. Remote CLI compatibility is pinned to the inspected OpenRig 0.6.14 contracts.

## Approval candidate: enroll once, then confirm exact decisions

See `VALIDATION.md` for complete equipped suite/clean install/runtime/maintenance evidence and `DEPLOYMENT-PROPOSAL.md` for the separately **approved/completed inert staging**, later unapproved cutover/enrollment and rollback. Staged OpenRig-only Node24.22.1 passes actual-host UID1000 in-memory addon checks; current running24.11.1 failures are not passing gates. No active launcher/profile/Native lifecycle/enrollment/decision changed.

**Historical default-disabled investigation:** original Native0.6.14 lacked identity/CAS guarantees; see `APPROVAL-PATH.md`. Separately approved Stage2 installed/enrolled the experimental connector and the later revision-zero client fix; see `CUTOVER-RECEIPT.md` and `REVISION-ZERO-FIX.md`. This never pre-approves a queue decision.

Local candidate source now implements `approval.ts` (protocol/confirmation/receipt coordinator) and `approval-io.ts` (dedicated key handling, private metadata, fixed SSH/stdin transport). The paired native checkout is `/home/char0/projects/openrig-approval-path`; its `LOCAL-HUMAN-APPROVAL.md` records implementation, tests and deployment gaps. Source is not an installation.

- One-time explicit dedicated public-key enrollment, not a password for every decision. A software key proves the authorized cockpit. `cockpit-confirmed:v1` records the connector's attestation of interactive confirmation, **not independent human-presence proof**.
- Source tool `openrig_resolve_human_request`, viewer **Reply…**, or `/openrig reply ID` (legacy alias `/openrig approve ID`) requires matching public pins, actual native capabilities, registered human/key binding, exact canonical owner/rig and a TUI. Plan mode/no UI/cancellation/abort fails closed.
- Full native question, owner, revision/digest, signer identity and exact immutable decision are shown before Confirm. Enter is disabled until the bottom is rendered; Escape cancels. Terminal width must be at least 60 columns to confirm. No draft is sent.
- Recheck capabilities and native preview after confirmation; native atomic owner/generation/revision/question/blocker guards remain mandatory. Never silently refresh and sign a different question. No claimed actor/session fallback.
- Fixed host `rig-control`, fixed `/usr/local/bin/rig cockpit-approval`, fixed loopback native endpoint. Signed JSON is stdin only. No key bytes, decision text or proof is interpolated into SSH argv/environment.
- Verify native durable action/transition receipt bindings before reporting success. On an ambiguous outcome, recover the same request using `/openrig receipt REQUEST`; never automatically mint another decision. Commit is not a delivery/pickup acknowledgement.

Public local pins are disabled by absence: `~/.config/pi-cockpit/approval/enrollment.json` (0600, private 0700 parent). A separately approved initializer creates `~/.local/state/pi-cockpit/approval-keys/signing-key.pem`; it is never called by polling or resolution. Minimal approval ID/hash/timestamp/receipt metadata uses `~/.local/state/pi-cockpit/openrig-approvals/`, not a question/decision cache. A crashed writer's stale lock fails closed and requires investigated repair, not automatic removal.

The candidate must be validated/installed and a real human/public key explicitly enrolled before this path can operate. Ordinary `openrig_delegate`/`rig send` remains informational and cannot substitute for it. Installation consent never authorizes a particular live decision.

## Private notification metadata

The notification cache persists only `~/.local/state/pi-cockpit/openrig-monitor/notifications.json`: item ID -> `{tsUpdated, notification}`. Directory mode 0700; file mode 0600; owner/type/symlink checks, atomic replacement and a local exclusive directory lock. Bodies, summaries, owners, decisions and transcripts are not stored there.

Deduplication is across cockpit processes using the same metadata. Mark an attempt durably before displaying it, so a crash or ambiguous notification failure does not generate repeated notifications; this trades possible missed notification for at-most-one attempt per item/update. The board remains the authoritative display of pending requests. A stale lock after abrupt process death fails notification delivery closed; after checking no watcher is writing, the human may remove only that empty lock directory. Metadata is bounded to 1000 items and errors rather than evicting state and re-notifying old requests. No permission relaxation or automatic stale-lock removal.

## Validation and installation

`core.test.ts` exercises command allowlists/quoting, strict parsers, scope/owner/state checks, refresh coalescing, stale retention, private minimal metadata, deduplication, controls/Unicode and bounded process failures. `index.test.ts` checks exact source retrieval, no conversation injection, passive sidebar lifecycle, resize/width handling, disabled-by-default writes and exact-review confirmation/cancel/abort behavior. `approval-io.test.ts` covers synthetic key permissions, symlink/mismatched-key refusal, private journal concurrency/recovery and bounded stdin-only transport. Cross-checkout native/protocol tests are documented in the paired candidate. Plan-mode tests separately prove reads are permitted and resolution blocked. All use synthetic data and no live resolution.

Nix packages the sibling runtime modules together, substitutes fixed SSH/notify-send paths and adds the extension to existing settings without replacing authentication or model selections. The flake's `pi-cockpit-delegation-and-plan-mode` check runs the board tests too. No active session hot-patching is required. After authorized Nix activation, use `/reload` to load the extension in Pi. The read-only board needs no OpenRig restart; enabling approval requires a separately approved native package/migration/enrollment rollout, potentially including a daemon restart. Nix builds alone do not install/activate the board.

Background reads cannot guarantee the live rig remains globally unchanged while other agents/watchdogs act. Validation compares the selected blocker and seat lifecycle before/after and verifies the polling/read-only path does not invoke any queue-write transport; the separately gated approval candidate has not been exercised against the live rig. It does not freeze the rig or promise other writers are idle.
