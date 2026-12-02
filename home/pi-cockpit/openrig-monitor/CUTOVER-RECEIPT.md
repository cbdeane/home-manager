# Cutover receipt — 2026-10-26T19:07:35Z

Private operational evidence, **not consent for any queue decision**. Charles confirmed exact Stage2 interactively, accepted the software-key/same-UID trust boundary and documented experimental-build qualification, then separately approved non-recursive mode0775→0700 on `/home/char0/.openrig` and `/home/char0/.openrig/backups`. First unsafe-path preflight stopped without mutation; only those two modes were repaired, ownership/children preserved.

## Verified live state

- Environment: Luhono `rig-control`, rig `luhono` / `01M5RXBPHP0TYSXFBG2X517M2Q`, self-host `host-fe4fbebe`, loopback127.0.0.1:7433.
- Original PID1410 stopped through original Native lifecycle, with matching `openrig.daemon-shutdown/v1` **clean** receipt. No force-kill.
- Coherent official SQLite backup from a read-only source, integrity OK, before candidate registrar/migration. Native-host private directory `/home/char0/.openrig/backups/cockpit-approval-7146937764e5c1f6`; `pre118.sqlite` SHA256 `dc31696671ef40417e54803274ece00266e3f2c4c9a8dc0ac9a084912ab7f685`, files0600/dirs0700. Original launcher target `/opt/openrig/bin/rig` and metadata retained. Do not restore this DB over later decisions.
- Root0644 `/etc/openrig/cockpit-approval.json`, safe root0755 parent. Only public enrollment data transferred; private signer remained local and unread by model tools.
- Genuine compiled Native registrar created `charles@external`, primary cockpit broker `pi-cockpit-charles`, handle/keyID `pi-cockpit-charles-v1`, public-config reference and quiet delivery classD. The Native command's required syntax is `cockpit:pi-cockpit-charles:public-config:/etc/openrig/cockpit-approval.json:primary:handle=pi-cockpit-charles-v1`, with `--delivery-class D`. The earlier draft semicolon-form command was corrected BEFORE execution. Admin operation honestly records authenticated SSH account label `char0@rig-control` with **claimed:v1** provenance; this is NOT queue/human-proof authority. Queue authority derives separately from genuine registry + root enrollment + signed exact-confirmation contract. No hand-written fragment or fake seat.
- `/usr/local/bin/rig` is the approved root0755 fixed Node24.22.1/candidate launcher. Original `/opt/openrig` and Node24.11.1 remain intact; no global Node/PATH replacement.
- New daemon **PID1791187**, healthy, Node24.22.1; base `df1c1517f03a403fb468523be1c563d489209a1d`, **dirty:true** (honest experimental artifact). Source bundle SHA256 `7146937764e5c1f6710e80a33b76b7dd695272b236ca5b40f973e023f60510c1`.
- Native start explicitly `--no-kernel`, host127.0.0.1/port7433/explicit DB. Read-only metadata check confirms **zero kernel rigs** and receipt schema present. No seat/topology/service/reboot operation.
- All **14 canonical seats report running**, with all original tmux pane PIDs unchanged. Running does not assert active work.

## Verified enrollment and client

Native capabilities and the installed cockpit module's real SSH read-only handshake agree on:

- protocol `openrig-cockpit-confirmation-v1`;
- provenance `cockpit-confirmed:v1`, enrolled-connector attestation **not independent human presence**;
- native atomic `row-generation-revision-digest-v1` and receipt `native-action-transition-v1`;
- principal/broker/handle above, exact approved origin/rig;
- **only owner `agent-engineering-lead@luhono`**, verb resolve;
- public SPKI DER fingerprint `3914ab3ea276c7ae6327829be78bbc7efcb76a69e2f3d566b0a9a44181bc4555`.

Public local pins `~/.config/pi-cockpit/approval/enrollment.json`0600/parent0700 installed. Original three link targets recorded in private `profile-links-before.json`0600; only the approved monitor/AGENTS/APPEND_SYSTEM links changed atomically to the exact immutable store paths in `DEPLOYMENT-PROPOSAL.md`. Existing signing-key metadata verified600/current UID/one link; **no private key bytes read, no signing or initialization invoked**. No journal/question/decision/proof cache created.

**Current session not reloaded.** A fresh cockpit/Pi profile session is required to load compatible tools/instructions. No broad NixOS/Home Manager switch or auth/provider/Signal/SOPS/kubeconfig change. Authentic nixconfig Git metadata remains a separate unresolved validation context, not fabricated.

## Remaining boundary

No live question fetched in this cutover, no signature generated, no resolve request, no authoritative queue decision, no informational delegation/Signal/GitLab/memory publication. Setup approval is not decision approval. Fresh exact question/owner/revision/digest/immutable decision plus interactive Confirm is still mandatory. No per-decision password.

Experimental UI loading/toggle test race remains documented: separate full unmodified suites pass, and intentional delayed-fetch baseline probe reproduces the earlier transient; it is not unqualified release certification or a silently fixed upstream test. Older24.11.1 runtime defects are preserved in validation evidence, not claimed fixed there.

Native-host bounded receipt: backup directory `cutover-receipt.json`; original state/clean receipt/backup metadata also retained there. Local private fixture receipts: `/tmp/openrig-key-baseline-jj_ddguo/cutover-*-result.json`. These contain operational metadata only, no question/decision transcript or proof cache. Rollback must quiesce and preserve all migration118/audit/revision/receipt/later data; normal registrar retirement requires known pending state, never forced removal or stale DB restoration. Restoring old0775 directory modes requires connector disabled/quiesced first.
