# Compact cockpit + Dracula

**Separately approved and activated locally:** Charles selected “Activate compact UI + Dracula” after validation. The monitor/theme links and only settings.theme were changed under the Pi settings lock with hash/precondition checks, atomic replacements and directory sync. Every unrelated settings field was verified preserved. Rollback metadata (paths/hashes/prior theme only) is `/tmp/pi-compact-ui-activation-result.json`, mode0600. No reload, desktop/server/queue action occurred; user `/reload` required. The pre-activation account below is historical.

## Scope and boundary

Charles requested compact review/tool interfaces and a compact colored top-right
box, then clarified that Dracula is for **Pi only**; the desktop/apps are already
themed. This work makes no desktop/application theme or infrastructure changes.

Candidate monitor: `/nix/store/g3v3jk4hi34z58ql1y5mqbv1ckl9gs4n-pi-openrig-monitor`.
Candidate Pi theme: `/nix/store/xk2z101fsg45cv081rbjzv63cnavz1wf-dracula.json`.
Installed monitor remains `/nix/store/sdhdvdlczaw62nzmlkhpvgviflps12wb-pi-openrig-monitor`
until separately approved activation. No active setting/link/theme/reload, real
signature or queue action was changed during implementation and tests.

The earlier authorization-origin request was separately confirmed and committed
at `2026-10-26T21:32:47.804Z`, action `01M5X22NT06VANSN4D132200R2` with verified
receipt. This UI/theme work neither repeats that decision nor changes its scope.

## UI

- Sidebar is 40 columns, generally 4–8 content rows, not a per-seat/request dump.
  Green = fresh, yellow = human attention/unknown or blocked state, red = stale.
  At most two question summaries; remainder is a count. Fleet summarizes lifecycle
  and bounded activity counts separately; running never implies active work.
- One compact footer status replaces the duplicate below-editor widget. Read-only
  polling, stale retained-snapshot labeling, no focus capture, no transcript/model
  injection and explicit on-demand inspection remain.
- Tool calls/results render short labels/summaries by default. Expansion retains
  full raw results; errors and uncertain-outcome recovery IDs remain complete.
  Renderers use Pi's `ToolRenderContext.isError`, not a nonexistent result flag.
- Request/answer review separates prose from technical fields with **d** switching
  Review/Details. Draft details are optional; final exact confirmation requires
  both views to reach their bottom before Confirm enables. Switching and
  invalidation revoke previously rendered Confirm controls. No source fields,
  binding hashes, canonical decision bytes or safety guards were removed.
- Scalar source fields are inline; null human fields no longer dominate the main
  question view. Their exact values remain in Details. The immutable chosen answer
  and full native question prose are still shown, not silently summarized.
- Software-key attestation remains `cockpit-confirmed:v1`, not independent human
  presence. CAS/capability/revocation/plan/no-UI/abort/receipt guards are unchanged.

## Dracula

`home/pi-cockpit/dracula.json` defines every Pi theme role, including selection,
editor/thinking modes, Markdown, tool/diff/syntax colors and HTML export surfaces.
Purple `#bd93f9`, green `#50fa7b`, yellow `#f1fa8c`, red `#ff5555`; Dracula dark
background `#282a36`. Semantic colors automatically carry into native dialogs and
extensions using the active Pi theme. Truecolor and 256-color loading tested.

`home/pi-cockpit.nix` installs the theme and merges only `.theme = "dracula"`
with existing settings during future authorized activation. Existing provider,
model, package and extension settings are preserved; authentication is not read
through model tools or replaced. No settings-wide replacement or other Pi profile
mutation is proposed. The Pi cockpit profile is the scope.

## Validation

- Nix cockpit check: **43/43 pass**, zero skips. Output:
  `/nix/store/jx05302h1yr2j471srpzl0l3820lvmff-pi-cockpit-delegation-and-plan-mode-tests`.
- Actual Pi loader validates Dracula against the complete built-in token set;
  actual Nix jq settings merge tested on synthetic model/provider fields.
- Native protocol: **18/18** positive revisions and **18/18** fixture-only zero
  revisions, including immutable decision, CAS/revocation/plan/no-UI and recovery.
- Isolated real Pi PTY: Dracula RGB purple/green rendered, compact passive sidebar,
  proposed and typed answer flows, early-Enter/Escape refusal, both-view gate and
  actual fixture signing/native commit/verified receipt. No live SSH/key/queue.
- First theme-test attempt failed because CommonJS `require.resolve` does not
  support Pi's ESM-only export. Test fixture uses `import.meta.resolve`; full rerun
  passes. Initial log retained as `/tmp/openrig-compact-ui-theme-import-first.log`.

Logs: `/tmp/openrig-compact-ui-tests.log`,
`/tmp/openrig-compact-ui-tui-smoke-final.log`,
`/tmp/openrig-compact-ui-protocol-final.log` and
`/tmp/openrig-key-baseline-jj_ddguo/compact-ui-*-native-protocol.log`.
These are scoped client/theme checks, not a fresh full Native release certificate.
Existing dirty-build/UI-race and authentic nixconfig-history limitations remain.

## Activation scope — subsequently separately approved/completed

Only the cockpit monitor link, cockpit `themes/dracula.json` link and settings
`theme` field. Check unchanged old targets/candidate hashes; use the Pi-compatible
settings lock, preserve every unrelated settings field and private file modes;
atomic file replacements and directory sync. Record rollback paths/hashes and
prior theme value only, not settings contents or private transcripts. No broad
Nix/Home Manager activation, desktop changes, Native restart/configuration/
enrollment/key/pins change, dispatch, signature or queue resolution. User reload
required. A theme settings change may require `/settings` selecting Dracula if
Pi does not reread the theme choice during `/reload`; verify rather than assume.
