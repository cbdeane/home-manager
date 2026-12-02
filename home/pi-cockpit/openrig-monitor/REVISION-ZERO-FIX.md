# Client revision-zero correction

First selected live preview was refused with `native_preview_invalid` before Confirm/signing/reservation. Read-only invariant checks showed all item/owner/blocker/time/digest/fullness checks match; native revision was generation plus `.0`. Migration118 deliberately seeds existing rows at revision0 (new inserts also start0); client regex wrongly required positive revisions.

Only production change: canonical suffix `(?:0|[1-9]\\d{0,15})` in the existing revision validator, instead of positive-only. No malformed/negative/leading-zero acceptance, owner/digest/revision CAS bypass or server/row change.

Evidence:
- Regression tests fail before correction and pass afterward; valid0 reaches exact Confirm, cancellation never signs/reserves; malformed revisions refuse before UI;0→1 between review and dispatch refuses stale before signing.
-12 IO/coordinator cases pass; full Nix cockpit check30/30 passes, output `/nix/store/z58mz2nwrgz36d2v6rcfkj6c09g5gbx0-pi-cockpit-delegation-and-plan-mode-tests`.
- Existing17-case Commander/Hono/in-memory SQLite protocol suite passes unchanged, and all17 pass with a **synthetic fixture-only** revision0 seed simulating backfill. Includes real fixture signing/CAS/receipt verification/recovery. No real key/home/network/production DB involved; no live-row counter manipulation.
- Exact built monitor `/nix/store/7b5wb8qn4f1q2j2n8wbz6h8c6gam4zv7-pi-openrig-monitor`; approval.ts SHA256 `bf61a528e628d197a444543c5c4563062118374adf6367b6db7f3d217dfd8953`; other three modules byte-identical to previous build5f9aa0.

Charles separately confirmed changing ONLY `~/.config/pi-cockpit/nix-managed/openrig-monitor` from previous5f9aa0 store build to7b5wb8. Atomic link replacement and parent sync verified. Receipt `/tmp/openrig-key-baseline-jj_ddguo/revision-zero-activation-result.json`. No server/restart/config/enrollment/pins/private-key access/signature/queue decision. **This session not automatically reloaded**: user reload is needed before the tool uses new code. Every live decision still needs a fresh exact review/Confirm and verified Native receipt. Reload/activation consent is not decision consent.

Rollback: restore the previous5f9aa0 link (zero revisions refuse again), not any data/DB restoration. This record contains no question/decision/proof transcript.
