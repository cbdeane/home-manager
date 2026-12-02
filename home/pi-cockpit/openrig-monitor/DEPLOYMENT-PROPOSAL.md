# Guarded deployment record — Stage2 completed, decisions separate

**Historical proposal, not reusable authorization.** Subsequent exact interactive Stage2 approval and separate two-directory permission repair are completed. See `CUTOVER-RECEIPT.md`: new daemonPID1791187/Node24.22.1, genuine enrollment and local public pins/three links verified;14 running seats retain panePIDs, zero kernel rigs. No current-session reload, live signature or queue decision. Earlier proposal wording below records the pre-cutover boundary, now superseded ONLY for the explicitly completed setup steps. Every decision remains separately gated.

Charles originally approved local validation/preparation and, separately, creation of one local signing key. A subsequent exact interactive approval authorized **Stage1 inert remote staging only**, plus a separately approved direct-home incoming-folder amendment; Stage1 is now complete. None of these approvals includes Node activation, active launcher replacement, backup/migration, enrollment, restart, local profile activation or a queue decision. This supersedes the open deployment gates in `SETUP-PLAN.md`; historical results remain in `VALIDATION.md`.

Environment: **Luhono OpenRig host `rig-control`**, rig `luhono`, ID `01M5RXBPHP0TYSXFBG2X517M2Q`, loopback `127.0.0.1:7433`, self-host `host-fe4fbebe`. No work/home Proxmox, Kubernetes, GitLab, organizational-memory publication or seat dispatch is proposed.

## Evidence and limits Charles must see

Latest complete equipped baseline/candidate suites pass on **Node24.22.1**: candidate repository305, daemon18,927, CLI5,063, TUI1,051, UI1,745 passed, with existing pending/skipped cases as recorded. One earlier parallel-load candidate UI sidebar timing failure is retained; separately rerun full UI passes in both cohorts, with no UI source/test edits. This is an experimental dirty build, not publication/release certification.

Current live Node24.11.1 is NOT interchangeable with that result: independent standard-library repros confirm readline and directory-symlink removal defects; old-runtime daemon/repository gates remain failed/timed out. Proposed cutover explicitly adopts **side-by-side OpenRig-only 24.22.1**. Existing Node24.11.1 and global Node/PATH are not replaced. Fresh dependency install, normal pack/install gate, extracted real process/protocol, no-kernel startup, coherent backup, normal registration/archive, old-code startup on migrated DB and synthetic seat survival are locally tested. Actual target UID1000/in-memory addon/OS compatibility is now verified by Stage1. Future fleet lifecycle/control and Native config readability remain live Stage2 preconditions, not assumed. A controlled delayed-fetch pinned-baseline probe reproduces the exact earlier sidebar failure; retain this existing test-race qualification, not an unqualified release claim.

## Stage 1 — approved and completed: inert remote files and ABI ONLY

No downtime, enrollment, launcher/profile change or production database access. Charles separately approved Stage1 only interactively, then explicitly approved replacing the originally proposed absent `.cache` incoming parent with the direct-home incoming folder below. The read-only first preflight aborted before any mutation; `.cache` is NOT to be created. Cutover/enrollment/activation/decisions remain unapproved.

Artifacts:

| Public artifact | Local source | SHA-256 |
| --- | --- | --- |
| self-contained production bundle, 31,566,577 bytes | `/tmp/openrig-key-baseline-jj_ddguo/modern-production-bundle-downgrade-output/openrig-cockpit-production.tgz` | `7146937764e5c1f6710e80a33b76b7dd695272b236ca5b40f973e023f60510c1` |
| official Node24.22.1 Linux x64 | `/tmp/openrig-key-baseline-jj_ddguo/release-node24/node-v24.22.1-linux-x64.tar.xz` | `6c172a9ab6718f7b801fb5a7bd486af2ee5e32758086a04b84fcce2aa77095e6` |

Node archive checked against official HTTPS SHASUMS256.txt, not independently PGP-verified. Production lock SHA256 `0e994507d12c2786c6be2984854e694c454fdf66e009d5ca5ca5a1927b77416c`; source CLI archive `7c2ba982f21cc7dfd9f90d67e031cc7e067641f22e7c10bf67ca367454d8cd49`.

Exact allowed remote filesystem resources:

- private, exclusive incoming directory `/home/char0/cockpit-approval-stage-7146937764e5c1f6` (0700, public archives only, files0600);
- new root0755 parent `/opt/openrig-cockpit` **only if absent**; existing parent must be a safe root-owned directory, not repaired silently;
- exclusive installation `/opt/openrig-cockpit/7146937764e5c1f6710e80a33b76b7dd695272b236ca5b40f973e023f60510c1`;
- exclusive `/opt/node-v24.22.1-linux-x64`;
- temporary extraction siblings `/opt/openrig-cockpit/.stage-7146937764e5c1f6` and `/opt/.cockpit-node-stage-7146937764e5c1f6`.

Preflight revalidates host/rig/old health/version/runtime/UID/launcher metadata and archive hashes/path/link safety. No overwrite/reuse of an existing final/staging target. Inspect archive members before privileged extraction; no absolute/escaping paths, devices, setuid/setgid or escaping links. Extract only these vetted bytes, root-own public installation, no target npm/network/download/install lifecycle, preserve necessary public executable modes. Never read or transfer the local signing key.

Execute staged Node as **UID1000**, sanitized environment and temporary/no user configuration, to check exact version/architecture and load staged better-sqlite3 **against `:memory:` only**, query/integrity check and close it. Do NOT run candidate daemon, registrar, migrations, approval CLI or anything against `~/.openrig`. Successful in-memory binding load is the actual-host native-addon compatibility test. Return only bounded version/hash/status metadata.

Stage-1 rollback: no active resource changed. Remove only exclusive files/directories created by this transaction, after checking no other process/launcher has adopted them; otherwise leave inert staged files and report. No original prefix, Node, registry, profile or DB is removed/restored. A privilege failure aborts; never ask for a sudo password in model text or log credentials. One-time administrator assistance may be needed for staging, never a per-decision password.

**Explicit exclusions:** `/usr/local/bin/rig`, `/opt/openrig`, existing Node24.11.1, `/etc/openrig`, `~/.openrig`, human registry, all local pins/profile links, daemon lifecycle, private key, queue rows/actions/receipts. No public key transfer in Stage1.

Stage1 result: actual target UID1000 Node24.22.1/ABI137/SQLite3.53.4 in-memory integrity check passes; root-owned exclusive public prefixes exist. Original daemonPID1410/baseclean0.6.14/Node24.11.1/launcher unchanged. Incoming copies/folder removed, `.cache` not created. No production DB/config/registry/enrollment/public-key transfer/profile/restart/decision. Receipt metadata in `/tmp/openrig-key-baseline-jj_ddguo/stage1-result.json`. Staged software is NOT active.

## Stage 2 — future, separate cutover/enrollment approval

Only after Stage1 succeeds and Charles separately approves the following exact scope. Revalidate all preconditions and current fleet metadata again; abort on drift, active unknown human resolutions, collision, missing privileges, unsafe paths or inability to control the actual daemon. Never kill the historical PID1410 by assumption or invent a systemd unit. Use Native lifecycle/state/health PID coherence and clean shutdown acknowledgement. Estimated maintenance window: allow a few minutes of API unavailability; synthetic seat survival does not guarantee all live seats. Record bounded seat identity/PID/activity metadata, not transcripts.

1. Preserve original launcher target and public config/registry/projection state in private Native-host backup directory `/home/char0/.openrig/backups/cockpit-approval-7146937764e5c1f6` (0700/files0600). Only named public configuration/registry artifacts and Native DB, not credentials/home archives. Quiesce confirmed clients, stop existing daemon through legitimate lifecycle, require matching clean receipt; no force-kill counted as success.
2. Coherent `pre118.sqlite` backup of `/home/char0/.openrig/openrig.sqlite` through official SQLite backup API from read-only source, integrity and snapshot metadata/hash checks, no queue DML. Keep it on the Native host. Do not copy the live DB file without WAL consistency. Backup before any candidate CLI command that can apply migration118.
3. Create root0644 `/etc/openrig/cockpit-approval.json`, safe root0755 parent, only if no conflicting enrollment exists. Public content exactly below. No private key on Native. Verify UID1000 readability and root ownership/no writable ancestors.
4. Use genuine compiled Native registrar, **not a fake seat/fragment/SQL helper**:

   `gateway human add charles --display-name Charles --binding 'cockpit:pi-cockpit-charles:public-config:/etc/openrig/cockpit-approval.json:primary:handle=pi-cockpit-charles-v1' --delivery-class D --actor char0@rig-control`

   Corrected to the genuine CLI's required positional binding/quiet-D syntax before execution; same approved broker/key/ref/identity scope. Admin actor is the authenticated SSH account label with claimed:v1 provenance, never queue-decision authority or independent human proof.

   Run explicitly with staged Node/CLI, intended Native home and minimal environment. Normal registrar projection/operation log and additive migration118 are approved effects of Stage2 only. Require genuine `charles@external`; abort on collision, never `--replace`, `--force`, a hand-written production fragment, fabricated actor or topology change.
5. Atomically replace `/usr/local/bin/rig` with root0755 launcher containing exactly:

   ```sh
   #!/bin/sh
   exec /opt/node-v24.22.1-linux-x64/bin/node /opt/openrig-cockpit/7146937764e5c1f6710e80a33b76b7dd695272b236ca5b40f973e023f60510c1/node_modules/@openrig/cli/dist/bin-wrapper.js "$@"
   ```

   Start daemon via Native `daemon start --no-kernel`, explicit `OPENRIG_NO_KERNEL=1`; no joining/creating/restarting seats, global Node/PATH, service registration or reboot. Check health/new runtime, exact registry/config/purpose/fingerprint/rig/owner scope, compatible capabilities and unchanged fleet identities. API commit is not owner pickup.
6. On private cockpit workstation, create only public enrollment pins `~/.config/pi-cockpit/approval/enrollment.json` (0600/parent0700), matching this record, version1/enabledtrue (pins schema omits `confirmationMode`). Keep existing local key unchanged. Metadata journal directory `~/.local/state/pi-cockpit/openrig-approvals` 0700 only when used; no question/decision/proof cache.
7. Bounded **manual experimental profile-link activation**, not NixOS/Home Manager switch (authentic nixconfig Git metadata still missing). Record existing symlink targets, then atomically update ONLY:
   - `~/.config/pi-cockpit/nix-managed/openrig-monitor` → `/nix/store/5f9aa0l1q649a2ic70sxx0aqpvk28bpx-pi-openrig-monitor`;
   - `~/.config/pi-cockpit/AGENTS.md` → `/nix/store/324pfmn9wqmwj1ky5cikxbm2nzk9dbzy-AGENTS.md`;
   - `~/.config/pi-cockpit/APPEND_SYSTEM.md` → `/nix/store/dgwddkh3yy9f74gnhbr1wnc265i2igzg-APPEND_SYSTEM.md`.
   Preserve original link metadata privately under `~/.config/pi-cockpit/approval/profile-links-before.json`0600; no auth/settings/provider/Signal/SOPS/kubeconfig files touched. A later managed activation may replace these overrides. No reload of Charles's current session without explicit approval; start a fresh profile session to load compatible instructions/tools.

Native public enrollment (proposed, **not installed**):

```json
{
  "version": 1,
  "origin": "openrig://host-fe4fbebe/01M5RXBPHP0TYSXFBG2X517M2Q",
  "rigId": "01M5RXBPHP0TYSXFBG2X517M2Q",
  "principal": "charles@external",
  "brokerId": "pi-cockpit-charles",
  "keyId": "pi-cockpit-charles-v1",
  "publicKeyPem": "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEATjulyreUGDt/F+kSXKNQjAnDc1Rq1DqGapbz5c2orbc=\n-----END PUBLIC KEY-----\n",
  "allowedOwners": ["agent-engineering-lead@luhono"],
  "confirmationMode": "enrolled-cockpit-exact-confirmation"
}
```

SPKI DER SHA256 `3914ab3ea276c7ae6327829be78bbc7efcb76a69e2f3d566b0a9a44181bc4555`. Explicit enrollment acceptance must acknowledge **same-UID compromise risk**: a software key authenticates this enrolled cockpit and its confirmation attestation, not independent physical human presence. Never label it `human-proof:v1`. Enrollment/installation authorizes **zero decisions**.

## Stage-2 rollback / revocation / recovery limits

Quiesce connector clients and Native writes; settle/check any in-flight request IDs and durable receipts before touching authority. File deletion alone does not invalidate a running cached configuration/coordinator. Disable client pins/session; use normal Native registrar to archive the new human binding while compatible daemon can prove pending state. No force on unknown or human-owned pending work. If unreachable, pause and recover a compatible approval-disabled daemon (default config absent/disabled) under the approved maintenance scope, then revalidate normal archive preconditions; if still indeterminate or work exists, hold and ask Charles, not fabricated removal.

Only after safe binding retirement/clean stop, disable new public config, restore exact old launcher target and start original code/runtime with no kernel. Retain migration118 tables/triggers, key purpose, action/audit/revision/receipt history and ALL later queue changes. **Never restore pre118.sqlite over intervening decisions, drop migration118, delete receipts or replay an uncertain decision.** Old source boot on retained schema is tested, not arbitrary downgrade compatibility or every workload. The old Node defects return on old-runtime rollback. Keep candidate payload/approved read-only audit tooling available for retired receipt inspection; old CLI lacks the receipt command. Do not falsely promise that retired authenticated receipt access still works after registrar removal.

Restore recorded local module/policy links and disable public pins if rolling back client activation; do not delete/reinitialize the private key. Stale `write.lock`: fail closed, verify no owner process or active request, inspect only metadata and recover original request receipt; any repair/deletion needs separate exact approval. Retain metadata indefinitely pending an explicit retention decision; no automatic pruning of uncertain IDs/receipts. Best-effort notification is not delivery/pickup: after an eventual confirmed decision, inspect durable state then read-only owner/work status; another dispatch needs its own exact-message consent.

## Stage 3 — first decision, NOT included in either setup approval

Fetch a live exact question freshly and explicitly on demand. Show complete question, rig/owner, revision/digest, enrolled signer/assurance and immutable decision. Scroll-gated exact Confirm, post-confirm capability/enrollment/revision check and atomic Native CAS/receipt verification. Plan mode/cancel/abort/no UI refuse signing. Recover an uncertain request by the original ID rather than re-signing. Historical question text/digest, local key creation, staged files, enrollment, successful SSH and notifications are never approval to resolve it.
