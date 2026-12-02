# Recommended answer choices and direct external answers — local candidate

**Not activated or enrolled for live answers.** Implementation/testing approval does not authorize deployment or answering a real request. The installed external-human visibility path remains view-only until separately approved package/scope/UI activation. Existing gate `resolve` authorization is not widened.

## User flow

1. Open Questions and inspect an exact request. Recovery/delivery alerts count separately and may only navigate to the uniquely matched same-source/same-recipient underlying question; they cannot become independent questionnaires, even through a legacy gate-shaped row.
2. For a genuinely source-authored structured question, preserve its options and attribute Recommended to the requester. For a prose-only question, the assistant may explicitly prepare 2–4 volatile, fingerprint-bound suggestions with exactly one **Recommended by cockpit**. The assistant's suggestions are not a requester recommendation, preapproval or dispatch.
3. The last option is always **Type a response…**. Escape cancels. Choosing/typing only creates a draft. Multi-question source sets retain all responses as whole text, not forged Native button clicks.
4. Read both complete Review and Details (exact question, requester/recipient, source/delivery evidence, source revision/digest, public signer identity and literal UTF-8/JSON response), then separately Confirm. Early Enter, incomplete review, abort, no UI or plan mode does not sign or write.
5. Recheck exact native capabilities and source after confirmation. Sign only then; Native independently checks current scope/generation/revision/digest and writes one correlated response plus the request closure and durable answer audit atomically.
6. Report only verified commit metadata. Native wake is best effort, not delivery/pickup, login renewal, validation clearance or release permission.

`openrig_prepare_answer_options` holds at most16 drafts in memory for ten minutes. It binds the entire inspected source/delivery fingerprint and exact available Native revision, invalidates on any drift including ABA, and cannot replace source-authored options. It does not persist question/answer suggestions. `openrig_answer_human_request` is the separate exact interactive write path. The new path requires a fresh versioned non-plan-state acknowledgment from the paired plan plugin **and** the legacy resolve tool's write sentinel. Direct commands cannot bypass an enabled plan by re-enabling tools. Missing/older/malformed/conflicting plan-state reports leave new answers disabled, so deploy and reload both modules together.

## Native boundary and recovery

The paired checkout `/home/char0/projects/openrig-approval-path/docs/reference/cockpit-answer.md` specifies `openrig-cockpit-answer-v1`, verb `answer`, the distinct signing domain, separate root `allowedRequesters`, native generation/revision/delivery binding, additive migration119 and native audit verification. Root `/etc/openrig/cockpit-answer.json` and private public pins `~/.config/pi-cockpit/approval/answer-enrollment.json` are independent of existing `cockpit-approval.json` / `enrollment.json`. No key, identity or broker is created by opening the UI.

Only eligible pending unblocked direct human decisions from explicitly enrolled canonical requesting sources can be answered. Informational updates, recovery IDs, foreign/archived/ambiguous sources, terminal states and existing partial Native button-answer sets fail closed. Complete an existing partial button set through its original Native path.

The dedicated signer remains protected; no new real key has been read or initialized for this work. Assurance is `cockpit-confirmed:v1`, connector-attested exact interactive confirmation, not independent human-presence proof. Private state under `~/.local/state/pi-cockpit/openrig-answers` stores only ID/hash/time/status/receipt metadata. Native owns its own work question, exact answer, signed authorization and native transition/event audit; private cockpit history is never exported.

Unknown submission results trigger one read-only recovery lookup for the **same** request ID. Never automatically re-sign or re-submit. `/openrig answer-receipt REQUEST_ID` recovers the new Native answer; `/openrig receipt REQUEST_ID` remains the older gate path. Conflicting/invalid/missing evidence remains pending; only a verified matching precommit rejection clears its reservation. Existing receipt recovery does not nudge/resend the reply.

## Validation and deployment limits

Evidence is kept in private synthetic fixtures under `/tmp/openrig-cockpit-answer-results` and related logs. Actual Pi1.4.0 TUI testing uses an isolated HOME/profile, offline/no built-in tools/no context files, a local synthetic SSH replacement, a genuine Native test registrar and a generated synthetic protected signer. It verifies Recommended, Type a response, Escape/early Enter, mandatory full Review/Details and Native durable evidence. It makes no model/provider call and does not read production credentials or join the rig. Automated fixture confirmation is not human-presence evidence.

Broad daemon validation identified an undeclared migration-fixture exclusion and undeclared new native transactional writer, corrected by explicit policy entries without weakening the guard. A minimal PID namespace needed real owned idle processes for an unchanged process-enumeration test; no fake ps output or production-code workaround. A legacy generic-proposal cancellation fixture was corrected from malformed string-array options to a prose-only source; malformed authored options still fail closed.

Final packaged validation and the hash-pinned deployment proposal are recorded in `ANSWER-DEPLOYMENT.md` when available; neither is deployment consent. Do not activate links/public pins, install root answer scope, stage on the work host, restart Native, create snapshots, dispatch tasks, renew credentials, commit/push or answer any real request on the strength of local tests. No broad Nix/Home Manager activation is included.
