# Discoverable question replies

## Scope and status

Implemented and tested locally at Charles's request. Charles separately confirmed the exact scoped monitor-link activation; it is now installed on disk. Run `/reload` to load it in Pi. No queue decision, dispatch, Native/enrollment change, provider/model change, theme change, or daemon restart is part of this update.

- `/openrig questions`: choose a request, then use **Reply…** or **Close**.
- `/openrig inspect ID`: the same viewer and Reply action.
- `/openrig reply ID`: direct free-form reply drafting.
- `/openrig approve ID`: retained as an alias, not restricted to affirmative answers.

Opening or closing the viewer only reads. Reply begins drafting; it does not sign or submit. The existing distinct exact-question/immutable-answer review, both Review/Details gates, and explicit final Confirm remain mandatory. Recorded resolution is not proof of owner pickup.

## Safety

The viewer and both command names share `replyToQuestion`. After leaving the viewer, it refreshes the bounded listing and fetches exact detail again before showing the draft composer. The fresh owner/update are passed to the existing coordinator. Changes after drafting remain subject to existing native preview and atomic generation/revision/digest guards; a different question is never silently signed.

The helper checks TUI/UI, cancellation and current decision-tool availability before drafting and again after typing, before loading approval pins. Existing coordinator capability/enrollment/scope checks, final review, signer guards, ambiguous-outcome recovery and verified receipt checks are unchanged. Reply does not extend the enrolled owner's scope. There is no informational-message or direct-database fallback. Drafts are not copied into the model conversation or a new persistence cache.

## Validation

- Nix `checks.x86_64-linux.pi-cockpit-delegation-and-plan-mode`: **47/47 passed**, including four new integration cases: viewer Reply with changed-source refresh and cancellation; Close without drafting; plan blocking and plan changes while typing; direct reply/legacy approve equivalence.
- Existing exact-byte composer, full two-view confirmation, cancellation/abort, stale request, no-conversation-injection, private metadata and plan-mode tests remain passing.
- All four scoped source/docs files passed whitespace checks and a redacted Gitleaks directory scan; no authentication/key/state files were scanned.
- Initial new-test run failed because test UI stubs omitted `setWidget`. Corrected the stubs and isolated notification metadata in temporary fixture directories; retained initial log `/tmp/openrig-reply-ui-tests.log` and passing rerun `/tmp/openrig-reply-ui-tests-rerun.log`. No production workaround was introduced.
- `approval.ts`, `approval-io.ts` and `core.ts` are byte-identical between the installed compact UI and this candidate. No new Native/cryptographic protocol claim is made; prior protocol evidence is not a new live decision test.
- Repository commands still report no Git metadata at `/home/char0/nixconfig`. These are source/build checks, not authentic Git provenance or full release certification. No commit or publication.

## Candidate and activation boundary

Previous monitor (rollback): `/nix/store/g3v3jk4hi34z58ql1y5mqbv1ckl9gs4n-pi-openrig-monitor`.

Activated monitor: `/nix/store/j2jdd9jjjr0p4572nid1yfqa2rpv0d03-pi-openrig-monitor`.

Candidate `index.ts` SHA256: `87620850925f6f1897698ed3200f43d76a78a4d088cb886ead85dd8afa47ef19`.

Test output: `/nix/store/82m1fwykw8y287bl5xy6vn6zv4csbp47-pi-cockpit-delegation-and-plan-mode-tests`.

Completed activation changed only `~/.config/pi-cockpit/nix-managed/openrig-monitor`, with guarded old-target/hash checks, atomic replacement and private rollback path/hash/timestamp metadata at `/tmp/openrig-reply-ui-activation-result.json` (0600). The helper `/tmp/openrig-reply-ui-activate.py` passed six synthetic cases (successful fixture activation; refusal on target drift, existing receipt, unsafe parent, candidate hash drift and symlinked parent) and real read-only preflight before the approved apply. The installed link was verified after replacement. No Home Manager/NixOS activation or automatic reload occurred. Charles runs `/reload` to load the new UI; this does not submit a decision.
