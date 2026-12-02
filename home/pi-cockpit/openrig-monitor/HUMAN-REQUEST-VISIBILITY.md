# Human-request discovery and delivery alerts

The Questions surface is read-only discovery, not an approval capability list.

## Included

- Existing canonical-seat requests blocked on literal `gate:human`.
- Active requests to the fixed human destination `charles@external`, originating from one of the fourteen canonical Luhono seats. Missing/null human intent retains Native's legacy decision meaning.
- Active human-directed updates whose delivery ledger reports `never-posted` or `transport-failed`; these are delivery alerts, not new authorization.

Foreign-rig sources, arbitrary external destinations, terminal rows and successfully delivered informational updates do not become Questions. Listing remains bounded and fails stale on malformed, incomplete or saturated results.

## Resolution boundary

External requests and delivery alerts are view-only. The viewer offers Close, not Reply. Explicit reply/approve aliases and the decision tool reject them before drafting, enrollment, signing or submission. No gateway retry, message fallback, new owner enrollment or queue repair is performed.

Canonical native human gates retain the existing exact-review path, enrolled-owner checks, unchanged-item preconditions and durable receipt requirements. Discovery alone grants none of those capabilities. The approval coordinator and signer/transport modules are unchanged.

## Refresh and notification behavior

Background refresh reads compact metadata only; exact bodies are loaded on explicit inspection. No background source content is injected into the model conversation.

Notification persistence contains only queue IDs, timestamps, attempted/notified status and a metadata status hash. Delivery verdict changes can notify even when Native's `tsUpdated` has not changed. Old ledgers migrate on the next eligible notification; no request body, summary, answer or credential is persisted. Ambiguous notification attempts are not automatically retried.

## Validation and installation

- 53 tests passed in `checks.x86_64-linux.pi-cockpit-delegation-and-plan-mode`, covering visibility, scope exclusion, metadata drift/migration, read-only viewer and command/tool denial, and existing approval/plan/UI guards.
- Seven isolated local activation guards passed, including Home Manager link indirection.
- A live read-only probe using the built core found the previously omitted human request and validated its exact detail as view-only. No queue write or signature.
- Only the local monitor link was switched; no NixOS/Home Manager system switch, Native restart, credential change, queue decision, commit or push.
- Existing Pi sessions must use `/reload`, then `/openrig questions`. The installed artifact does not replace already loaded JavaScript modules automatically.

This fixes visibility, not the underlying review-backend login or the unsupported external decision contract. It is not full release certification. The pre-existing missing Git metadata in the local nixconfig tree remains unresolved.
