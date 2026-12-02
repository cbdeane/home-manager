# Validation record — 2026-10-26

## Compact UI + Dracula — separately approved local activation

`COMPACT-UI.md` records the Pi-only compact/color update. Final scoped checks:43/43 Nix tests (actual Pi theme loader plus settings-merge preservation included),18+18 native protocol cases, actual isolated Dracula RGB/compact sidebar/typed-answer/two-view-confirm/native receipt smoke. Implementation/testing made no live changes. Charles subsequently separately approved the exact local activation: monitor/theme links plus settings.theme=dracula, atomic/lock/hash checked, all unrelated settings verified preserved. No reload or live queue operation; desktop themes untouched. Rollback metadata `/tmp/pi-compact-ui-activation-result.json` contains only paths/hashes/prior theme/timestamps. Prior authorization-origin decision was separately confirmed and committed at21:32:47.804Z, action `01M5X22NT06VANSN4D132200R2`, verified receipt. Existing release/history qualifications remain.

## Prior readable review update — separately approved local link activation

`REVIEW-UI.md` records the local bordered reader/answer selector/typed-editor update and receipt-ID argument-boundary correction. Final candidate:36/36 Nix cases,18/18 real native protocol cases for each positive/fixture-zero revision and isolated real-Pi typed-answer/signing/receipt smoke. An initial incomplete run was retained and deterministically classified as an existing leading-hyphen-ID Commander parsing defect before fixing it. No live request/signature/resolution occurred. After validation, Charles separately approved changing only the local monitor link to `/nix/store/sdhdvdlczaw62nzmlkhpvgviflps12wb-pi-openrig-monitor`; hash/precondition checks, atomic replacement and parent sync completed. Prior immediate/effective targets are retained in `/tmp/openrig-review-ui-activation-result.json`. No reload, broad activation, Native/config/pins/key change or queue action. User-controlled `/reload` remains required. Existing release/provenance qualifications remain; the previous exact live confirmation was cancelled, not committed.

## Latest actual boundary — Stage2 completed

Exact Stage2 and separate Native home/backups mode0775→0700 changes were subsequently confirmed and completed. See `CUTOVER-RECEIPT.md`: coherent private pre118 backup, matching clean old shutdown; newPID1791187/Node24.22.1, public root config/genuine enrollment, atomic fixed launcher, zero kernel rigs, all14 running canonical seats/panePIDs preserved; local public pins/three approved links installed and actual client read-only capability handshake passes. Existing signer bytes never read/transferred; no signature, question fetched, queue decision, current-session reload or broad Nix activation. Fresh profile session required. The earlier boundaries below are historical, NOT fresh authorization.

## Prior actual boundary (before separately approved Stage2)

Separately approved **local key creation** and **Stage1 inert remote staging** are complete. Charles explicitly approved Stage1 only and its direct-home incoming-folder amendment. No public key transfer/enrollment, active Native replacement/restart, launcher change, Nix activation, Pi reload, live signature or queue decision occurred. Creation metadata `2026-10-26T05:46:52.878Z`, directory 0700/key 0600, current UID and one-link metadata verified. Private bytes stayed in the initializer; initialization directories were synced. No real pins/journal were created.

Public SPKI DER SHA-256 fingerprint: `3914ab3ea276c7ae6327829be78bbc7efcb76a69e2f3d566b0a9a44181bc4555`.

The selected assurance is **enrolled software connector confirmation**, `cockpit-confirmed:v1`, not independent human presence. No per-decision password, but each exact decision still requires Confirm. See `DEPLOYMENT-PROPOSAL.md`; it is not authorization.

## Latest complete suites: proposed Node 24.22.1, equipped isolated fixture

Clean `df1c1517f03a403fb468523be1c563d489209a1d` baseline and candidate ran separately, from each proper workspace cwd, with canonical Git executable modes, tmux/procps/nc/curl/Git/Python/rsync and tini PID1 reaping. Four workers per workspace; 8 GiB memory/2,048 PID cap, read-only root/input/runtime, writable private temporary HOME/workspace, network none. No host credentials, private key/state, SSH socket or browser profile mounted.

| Phase | Baseline passed | Candidate passed | Latest failed | Pending/skipped in each |
| --- | ---: | ---: | ---: | ---: |
| repository scripts, full install gate opted in | 305 | 305 | 0 | 0 |
| daemon | 18,841 | 18,927 | 0 | 34 reported pending |
| CLI | 5,053 | 5,063 | 0 | 23 |
| TUI | 1,051 | 1,051 | 0 | 0 |
| UI, separately rerun full workspace | 1,745 | 1,745 | 0 | 1 |

The daemon reporter totals are 18,880/18,966; CLI 5,076/5,086. Preserve framework accounting rather than calling every total a passed case. All **96 additional cases pass**. Full repository run also passes the 436-reference check (six external authorities unchecked), docs guard, skill mirror and 57 context packs. Builds pass throughout; all-workspace lint separately passed.

**Transient retained:** the first four-job parallel frontend run failed one candidate `specs-tree-view-sidebar.test.tsx` case (collapsed section while waiting for an async leaf); baseline passed. No UI production/test code changed. A controlled separate full UI rerun passed 1745/one skipped in BOTH cohorts. Keep the original failure report; this is a timing-risk qualification, not evidence that every earlier run was green or a reason to silently fix unrelated UI code. A controlled **pinned baseline** probe adding only50ms mock-fetch latency in a disposable test copy reproduces the identical missing leaf/collapsed section. The test treats an absent leaf as collapsed even while library data is loading. The intentional-red probe is retained, NOT counted as a passing suite; source UI/test remains unchanged. Classification is an existing loading/toggle test race, not an approval-path regression; broad release certification remains qualified.

## Why current target Node 24.11.1 is NOT the release runtime

With the same equipped fixture, current-target Node 24.11.1 gives one identical daemon failure in both cohorts (`abc` becomes `acb` after left-arrow editing); CLI passes fully. Full repository runs time out at 480s after two symlink-removal test failures. A focused TAP run preserves `ERR_FS_EISDIR` at the test's `rmSync` call and a leaked fake-npm wait after the assertion.

Minimal programs importing **only Node standard libraries**, no OpenRig, reproduce both defects:

- readline/PassThrough input `ac ESC[D b CR`: 24.11.1 returns `acb`, 24.22.1 returns `abc`; removing an own `_ttyWrite` override is irrelevant (none exists).
- `fs.rmSync(directorySymlink, {force:true})`: 24.11.1 throws `ERR_FS_EISDIR`, 24.22.1 removes the link normally.

No unrelated OpenRig fix was made. Old-runtime failures/timeouts are retained, not waived. Proposed live setup must explicitly approve a **side-by-side, OpenRig-only Node 24.22.1 runtime**; no live runtime has changed. Passing newer-runtime results must never be represented as passing current 24.11.1 gates.

Official Linux x64 Node archive SHA-256s, checked against nodejs.org HTTPS `SHASUMS256.txt` (not independent PGP verification):

- 24.11.1: `60e3b0a8500819514aca603487c254298cd776de0698d3cd08f11dba5b8289a8`.
- 24.22.1: `6c172a9ab6718f7b801fb5a7bd486af2ee5e32758086a04b84fcce2aa77095e6`.

Fixture base image remains pinned `docker.io/library/node@sha256:2dd9a4f758e173b65fee15388f7706af6fb01ef50cf7a2c0538711d67a6981ae`, with the actual checked official target/release binaries mounted read-only and selected explicitly. Public Nix fixture tools: `/nix/store/pin3c9kmbr9ncchy9jnj6z1fiqnlkrhn-openrig-release-fixture-tools`.

## Clean production payload and process/maintenance proof

The previous linked-dependency smoke is superseded by a **fresh public npm production install**: 115 packages, no workspace dependency links, locked complete dependency tree. Acquisition ran without account credentials/config and with lifecycle scripts disabled; registry native prebuilds remain integrity-bound to npm package tarballs. Explicit postinstall ABI/full CLI help/native process checks then ran offline. Separately, BOTH cohorts pass the unmodified four-case pack/install gate with `RUN_TESTBED_PACK_GATE=1`, including normal install lifecycle and daemon-backed registration.

| Artifact | SHA-256 |
| --- | --- |
| original dirty 0.6.14 CLI tarball, 7,746,232 bytes | `7c2ba982f21cc7dfd9f90d67e031cc7e067641f22e7c10bf67ca367454d8cd49` |
| locked self-contained production bundle, 31,566,577 bytes | `7146937764e5c1f6710e80a33b76b7dd695272b236ca5b40f973e023f60510c1` |
| production package-lock | `0e994507d12c2786c6be2984854e694c454fdf66e009d5ca5ca5a1927b77416c` |
| original source lock | `aef131638b3218cd1fd7e0cec867a1c391ce25990d4643571082f56ca36dbdac` |

On **both** 24.11.1 and 24.22.1 the actual extracted production package passes:

- genuine compiled `gateway human add` cockpit registration, root-owned config loader, actual daemon startup and compiled approval CLI argv/stdin;
- real fixture signer/journal → native SQLite/audit/receipt, same-action recovery, metadata-only journal;
- explicit no-kernel assertion and matching **clean shutdown receipt**, no force-kill counted as success;
- coherent backup through official SQLite backup API from a **read-only** source connection, backup integrity/action/state checks (fixture only, no production DB helper invoked);
- exact synthetic owned seat and unrelated tmux pane PIDs survive stop;
- normal Native registrar archives the cockpit binding, then original pinned baseline daemon boots the already-migrated DB, preserves the committed action/receipt/state, stops cleanly and preserves those panes. No DB restoration or dropped migration tables.

Rollback test baseline is rebuilt from pinned public source with its workspace dependencies, not a byte-for-byte copy of the live old prefix. Fixture daemon runs as container UID0 to exercise root config ownership; actual target UID1000 addon/OS compatibility was subsequently verified by the approved Stage1 below. Future Native config UID1000 readability remains a pre-start Stage2 check. These dry-runs do not guarantee every live seat/wake behavior.

The tarball is still an **uncommitted experimental dirty build**, not a published immutable release commit or a substance-gate publication verdict. Production bundle contains no real key/enrollment/approval data. Temporary fixture keys/data are removed; the real local key is distinct and was never mounted in these containers.

## Cockpit and historical evidence

- Nix cockpit **28/28** pass: signer/private files, metadata concurrency/recovery, exact review, plan/no-UI/cancel/abort, stdin/size/UTF-8/time limits, hostile shell quoting, credential-environment canary and disabled agent/tunnel/local-command forwarding.
- Immutable four-module monitor `/nix/store/5f9aa0l1q649a2ic70sxx0aqpvk28bpx-pi-openrig-monitor` built, not activated.
- Actual isolated Pi TUI: copied built monitor with only SSH redirected to a synthetic adapter; early Enter refused, Escape cancelled, scroll-to-bottom Confirm yielded a verified real native fixture receipt. No model request, real SSH approval or active-session reload.
- 17 in-process cross-checkout protocol cases, 27-case connector and original 59 approval cases/concurrent workers pass. Full CLI comparison found and fixed missing lazy-loader registration; 20 selected lazy/connector/index cases pass.
- Earlier read-only board flake/system build and live fourteen-seat/request fingerprint checks are historical. Earlier limited fixtures had 85 daemon/13 CLI shared failures and offline npm/curl failures; improved tooling, canonical modes/cache/reaping and runtime diagnosis supersede those limits, not the original observations.

## Target inventory and still-separate live gates

Read-only metadata at `2026-10-26T04:17:43Z`: `rig-control`, Native 0.6.14 clean base `df1c1517f03a403fb468523be1c563d489209a1d`, built `2026-10-21T05:06:10Z`, UID1000, observed PID1410, Node24.11.1 `/opt/node-v24.11.1-linux-x64/bin/node`, loopback `127.0.0.1:7433`, self-host `host-fe4fbebe`. Root-owned CLI target `/opt/openrig/lib/node_modules/@openrig/cli/dist/bin-wrapper.js`. No `openrig*` unit found; cgroup is a login-session scope. At `04:29:24Z`, fd-link metadata identifies `/home/char0/.openrig/openrig.sqlite`/WAL/SHM without reading DB contents. Revalidate, do not use an old PID as kill authority.

Authentic nixconfig Git metadata remains absent; no branch/history invented. Source scans are not Git-history verification or approval for a broad NixOS switch. The private cockpit refocus trace has no topology/work node; do not invent one or join the rig.

**Approved Stage1 completed:** exclusive root-owned inert production prefix `/opt/openrig-cockpit/7146937764e5c1f6710e80a33b76b7dd695272b236ca5b40f973e023f60510c1` and `/opt/node-v24.22.1-linux-x64` now exist on `rig-control`; parent `/opt/openrig-cockpit` was created safely. Actual-host sanitized UID1000 Node24.22.1 loads staged addon and passes `:memory:` SELECT/integrity checks (moduleABI137, SQLite3.53.4). Both public archive snapshots were hash/path/link checked before privileged extraction; helper first passed an isolated extraction/UID1000 ABI dry-run. No target npm or daemon execution. Original daemonPID1410, clean0.6.14/base and Node24.11.1 plus launcher unchanged afterward. Temporary direct-home incoming folder/copies removed; `.cache` not created. First read-only preflight had safely refused the absent cache parent; its replacement path received separate exact approval. Bounded receipt: `/tmp/openrig-key-baseline-jj_ddguo/stage1-result.json`. No production DB was opened or public key transferred.

Final scoped46-source-file whitespace/gitleaks checks pass, with no allowlist (initial generic-rule hit was a documented public SPKI digest, not a credential; label clarified). Fresh/cached Nix check output `/nix/store/f1y8vi2mjqd6kijfxl0sxql18afjj80a-pi-cockpit-delegation-and-plan-mode-tests` succeeds. Source checks are not repository-history verification.

Node activation, maintenance/backup/migration, genuine enrollment, local pins/module/policy activation and the first exact decision all remain separately gated. Commit is not owner pickup. Quiesce before rollback/revocation; preserve receipt/revision/audit history, never restore an old DB over later decisions. Retired receipt access, metadata retention/stale-lock handling and any real downgrade require the explicit procedures in the proposal. No live question was resolved by this work.
