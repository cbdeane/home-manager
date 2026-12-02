# External-human resolution: investigated native boundary

Latest status: **exactly approved setup installed and enrolled**, capabilities and installed client read-only handshake verified; see `CUTOVER-RECEIPT.md`. Current session NOT reloaded; fresh profile session required. No live signature or queue resolution. Historical investigation/candidate boundaries below are not fresh authority. Target: OpenRig 0.6.14 on `rig-control`, rig `luhono` (`01M5RXBPHP0TYSXFBG2X517M2Q`). This is not approval to change that installation, register a human, provision keys, restart the daemon or resolve any live row.

Latest deployment evidence and guarded staging/cutover/rollback proposal: `VALIDATION.md` and `DEPLOYMENT-PROPOSAL.md`. Latest complete equipped suites pass on proposed Node24.22.1, with an earlier parallel UI timing failure retained. Current Node24.11.1's independent standard-library defects are not waived. Clean production bundle/actual process, normal registrar, coherent backup, clean stop, synthetic seat survival and old-code startup with retained receipts are tested locally. Separately approved inert Stage1 staging and actual target UID1000 in-memory ABI checks now pass (Node24.22.1,ABI137,SQLite3.53.4); original daemonPID1410/Node24.11.1/launcher unchanged and incoming copies removed. Public key transfer, enrollment, activation/restart and every decision remain unapproved. Controlled delayed-fetch baseline probe reproduces the sidebar test race; no UI source fix or unqualified release claim.

## Investigated installed-boundary evidence (historical read-only inventory)

Installed source root: `/opt/openrig/lib/node_modules/@openrig/cli/daemon/dist/`.

| Source | Finding |
| --- | --- |
| `domain/human-route-enforcer.js:29` | The legacy human-seat predicate matches only `human[-…]@(kernel|host)`. It does **not** recognize the board's literal `gate:human` blocker, so the existing native resolve verb also has a shape-compatibility gap. |
| `domain/gateway/human-registry.js:25`, `human-registry.d.ts` | Connector kinds are closed to `slack`; human fragments require at least one binding and exactly one primary. No supported cockpit/SSH identity binding exists. |
| `domain/gateway/human-readiness.js` | Readiness is wired specifically to Slack. Adding an enum spelling alone would not create a working connector or verified inbound identity. |
| `domain/plugin-discovery-service.d.ts` | Plugin inventory describes agent-runtime skills/hooks/MCP declarations, not an injectable authenticated daemon action route. No suitable daemon route hot-loading mechanism was found in this interface. |
| `startup.js:2373–2385` | Slack inbound resolver and gateway subsystem are composed in-process at startup. |
| `routes/mission-control.js:230–240,302–316` | The browser body's actor is explicitly `claimed:v1`. The action route forwards no expected version, owner or question digest. |
| `domain/mission-control/mission-control-write-contract.js:276–328` | `resolveParked` checks current existence/human-blocked state before its transaction, then transitions the row and records decision/audit/events in a notify-envelope transaction. No expected-row guard exists. |
| `domain/event-bus.js:79–101` | `withNotifyEnvelope` owns the synchronous database transaction and post-commit event draining. An unchanged-row guard belongs *inside* this callback, not in a cockpit pre-read. |
| `domain/queue-repository.js:2610–2635` | `recordHumanAnswer` is a separate Slack structured-question path for pending human-owned decisions. It is not a resolver for an engineering-owner row blocked on `gate:human`. It must not be repurposed as a shortcut. |

The exact inspected write-contract file has SHA-256:

```
64a0beeeafe37fdc15253625909d90df6bc0fb10a03dcc2e802b638f3b8ef5c6
```

### Reproducible isolated negative tests

`research/probe-native-contract.mjs` loads only a local copy of that pinned source file using VM modules and explicit stub dependencies. It constructs no native database, daemon, transport or credential store. It refuses a different source hash. Run:

```sh
node --experimental-vm-modules research/probe-native-contract.mjs /path/to/inspected/mission-control-write-contract.js
```

Verified observations:

The probe uses a legacy `human-review@kernel` blocker and a stub reproducing the exact installed human-seat regex; it does not assume that native resolve accepts `gate:human`.

1. A fixture whose question/timestamp changed is still resolved even if the caller passes `expectedDestination`, `expectedUpdatedAt` and `expectedFingerprint`: these fields are ignored by the unmodified contract.
2. An injected change of owner/question at the pre-read/transaction seam is not rejected; the recorded before/after snapshots can name different owners. This is a **mocked seam test**, not a real SQLite concurrency stress test.
3. A blank decision is rejected before any fixture transition.

No live resolution request was sent. The negative tests demonstrate why a client pre-read and a confirmation dialog cannot repair the current native contract.

## Superseding product choice: one-time cockpit key enrollment

Charles selected dedicated machine/cockpit keys and lightweight exact-decision confirmation, not a password for every decision. The local candidate now implements this distinct trusted-software mode: `openrig-cockpit-confirmation-v1`, enrollment purpose `enrolled-cockpit-exact-confirmation`, native provenance `cockpit-confirmed:v1`. It authenticates the enrolled connector's attestation of interactive confirmation, **not independent human-presence proof**. A compromised same-UID cockpit process can misuse a software key; enrollment must explicitly accept that boundary.

The paired native source now has root-owned public configuration, genuine registry binding lookup, topology/owner scope, additive migration 118, startup opt-in, dedicated capabilities/preview/resolve/receipt routes and stdin-only fixed-loopback CLI. Cockpit source has exact scrollable confirmation, key/pin checks, bounded fixed-host SSH/stdin, private minimal recovery metadata, native receipt verification and plan/no-UI/cancel/abort guards. None is enabled on the live rig. Charles separately approved local-only key creation afterward; enrollment, transfer, installation and a live decision remain separately gated.

The independent-broker design below is retained as the **stronger historical alternative**, not an imposed password/key-isolation requirement for the selected dev workflow. The shared atomic CAS/receipt requirements remain mandatory in either mode. See the paired checkout's `KEY-CONNECTOR-PLAN.md` and `LOCAL-HUMAN-APPROVAL.md` for the current implementation and gaps.

## Original stronger-broker implementation boundary (historical alternative)

Keep the live read-only extension and fail-closed resolver disabled for writes until BOTH native capabilities below are available. Prepare an isolated upstream-compatible patch and tests first. Do not patch the running `dist` files, write directly to the rig database, launch a second writer against the production database or register a fabricated connector.

### 1. Genuine external human principal and proof

Add an explicit, documented cockpit-human connector/principal rather than borrowing a seat/session identity. Registry admission, inbound verification, readiness and provenance must all agree on this type.

- Enrollment is a separate exact human-confirmed rig configuration change. It binds a principal (e.g. Charles's registered external address) to a verifier and restricted scope. Actor identity is derived from this binding, never accepted from outbound message prose or an arbitrary `actorSession`.
- Use a dedicated authenticated human-confirmation broker. It must independently display the full question, rig, row, owner, revision and exact decision and require interactive confirmation before issuing a narrow authorization proof. A general signing tool callable by the model is **not** a human-approval mechanism.
- The broker's signing authority must be inaccessible to the assistant's general file/shell tools. A normal `0600` key owned by the same UID as Pi does not satisfy this isolation. A protected service or appropriately constrained hardware-backed design needs a separate concrete review and enrollment approval.
- A proposed proof envelope binds protocol/version, rig and origin daemon identity, registered principal/key identifier, verb `resolve`, qitem ID, expected owner/revision/question digest, exact decision bytes, nonce and short expiry. Define one canonical serialization, strict size bounds and accepted clock skew; never trim/rewrite decision text after the user confirms it.
- Native verification derives the human principal and records explicit verified-human provenance. It must not relabel `claimed:v1` or caller-set session headers as verified authority. Extend closed provenance schemas/consumers deliberately if required.
- No cockpit history, unrelated facts, contacts, memory, credentials or terminal transcripts accompany the envelope. Only the specifically approved question/decision and scoped metadata cross this boundary.

The confirmation broker, key custody and concrete enrollment procedure are **not yet implemented or selected**. A Pi `ask_user` response or SSH success alone does not establish these remote contracts.

### 2. Native compare-and-resolve with durable receipt

Extend the existing mission-control resolve contract; do not create a competing queue write path.

Within the same `withNotifyEnvelope` transaction:

1. Check authenticated principal, allowed rig/verb, expiry and proof scope. A prior identical request may return its existing receipt; the same nonce/request ID with different contents must fail.
2. Read the row **inside** this transaction. Require the exact qitem, original owner, native monotonic revision, question digest, `state=blocked` and the exact human blocker shown for approval.
3. Reject an owner/revision/body/blocker change, disappearance or non-human/non-blocked state without changing the row, audit log, nonce ledger or wake intent. A stale/conflict response requires a fresh human review, not automatic retry with replacement preconditions.
4. Transition to `in-progress` while preserving ownership. Write the exact approved decision, authenticated principal/provenance, before/after snapshots, proof/request digest, durable receipt and events atomically.
5. Drain events and perform the existing owner notification only after commit. Delivery failure does not erase the decision. Idempotent receipt retries must not make another transition or notification intent.

Use a **real native monotonic revision** or equivalent comprehensive server token. Timestamp-only comparison can miss same-millisecond changes, and not every existing direct-update path necessarily advances `tsUpdated`. Inventory all queue writers and structured-question updates before selecting the revision mechanism. The current cockpit fingerprint is a display check, not a production native CAS token.

An uncertain network result must be reconciled through a native receipt lookup matching principal/request ID/payload digest and resulting transition/action ID. Do not infer success from a notification or lost SSH response. Local persistence remains minimal ID/timestamp/receipt metadata, not decision/question transcripts; authoritative audit data belongs to the native queue contract.

## Offline acceptance suite before any deployment proposal

- Trusted principal accepted; unknown/revoked key, mismatched rig/origin/verb, forged signature, arbitrary actor, expired proof and unavailable broker refused.
- Full question and exact decision displayed by the trusted broker; cancellation and noninteractive operation create no proof or write.
- Independent changes of owner, revision, body, structured question/options, source, blocker or state reject without partial transition/audit/receipt/wake.
- Real SQLite interleaving with independent connections confirms stale snapshots cannot commit; same-millisecond edits and question-change/revert cases cannot pass an old revision.
- Same proof submitted concurrently causes one transition and one durable receipt; identical retry recovers that receipt, changed payload with reused nonce fails.
- Failure injection at every transaction stage rolls back all durable changes. Lost post-commit response recovers by receipt; notification failure preserves committed evidence.
- Registered human attribution survives route/relay, audit and transition readers; legacy claimed messages stay visibly unverified.
- Existing CLI/UI/gateway behavior and schema migrations remain compatible. Read-only cockpit tests, plan-mode tests, Nix checks and isolated TUI loading continue to pass.

## Local candidate outcome

Charles separately approved preparing an **isolated local patch and tests**, followed by the enrolled-cockpit-key implementation direction. No live installation/enrollment/decision was authorized. The checkout is `/home/char0/projects/openrig-approval-path`, based on public `v0.6.14` at `df1c1517f03a403fb468523be1c563d489209a1d`, local branch `cockpit/external-human-approval-prototype`. No commit/push/publication or rig mutation occurred.

The prototype implements scoped Ed25519 verification tied to an explicit external-human binding, coherent review tokens, native in-transaction row/revision/question/owner/blocker guards, exact decision retention, verified provenance on audit AND transition, durable receipts checked against native evidence, and idempotent recovery. The special `gate:human` case is accepted only through the verified-proof method; the ordinary claimed/unsigned resolver was not widened.

The candidate now includes route/startup/CLI wiring, additive migration 118, root-pinned public enrollment configuration and native best-effort post-commit owner notification. The private cockpit has a dedicated software-key initializer/signer and exact-confirmation transport. Only the separately approved local key was initialized; no transfer/enrollment, activation, Native change or live use occurred. File-handling tests use temporary synthetic keys and clean them up. A machine key proves the connector, not independent human presence. It is not deployment-ready and does not unblock the live request.

Current validation: all-workspace build/lint, 126 focused native/CLI cases, the 27-case connector suite, **17** in-process cross-checkout protocol cases and **28** Nix cockpit tests pass. The lazy CLI catalog regression found by the full suite was fixed and all 20 selected lazy/connector/index cases pass. Separate **actual daemon/compiled CLI process**, **canonical extracted-package** and **actual Pi TUI** fixture checks now pass. The TUI checks early-Enter refusal, Escape cancellation and scroll-to-bottom Confirm through the real signer/native contract/SQLite receipt. Real SSH approval and live installation remain untested/unauthorized. A follow-up read-only-archive process check asserts daemon-only startup creates no kernel rig.

Fresh full compatible baseline comparisons add **86 daemon + 10 CLI passing cases with identical failed-case identities**, not full-green readiness: both cohorts still have 85 daemon and 13 CLI failures in the limited fixture. TUI is 1051/1051; UI is 1745 pass/one skipped in both. Runtime tools/executable modes/PID1 semantics and offline clean npm installation remain release-gate work. The tarball smoke uses linked existing dependencies, **not a clean install**. Fresh reference/docs/mirror/57-context-pack and scoped changed/untracked source scans pass. See `VALIDATION.md` and the paired checkout's `LOCAL-HUMAN-APPROVAL.md` for artifact identity, exact comparison limits and production prerequisites. Earlier workstation FHS failures and the root-invoked timeout remain historical, not waived. None of these experiments invoked a live resolve/send/claim/restart command.

## Deployment boundary

No safe daemon-route hot-load path was identified. A production patch may need a daemon restart/schema migration even if it does not restart seats. **Do not assume either is nondisruptive.** Prepare a separate exact deployment proposal naming `rig-control` / `luhono`, package revision, migrations, trust enrollment, expected impact, maintenance window and rollback consequences. Obtain Charles's approval before that mutation. Do not bundle the live decision into installation approval: resolving it requires its own exact confirmation against a fresh unchanged row.
