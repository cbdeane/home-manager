# Readable human-request review candidate

Historical record: the authorization-origin request described below was subsequently separately confirmed at `2026-10-26T21:32:47.804Z`, action `01M5X22NT06VANSN4D132200R2`, native receipt verified. See `COMPACT-UI.md` for the later compact/Dracula candidate; that UI work is not another queue decision.

## Boundary

After the implementation/validation below, Charles separately selected **Activate this local UI update** in the exact activation questionnaire. The approved local monitor link was hash/precondition checked, atomically replaced and its parent synced. Effective target is now the candidate below. Public rollback metadata is `/tmp/openrig-review-ui-activation-result.json`; it records prior immediate/effective targets and module hashes, not question/decision content. No reload or queue action was performed. User-controlled `/reload` is still required to load the new UI.

Historical pre-activation boundary: local implementation and isolated validation only. Candidate module:
`/nix/store/sdhdvdlczaw62nzmlkhpvgviflps12wb-pi-openrig-monitor`.
No profile-link change, Pi reload, enrollment/configuration change, real signature,
queue resolution, dispatch or remote lifecycle operation was performed by this work.
The effective installed module was verified as the revision-zero client
`/nix/store/7b5wb8qn4f1q2j2n8wbz6h8c6gam4zv7-pi-openrig-monitor`.
The immediate link currently goes through a Home Manager files directory; do not
assume it is a direct module link or overwrite it without exact approval.

The selected live authorization-origin request remains unresolved after accidental
cancellation. UI implementation or activation is not decision consent. A later
attempt must freshly fetch and separately confirm the exact native question and
immutable decision.

## Interaction

1. Read a bordered, wrapped request. Source prose is a labelled tree rather than
   a JSON object; strings retain literal line breaks and source labels are quoted.
   All source fields required by the native review remain available; technical
   source fields are placed after the proposed decision in final review.
2. When a tool supplies a proposed answer, select **Use proposed**, **Type / edit
   answer**, or **Cancel**. The proposal is not approval or a native choice list.
   No yes/no interpretation or hidden answer values are inferred from arbitrary
   question text. `/openrig approve ID` offers typed drafting and Cancel without
   inventing a proposed answer.
3. Typed answers use Pi's multi-line editor, with the proposal prefilled if present.
   Enter accepts only the draft. Whitespace is not trimmed or silently normalized.
4. A separate native-capability/preview-bound exact review shows full original
   question fields, the chosen answer, owner/rig/origin/revision/digest/signer and
   canonical decision JSON string/UTF-8 size for exact whitespace fidelity.
5. **CONFIRM EXACT DECISION** is distinct from **Cancel** and remains disabled
   until the review bottom is rendered at sufficient terminal dimensions.
   Enter never signs from the draft screen.

Controls: Up/Down, Space or PageUp/PageDown scroll. Tab/Shift-Tab or Left/Right
select actions; Enter chooses the selected enabled action; Escape/Ctrl-C cancels.
Borders and all lines fit visible terminal columns, including wide Unicode. Tiny
terminals disable continuation; resizing/invalidation revokes the rendered Confirm
state. The footer is budgeted inside the overlay rather than clipped by maxHeight.
Terminal controls and invisible formatting remain escaped; untrusted source text
is evidence, not instructions. Native CAS, capability rechecks, cancellation,
abort, no-UI, plan-mode, one-proof recovery and durable receipt checks remain.

## Receipt-ID defect discovered during validation

An initial zero-revision protocol run exited with status 1 after eight cases,
without a complete test report. It is retained, not counted as passing. A rerun
passed, but did not by itself explain the failure. A deterministic synthetic
request ID beginning with `-` reproduced Commander `unknownOption`/process exit
in BOTH the previously deployed coordinator and the UI-only candidate.

Fix: local SSH command now puts options first, then `--`, then the ID. This
preserves existing signed IDs and supports receipt recovery; it does not change
native schema, signing bytes, enrollment, decision contents or permissions.
The cross-checkout CLI fixture was corrected to use the same argument boundary,
and now includes an explicit hyphen-prefixed-ID lost-response recovery case.
No production server/package update is needed for this client-side correction.

## Final candidate validation

- Nix `pi-cockpit-delegation-and-plan-mode`: **36/36 pass**, no skips.
  Output: `/nix/store/hzvns70lc76pwzbyccfgqgdx8z557k8j-pi-cockpit-delegation-and-plan-mode-tests`.
- Real Commander/Hono/native SQLite cross-checkout protocol: **18/18 pass** for
  positive revisions and **18/18 pass** with fixture-only migration revision zero.
  Includes exact immutable decision, stale/CAS/plan/no-UI/revocation guards,
  signature/receipt verification, ambiguous recovery and leading-hyphen receipt ID.
- Real isolated Pi PTY: bordered answer selector, proposed answer then cancelled
  exact review, early-Enter refusal, typed addition through Pi editor, separate
  scroll-gated Confirm, actual fixture signer/native commit and verified receipt.
  No model call, live SSH, real enrolled key/pins or active-session reload.
- Unit coverage adds all-field source fidelity, canonical whitespace, Unicode,
  narrow/short terminals, invalidation, selectable Cancel, proposal vs typed bytes,
  abort, and stale/plan-blocked/cancelled drafting before enrollment/signer access.

Fixture scripts/logs are `/tmp/openrig-review-ui-{tui-smoke,protocol}.py`,
`/tmp/openrig-review-ui-tui-smoke-final.log`,
`/tmp/openrig-review-ui-protocol-final.log`, and
`/tmp/openrig-key-baseline-jj_ddguo/review-ui-*-native-protocol*.log`.
Deterministic prior/UI parser probes are `/tmp/openrig-review-ui-receipt-probe*.log`.
These are scoped client checks, not a fresh full-workspace Native release
certification. Existing dirty-build/UI-test-race/provenance qualifications remain.

## Activation scope — separately approved and completed

The approved operation was to atomically replace the local monitor profile link
with the exact candidate module above, preserving the old immediate/effective
link targets for rollback. Revalidate the old target before mutation and sync the
parent. No broad Home Manager/NixOS activation, server/daemon/configuration/key/
pins/policy change or queue action. A subsequent user-controlled `/reload` loads
it into Pi. Rollback changes only that link to the prior effective module; never
restores a stale database or enrollment state.
