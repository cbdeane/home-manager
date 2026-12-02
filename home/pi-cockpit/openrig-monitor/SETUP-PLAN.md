# Historical guarded setup proposal — enrolled cockpit software key

**Latest:** exact Stage2 approval and separate Native-directory mode repair are completed; setup is installed/enrolled and verified. See `CUTOVER-RECEIPT.md`. Current session was not reloaded; no question/signature/decision occurred. Earlier stage-only restrictions below record historical consent boundaries, not current deployment status or reusable authority.

**Historical key-creation/setup draft; not authorization.** The approved local key step below remains completed. Deployment preparation/results and the precise NEXT staging-only approval are now in `DEPLOYMENT-PROPOSAL.md` and `VALIDATION.md`; their Node24.22.1/clean-install/maintenance evidence supersedes the earlier open gaps recorded below. Subsequent exact Stage1-only approval and direct-home incoming amendment are now complete: inert payloads staged, actual UID1000/in-memory ABI passed, original daemon/runtime/launcher unchanged. Public-key transfer, enrollment, active cutover/restart, profile activation and decisions remain unapproved. Never treat approval of one stage as approval of another.

## A. Approved and completed: local key only

Environment/destination: this private cockpit workstation, not `rig-control` or any OpenRig seat. No outbound message or public key transfer.

- Invoke the reviewed initializer from immutable built monitor `/nix/store/5f9aa0l1q649a2ic70sxx0aqpvk28bpx-pi-openrig-monitor/approval-io.ts`.
- Exclusively create `/home/char0/.local/state/pi-cockpit/approval-keys/` (0700) and `signing-key.pem` inside it (0600), owned by the current workstation UID. Existing/unsafe paths cause refusal; no replacement or permission repair.
- Generate a dedicated Ed25519 software key with **no passphrase**, sync it privately, return only public material/fingerprint. Private key bytes stay inside the initializer/signer, never model/tool output, argv, environment, logs or remote systems.
- Do **not** write enrollment pins, register a human, send the public key, activate Nix, replace a symlink, reload Pi, install a package, restart the daemon or resolve a question.
- Completed `2026-10-26T05:46:52.878Z` (file creation metadata); verified directory 0700/file 0600, current UID ownership, one file link, and synced the initialization parent. Only the initializer handled private bytes. No pins/registry/activation/reload/remote changes or live signing occurred.
- Public SHA-256 fingerprint (SPKI DER): `3914ab3ea276c7ae6327829be78bbc7efcb76a69e2f3d566b0a9a44181bc4555`.
- Before enrollment this key has no Native authority. Same-UID compromise can misuse it once enrolled; enrollment must explicitly accept that software trust boundary. It is not independent human-presence proof.
- If setup is abandoned, removing the never-enrolled key is a separate exact cleanup decision. Deleting an enrolled private key is **not revocation** and does not invalidate copies or erase native evidence.

## B. Read-only target evidence

Target: Luhono OpenRig `rig-control`, rig `luhono`, ID `01M5RXBPHP0TYSXFBG2X517M2Q`. No Proxmox/Kubernetes changes are proposed.

SSH/loopback health metadata at `2026-10-26T04:17:43Z`: Native 0.6.14, clean base `df1c1517f03a403fb468523be1c563d489209a1d`, built `2026-10-21T05:06:10Z`. UID 1000; observed PID 1410 is not a future kill authorization. Node 24.11.1 executable `/opt/node-v24.11.1-linux-x64/bin/node`; loopback-only daemon `127.0.0.1:7433`; self-host `host-fe4fbebe`.

Existing root-owned 0755 package prefix `/opt/openrig/lib/node_modules/@openrig/cli`; `/usr/local/bin/rig` resolves to its `dist/bin-wrapper.js`. No `openrig*` service appeared in the bounded user/system unit query; process cgroup was `session-27.scope`. Do not invent a systemd service/restart command. At `04:29:24Z`, fd symlinks identified `/home/char0/.openrig/openrig.sqlite` and WAL/SHM files, without opening database contents.

Evidence is metadata, not approval or a fresh work/queue-state report. Recheck before any maintenance.

## C. Candidate identity and unresolved installation gates

- Local uncommitted/unpublished branch `cockpit/external-human-approval-prototype` in `/home/char0/projects/openrig-approval-path`, exact base matching the installed build above.
- Canonical tarball: `openrig-cli-0.6.14.tgz`, 7,746,232 bytes, SHA-256 `7c2ba982f21cc7dfd9f90d67e031cc7e067641f22e7c10bf67ca367454d8cd49`. Manifest under the private disposable comparison fixture; `dirty:true` is intentional and not a clean release identity.
- Lock SHA-256 `aef131638b3218cd1fd7e0cec867a1c391ce25990d4643571082f56ca36dbdac`. Tarball smoke links an existing dependency snapshot excluding `@openrig` workspaces; **not clean installation proof**. Do not install against arbitrary freshly resolved semver ranges or assume the old prefix supplies every dependency.
- Actual process/extracted-package/Pi TUI and focused tests pass. Fresh full comparisons add 96 passing cases with no new failed-case identities, but 85 daemon/13 CLI failures remain in both limited cohorts. Fully equipped and clean-install release gates remain open.
- Fixture Node 24.22.1 differs from target 24.11.1. Finish a target-compatible production dependency/ABI/package check before claiming an installable deploy bundle. The current tarball alone does not identify a tested complete production dependency tree.
- Determine the genuine Native registry API/path and collision handling; verify daemon stop/start semantics and existing seat survival; test old-code startup/read behavior against migration 118 and preserved receipts. No blind downgrade or direct production SQLite helper.

## D. Enrollment review — public key exists, enrollment NOT approved

These are proposed exact identifiers, **not an approved ready-to-write config**:

| Pin | Proposed value |
| --- | --- |
| principal | `charles@external`, a genuine external human registry entry, not a seat |
| broker | `pi-cockpit-charles` |
| key ID | `pi-cockpit-charles-v1` |
| origin | `openrig://host-fe4fbebe/01M5RXBPHP0TYSXFBG2X517M2Q` |
| rig | `01M5RXBPHP0TYSXFBG2X517M2Q` |
| initial owner scope | **only** `agent-engineering-lead@luhono`; broadening is separate |
| purpose | `enrolled-cockpit-exact-confirmation` |
| protocol / provenance | `openrig-cockpit-confirmation-v1` / `cockpit-confirmed:v1` |
| public fingerprint, SPKI DER SHA-256 | `3914ab3ea276c7ae6327829be78bbc7efcb76a69e2f3d566b0a9a44181bc4555` |

Public material returned by the approved initializer, not private-file contents:

```text
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEATjulyreUGDt/F+kSXKNQjAnDc1Rq1DqGapbz5c2orbc=
-----END PUBLIC KEY-----
```

This public key has not been sent to or enrolled on Native. Key creation consent did not approve the proposed identifiers/scope or any remote action.

Native proposed public file `/etc/openrig/cockpit-approval.json`: root-owned 0644, parent root-owned 0755, regular/canonical/non-hardlinked file, no private key. Public readability is needed by Native UID 1000; private 0600 rules apply to workstation secrets/pins, not this public system file. Use the genuine Native human registrar with one exact cockpit binding; no fake Slack connector, spoofed session, duplicate or overwritten identity. Show its exact destination/path and full public record before asking for enrollment approval.

Local pins, separately reviewed: `/home/char0/.config/pi-cockpit/approval/enrollment.json` (0600, parent 0700). No key generation or registry mutation happens during polling. Activation must name the exact managed module/policy changes; absent authentic nixconfig Git context, do not treat source scans as authorization for a broad NixOS switch.

## E. Required maintenance/rollback plan, not executable authorization

Before installation consent, show the complete tested dependency bundle/hash, exact staging/symlink changes, genuine registry record/path, public config/key fingerprint, local pins, backup paths/method, migration and process control commands. Preserve the old root-owned prefix, verify a coherent Native-supported SQLite/WAL backup and document who may still write. Never copy a live WAL database incoherently or restore an old DB over intervening decisions.

Migration **118_cockpit_approval** adds revision/generation/key/receipt evidence and row triggers. Stage code safely; do not start a second writer on production data. A separately approved maintenance window must name Native API downtime and possible wake/pickup impact. Use daemon-only restart with `--no-kernel` / `OPENRIG_NO_KERNEL=1`; do not create/join a team or assume seat processes survive without validating the control path. Verify the new build, scope, enrollment, migration and dedicated capabilities, plus read-only fleet checks. Slack-specific generic readiness is not the connector gate.

If unhealthy, disable new decisions, drain/quiesce the connector and preserve native audit/receipt/revision data. Do not drop tables or reset nonce history. Restore old code only after downgrade compatibility is established; the old code cannot resolve these literal `gate:human` requests and the new receipt route may be unavailable. Copying back a pre-maintenance DB would erase later work/decisions and is not an acceptable routine rollback.

Hot-editing a startup-loaded public config is not a proven immediate revoke switch. A concrete revocation/quiescence procedure, historical receipt access after retirement, stale local `write.lock` repair, bounded metadata retention and notification/pickup recovery must be agreed before routine use. A receipt proves Native commit, not owner delivery or pickup.

## F. First live decision is separate

Only after approved compatible installation/enrollment and fresh capability checks: fetch the exact selected question on demand; display full question, rig, current owner, generation/revision/digest, signer and immutable exact decision. Confirm interactively in non-plan TUI; recheck and let Native CAS decide. Changed/expired/uncertain state never means automatic re-sign/retry. Reconcile uncertain commits by the same request ID. No informational message may substitute for the durable decision.
