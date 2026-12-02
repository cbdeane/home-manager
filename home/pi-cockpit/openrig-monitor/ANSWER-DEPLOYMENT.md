# Direct external answers: hash-pinned deployment proposal

**Status: LOCAL VALIDATION COMPLETE; NOT DEPLOYED; NO RUNTIME APPROVAL REQUESTED/GRANTED HERE.** This document is a proposal, not permission to install, enroll a new capability, restart anything, activate links or answer a real question. Cutover tooling/preconditions must be reviewed and separately confirmed before execution. Installation consent will never authorize a particular answer.

## Exact environment and resources

- **Work**, OpenRig `luhono`, SSH alias `rig-control`, host identity `host-fe4fbebe`, rig ID `01M5RXBPHP0TYSXFBG2X517M2Q`.
- Existing loopback Native7433, UID1000, DB `/home/char0/.openrig/openrig.sqlite`; preserve `--no-kernel` and Node `/opt/node-v24.22.1-linux-x64/bin/node`.
- Expected existing daemon PID2502966 and production bundle `44a0947e375331bb900bd6d7e314fbca09f53d394f5bd25a925f1a951888be63` are **historical preconditions**, not a fresh fleet observation. Fresh read-only preflight must prove them, or stop and renew the proposal; do not silently substitute another PID/generation/package.
- Expected launcher `/usr/local/bin/rig` SHA256 `ca527dbc746d879773d216820ced038b1b9f4099dcac5f27fe150e3cfc5ed985`.
- Existing root approval config SHA256 `3bb10ef14f095cf61e0cfda7a38e66ae74ad66ff2d142ca505a327f40992e126` and local public gate pins SHA256 `8c82bce4707836c95e9ae8b7a5ecd7e99b53618c51fcb986bc5827b7017bdc8b` must remain unchanged. The latter was checked locally while preparing this proposal; no private key was read.

## Frozen Native candidate

Local artifact `/tmp/openrig-cockpit-answer-results/package/openrig-cockpit-answer-production.tgz`:

```text
SHA256 f3302cc5ed4dca4b3fe3a3dfedcf17c92a532f84dd7b36f647a47ac2d61a3325
bytes  31596201
```

- Built from authentic Native Git base `df1c1517f03a403fb468523be1c563d489209a1d`, **dirty/uncommitted prototype**, Node24.22.1. No new release/CI/exact-head certification is claimed.
- Reuses115 pinned validated public production dependencies offline, no install/lifecycle scripts/registry call/new addon build. Only CLI artifact integrity changes in the production lock: SHA256 `3fb48c88b76019b2bf8bf889cd45d237e3ae80a1fe9089dc614767e4218f082c`.
- CLI npm artifact SHA256 `ffd32b765dc997e87f826ee3ad9686d72faa5b33f2dcf8992ce5c37334ad1e5b`.
-40 packaged differences are confined to the new answer modules/migration119/routes/CLI group/startup/server/registration/build stamps and its reference doc. **45 existing resolve/registrar/CAS/role files are byte-identical** to the pinned production bundle. Pi role-adapter SHA remains `d8f25e4a87a82e4fe0517d76bd82c9bb03b3ff80d94a342264b6c99e3aee8539`.
- Final archive extraction matches the pre-freeze complete file/symlink inventory. Root0755 and package.json0644 verified. No workspace permission change is included.
- Proposed inert stage: `/opt/openrig-cockpit/f3302cc5ed4dca4b3fe3a3dfedcf17c92a532f84dd7b36f647a47ac2d61a3325/`; no overwrite/repoint/start until separately approved.

## Exact new answer policy (additional capability, not old resolve widening)

Prepared **public-only** proposal files, currently only under private local `/tmp/openrig-cockpit-answer-deploy-v1/`:

| Proposed destination | SHA256 | Mode/ownership after approved installation |
| --- | --- | --- |
| Work `/etc/openrig/cockpit-answer.json` | `a07bdc79d213f756fcf5e8f507936e3e06fac2ffcd6e2c5771b7f79091a6f815` | root0644, root-owned parent0755 |
| Local `~/.config/pi-cockpit/approval/answer-enrollment.json` | `841acc69b707cf5d76ae95601a355b8670b383181e8d22778206333a4fb656f1` | UID1000 0600, owned parent0700 |

Both must be absent before installation; a conflict is a halt, not overwrite authority. Effective scope:

```text
version: 1
origin: openrig://host-fe4fbebe/01M5RXBPHP0TYSXFBG2X517M2Q
rigId: 01M5RXBPHP0TYSXFBG2X517M2Q
principal: charles@external
brokerId: pi-cockpit-charles
keyId: pi-cockpit-charles-v1
public SPKI SHA256: 3914ab3ea276c7ae6327829be78bbc7efcb76a69e2f3d566b0a9a44181bc4555
allowedRequesters: [delivery-planning-planner@luhono]
root confirmationMode: enrolled-cockpit-exact-confirmation
local enabled: true
```

The PEM is the existing public pin, copied byte-for-byte into the proposed files; complete bytes are available in those files. No new human/key/broker enrollment, no private-key access, no old allowedOwners modification. This **does add the separately opted-in `answer` verb** for the named requesting source, so it requires explicit policy approval, not merely consent to a cosmetic UI. Assurance remains `cockpit-confirmed:v1`, not independent human-presence proof.

## Exact local UI/plan activation candidates

- Monitor: `/nix/store/6mmf5k8p7v5rhsm7ap6wsdhkaxqjhdhj-pi-openrig-monitor` (all seven runtime siblings together).
- Plan: `/nix/store/dx0hnd145jdyhsgvsxpbrrpyi4wsgqvm-plan-mode.ts`, SHA256 `376e0532b4658113719e69a52ab9b55300726b7ce51022bd0e38d6bca0fadf7c`.
- Proposed links only: `~/.config/pi-cockpit/nix-managed/openrig-monitor` and `~/.config/pi-cockpit/nix-managed/plan-mode.ts`. Expected old targets are `/nix/store/sl7g4qza1m9j5fm9753xf41y4ffykz39-pi-openrig-monitor` and `/nix/store/y8wfqiwri6ws2indqp5m35v0w5kvgkf1-hm_planmode.ts`.
- Monitor index SHA256 `13d4ce68d5f476c7097f7a845858b7c0178bb811e001a10407d27813bf516dad`. Core visibility module remains `0ff324b283a5f384534e0066b9334d1b4bf2fbbfef1184b1e10df3f9a5ed4cf4`.
- Pair both modules; new answers require a fresh versioned non-plan acknowledgment and the old write sentinel. Missing/old/malformed/conflicting reports fail closed. Tool reactivation cannot bypass a true plan state.
- No settings/auth/model/theme/AGENTS/context/provider state replacement, no broad Nix/Home Manager switch. A later deliberate `/reload`/fresh cockpit session is needed; a symlink change does not hot-patch this conversation.

## Bounded proposed sequence — only after separate exact approval

1. Fresh **read-only** scope/version/process/config/metadata preflight and explicit drift report. Verify canonical requester uniqueness, genuine existing principal/broker/key binding and all14 current seat process/conversation/model/trust/role identities. Do not load unrelated question bodies or secrets.
2. Stage/verify the exact immutable bundle alongside the old one and the exact public answer config. Keep old package, gate policy, histories and enrollments intact. Validate UID/realpaths/types/link count/modes; retain workspace `/home/char0/workspace`0700.
3. After warning the operator not to submit a decision mid-cutover, at most **one clean Native stop**, no SIGKILL fallback. Verify durable clean shutdown, then coherent private backup `/home/char0/.openrig/backups/cockpit-answer-v1/pre-answer.sqlite` (0700 parent/0600 backup), integrity and metadata inventories. Do not overwrite an existing backup. No new manual snapshot.
4. Atomically publish the pinned launcher/package and new root answer policy; at most **one start**, same Node/port/home/DB/`--no-kernel`. Normal Native startup applies additive119. No seat start/stop/rebind/fresh conversation/assignment/role/model/trust changes.
5. Read-only verification: both protocol scopes, schema119, key fingerprint, existing receipts/queue/audit/work identities, all14 original seat processes/conversations/settings/role hashes and workspace mode preserved. Readiness is not active work or owner pickup. If any check fails, halt/report; no automatic rollback/restart/reset.
6. Only after backend verification, atomically install the exact separate local public pins and update the **two** UI/plan links. No real signature or answer as an installation test. Reload deliberately later; per-question exact full Review/Details/Confirm remains mandatory.

This is not permission for task dispatch, real answers, gateway retry, credential/login repair, review-backend switch, waiver, publication, commit/push, infrastructure outside the named work Native resources or extra lifecycle/snapshots. Cutover script/source hashes and unchanged-item guards still need final execution review before soliciting runtime confirmation.

## Validation evidence and qualifications

- Full isolated daemon rerun:18,971 passed,34 pending,0 failures (report total19,010). Latest focused native answer/approval/human-approval/migration/closed-writer suite129/129, including one subsequently added source-size boundary case.
- Full CLI5,072 passed,23 pending,0 failures. All four workspace TypeScript checks and canonical daemon/UI/TUI/CLI package builds passed.
- Repository `npm run test:repo`:304 passed,1 opt-in skipped,0 failures; reference/docs/mirror/context-pack checks passed. All ran network-none with previously verified unauthenticated public dependency cache copied privately. Initial network/cache timeout retained, not counted as a code pass or hidden.
- Nix cockpit/delegation/plan78/78.
- Frozen final archive actual daemon + genuine test registrar + compiled CLI/stdin + generated protected synthetic signer + native request/reply/audit/receipt + same hyphen-nonce recovery + metadata-only private journal + held unrelated validation + backup/clean shutdown passed. The exact old production bundle also booted that migrated119 fixture with question/reply/receipt intact; **not rollback permission**.
- Frozen runtime permissions were separately checked:8,975 files other-readable and993 directories other-readable/searchable; UID1000 (not fixture root) loaded packaged answer help and the locked SQLite addon in memory. The initial cap-drop fixture could not chown; it was corrected to run as UID1000 against the read-only extracted runtime, without adding capabilities.
- Existing gate protocol also passed from the installed candidate, including genuine registrar, CAS/native receipt, metadata journal, clean shutdown/backup and tmux sentinel survival.
- Actual installed Pi1.4.0 using the **packaged** monitor and plan candidates passed requester-authored and cockpit-prepared Recommended, final Type a response, cancel/early Enter, full two-view review, exact confirm/synthetic native receipt and enabled-plan/forced-tool-reactivation refusal. Offline isolated HOME, no built-in/context tools, no real SSH/provider/model calls.
- Automated fixture confirmation is not human-presence evidence. No production key read/initialization, live answer, root answer config, local answer pin/link activation, remote staging/lifecycle, extra manual snapshot, seat operation, commit/push or publication occurred.
- Source remains dirty/experimental, without independent exact-head release qualification. Historical unchanged React UI race and unavailable authentic Nix Git provenance remain separate qualifications; no fake Git or gate waiver. Real project validation login `invalid_grant` was not repaired or reclassified.

Primary evidence: `/tmp/openrig-cockpit-answer-results/package/manifest.json`, `package-diff.json`, `frozen-package.log`, `native-daemon.json`, `native-cli.json`, `repository.log`, `lint.log`; `/tmp/openrig-cockpit-answer-ui-final-v3.log`, `/tmp/openrig-cockpit-answer-native-final-focused-v3.log`, `/tmp/openrig-cockpit-answer-packaged-tui-{prepared,authored}.log`. First failures/timeouts are retained alongside corrected results.
