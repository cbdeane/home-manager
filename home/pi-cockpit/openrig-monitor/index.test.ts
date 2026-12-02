import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { visibleWidth } from "@earendil-works/pi-tui";
import { registerMonitor, panelLines, showText, composeDecision, questionText, panelRows, reviewDialog, toolSummary, attentionCounts, underlyingQuestion } from "./index.ts";
import { reviewValue, exactTextDetails } from "./approval.ts";
import planMode from "../plan-mode.ts";
import { RIG_ID, SEATS, type Snapshot } from "./core.ts";

const id = "qitem-20261025193007-18e7db14";
const owner = "agent-engineering-lead@luhono";
const row = { qitemId: id, tsUpdated: "2026-10-25T19:30:41.367Z", sourceSession: owner, destinationSession: owner, state: "blocked", blockedOn: "gate:human", summary: "Synthetic emoji 🦀 日本語\nquestion" };
const fleet = { entries: [...SEATS].map(canonicalSessionName => ({ rigId: RIG_ID, canonicalSessionName, lifecycleState: "running", agentActivity: { state: "unknown", stale: true } })), totalNodes: 14, truncated: false };
function harness() {
  const tools = new Map<string, any>(), commands = new Map<string, any>(), events = new Map<string, Function>();
  const pi = { registerTool(t: any) { tools.set(t.name, t); }, registerCommand(n: string, c: any) { commands.set(n, c.handler); }, on(n: string, f: Function) { events.set(n, f); },
    sendMessage() { throw Error("Background UI must never inject conversation messages"); }, appendEntry() { throw Error("Must not persist question content in conversation"); } };
  return { pi, tools, commands, events };
}
const flush = () => new Promise(resolve => setTimeout(resolve, 30));

test("recovery rows count as alerts and only link an exact same-source underlying question", () => {
  const direct = { ...row, state: "pending", blockedOn: null, destinationSession: "charles@external", humanIntent: "decision" };
  const recovery = { ...direct, qitemId: "qitem-recovery-12345678", humanIntent: null, summary: `Delivery alert for ${id}`, body: `Underlying: ${id}` };
  const snapshot = { connected: true, lastSuccess: row.tsUpdated, error: null, fleet: [], work: [], humanRequests: [direct, recovery] } as any;
  assert.deepEqual(attentionCounts(snapshot), { questions: 1, alerts: 1 });assert.equal(underlyingQuestion(recovery as any, snapshot), id);
  assert.equal(underlyingQuestion({ ...recovery, sourceSession: "delivery-planning-planner@luhono" } as any, snapshot), undefined);
  assert.equal(underlyingQuestion({ ...recovery, summary: "Alert", body: id + "a" } as any, snapshot), undefined);
});

test("a recovery alert cannot turn into a questionnaire through the legacy gate shape", async () => {
  const recovery = { ...row, qitemId: "qitem-recovery-12345678", body: "Synthetic delivery alert", humanQuestions: null, humanDetail: null, humanIntent: null };
  assert.match(questionText({ ...recovery, fingerprint: "synthetic" } as any, { work: [] } as any), /VIEW-ONLY/);
  const h = harness();(h.pi as any).getActiveTools = () => ["openrig_resolve_human_request"];
  registerMonitor(h.pi as any, { read: async op => JSON.stringify(op === "fleet" ? fleet : op === "detail" ? recovery : [recovery]) });
  await assert.rejects(() => h.tools.get("openrig_resolve_human_request").execute("fixture", { qitemId: recovery.qitemId, expectedDestination: owner, expectedUpdatedAt: row.tsUpdated, decision: "Must not sign a recovery alert" }, undefined, undefined, { hasUI: true, mode: "tui", ui: {} }), /approval_request_read_only/);
});

test("new external answer tool cannot bypass no-UI, abort, or an older plan plugin's removed legacy write sentinel", async () => {
  const h = harness();let reads = 0, prompts = 0;
  (h.pi as any).getActiveTools = () => ["openrig_answer_human_request"];
  registerMonitor(h.pi as any, { read: async () => { reads++;throw Error("must not read"); } });
  const tool = h.tools.get("openrig_answer_human_request"), input = { qitemId: id, expectedRequester: owner, expectedDestination: "charles@external", expectedUpdatedAt: row.tsUpdated };
  const context = { mode: "tui", hasUI: true, ui: { custom() { prompts++;throw Error("must not prompt"); } } };
  await assert.rejects(() => tool.execute("fixture", input, undefined, undefined, context), /interactive_write_not_allowed/);
  await assert.rejects(() => tool.execute("fixture", input, undefined, undefined, { ...context, mode: "json" }), /unavailable/);
  (h.pi as any).getActiveTools = () => ["openrig_answer_human_request", "openrig_resolve_human_request"];
  const abort = new AbortController();abort.abort();
  await assert.rejects(() => tool.execute("fixture", input, abort.signal, undefined, context), /interactive_write_not_allowed/);
  await assert.rejects(() => tool.execute("fixture", input, undefined, undefined, context), /interactive_write_not_allowed/); // no fresh paired-plugin acknowledgment
  assert.equal(reads, 0);assert.equal(prompts, 0);
});

test("actual plan plugin state blocks direct answer/gate commands even if tools are re-enabled", async () => {
  const h = harness();const listeners = new Map<string, Set<(data: unknown) => void>>();let active = ["openrig_answer_human_request", "openrig_resolve_human_request"], reads = 0;
  Object.assign(h.pi, { events: { on(name: string, fn: (data: unknown) => void) { if (!listeners.has(name)) listeners.set(name, new Set());listeners.get(name)!.add(fn);return () => listeners.get(name)!.delete(fn); }, emit(name: string, data: unknown) { for (const fn of listeners.get(name) ?? []) fn(data); } }, getActiveTools: () => active, setActiveTools: (tools: string[]) => { active = tools; }, getAllTools: () => [...h.tools.values()], registerFlag() {} });
  registerMonitor(h.pi as any, { read: async () => { reads++;throw Error("plan must not reach read/sign/dispatch"); } });planMode(h.pi as any);
  const ctx = { mode: "tui", hasUI: true, ui: { notify() {} } };
  await h.commands.get("plan")!("", ctx);active = ["openrig_answer_human_request", "openrig_resolve_human_request"];
  for (const name of active) await assert.rejects(() => h.tools.get(name).execute("fixture", { qitemId: id, expectedRequester: owner, expectedDestination: owner, expectedUpdatedAt: row.tsUpdated, decision: "Must not sign" }, undefined, undefined, ctx), /interactive_write_not_allowed/);
  assert.equal(reads, 0);
});

test("read tools retrieve exact question with no UI, prompts or rig writes", async () => {
  const h = harness(); let ops: string[] = [];
  registerMonitor(h.pi as any, { read: async op => { ops.push(op); return JSON.stringify(op === "fleet" ? fleet : op === "detail" ? { ...row, body: "EXACT synthetic question?", humanDetail: null, humanQuestions: ["Question A?"], humanIntent: null } : [row]); } });
  const read = h.tools.get("openrig_human_requests");
  assert.equal(read.annotations.readOnlyHint, true);
  const listing = await read.execute("test", {}, undefined);
  assert.equal(JSON.parse(listing.content[0].text).requests[0].qitemId, id);
  const detail = await read.execute("test", { qitemId: id }, undefined);
  assert.equal(JSON.parse(detail.content[0].text).body, "EXACT synthetic question?");
  assert.deepEqual(new Set(ops), new Set(["queue", "fleet", "detail"]));
  await assert.rejects(() => h.tools.get("openrig_resolve_human_request").execute("test", { qitemId: id, expectedDestination: owner, expectedUpdatedAt: row.tsUpdated, decision: "Synthetic confirmed text" }, undefined, undefined, { hasUI: true, ui: { confirm: async () => true } }), /unavailable/);
  assert.equal(ops.includes("resolve"), false);
});

test("passive sidebar lifecycle, narrow width, Unicode, no focus stealing and no transcript injection", async () => {
  const directory = await mkdtemp(join(tmpdir(), "openrig-panel-test-"));
  const h = harness(); let components: any[] = [], options: any[] = [], notices: string[] = [], completions: Function[] = [];
  const ctx = { mode: "tui", hasUI: true, ui: {
    setStatus() {}, setWidget() {}, notify(text: string) { notices.push(text); },
    custom(factory: any, opts: any) {
      options.push(opts);
      return new Promise<void>(resolve => {
        completions.push(resolve);
        components.push(factory({ requestRender() {} }, { fg: (_color: string, text: string) => text }, {}, resolve));
        opts.onHandle?.({ setHidden() {} });
      });
    },
    setEditorText() { throw Error("Must not change editor text"); },
  } };
  try {
    registerMonitor(h.pi as any, { stateDirectory: directory, read: async op => JSON.stringify(op === "fleet" ? fleet : [row]) });
    await h.events.get("session_start")!({}, ctx);
    await flush();
    assert.equal(options[0].overlayOptions.nonCapturing, true);
    assert.equal(options[0].overlayOptions.visible(80), false);
    assert.equal(options[0].overlayOptions.visible(140), true);
    for (const width of [1, 3, 12, 46, 80]) {
      for (const line of components[0].render(width)) {
        assert.ok(visibleWidth(line) <= width, `${visibleWidth(line)} > ${width}`);
        assert.ok(!line.includes("\n"));
      }
    }
    assert.ok(notices.some(s => s.includes(id)));
    assert.ok(!notices.some(s => s.includes(row.summary)));
    await h.commands.get("openrig")("hide", ctx);
    await flush();
    await h.events.get("session_shutdown")!({}, ctx);
  } finally { completions.forEach(done => done()); await rm(directory, { recursive: true, force: true }); }
});

test("stale board does not claim absence or active work; pending questions are retained", () => {
  const snapshot: Snapshot = { connected: false, lastSuccess: null, error: "disconnected", fleet: [], work: [], humanRequests: [] };
  assert.match(panelLines(snapshot, "questions").join("\n"), /STALE.*DISCONNECTED/);
  assert.match(panelLines(snapshot, "questions").join("\n"), /Requests unknown/);
});

test("exact approval review cannot confirm before bottom, requires Enter, and Escape cancels", async () => {
  let component: any, resolved = false;
  const ctx = { ui: { custom(factory: any) { return new Promise<boolean>(done => { component = factory({ requestRender() {} }, { fg: (_c: string, s: string) => s }, {}, (value: boolean) => { resolved = true; done(value); }); }); } } };
  const promise = showText(ctx as any, "Synthetic exact confirmation", Array.from({ length: 85 }, (_, i) => `Synthetic review line ${i}`).join("\n") + "\nEXACT DECISION: approve synthetic scope", true);
  component.handleInput("\r"); assert.equal(resolved, false);
  let rendered = component.render(80); component.handleInput("\r"); assert.equal(resolved, false);
  for (let i = 0; i < 30 && !rendered.join("\n").includes("end of review"); i++) { component.handleInput(" "); rendered = component.render(80); }
  assert.match(rendered.join("\n"), /EXACT DECISION: approve synthetic scope/);
  component.handleInput("\r"); assert.equal(await promise, true);
  resolved = false; const cancelled = showText(ctx as any, "Synthetic confirmation", "Question and exact decision", true);
  component.render(80); component.handleInput("\x1b"); assert.equal(await cancelled, false);
  resolved = false; const narrow = showText(ctx as any, "Synthetic confirmation", "Exact decision", true);
  component.render(40); component.handleInput("\r"); assert.equal(resolved, false);
  component.render(80); component.handleInput("\x1b"); assert.equal(await narrow, false);
  const controller = new AbortController(), aborted = showText(ctx as any, "Synthetic confirmation", "Exact decision", true, controller.signal);
  component.render(80); controller.abort(); assert.equal(await aborted, false);
});

test("bordered review fits Unicode and resized terminals and invalidation revokes Confirm", async () => {
  let component: any, resolved = false;
  const terminal = { rows: 36 };
  const ctx = { ui: { custom(factory: any) { return new Promise<boolean>(done => {
    component = factory({ terminal, requestRender() {} }, { fg: (_c: string, s: string) => s }, {}, (value: boolean) => { resolved = true; done(value); });
  }); } } };
  const promise = showText(ctx as any, "Synthetic review 🦀", "Question 日本語\nExact decision\twith tabs\n\x1b[31m hostile", true);
  for (const width of [1, 3, 12, 40, 60, 80, 120]) {
    const lines = component.render(width);
    assert.ok(lines.length <= Math.floor(terminal.rows * 0.9) - 2);
    for (const line of lines) assert.ok(visibleWidth(line) <= width);
    if (width >= 4) { assert.ok(lines[0].startsWith("╭")); assert.ok(lines.at(-1).endsWith("╯")); }
    assert.ok(!lines.join("\n").includes("\x1b[31m"));
  }
  component.invalidate(); component.handleInput("\r"); assert.equal(resolved, false);
  terminal.rows = 8; component.render(80); component.handleInput("\r"); assert.equal(resolved, false);
  terminal.rows = 36; component.render(80);
  component.handleInput("\t"); component.render(80); component.handleInput("\r");
  assert.equal(await promise, false); // Separate Cancel action, not Confirm.
});

test("proposed answers open directly in a prefilled editor; editing is never final Confirm", async () => {
  let editorCalls = 0, next: string | undefined = "Original proposal";
  const ctx = { ui: {
    custom() { throw Error('no intermediate reader or confirmation expected'); },
    async editor(title: string, initial: string) { editorCalls++; assert.match(title,/review, not send/);assert.equal(initial,"Original proposal");return next; },
  } };
  assert.equal(await composeDecision(ctx as any,"Question","Original proposal"),"Original proposal");
  next="  Typed answer\nwith scope\t  ";
  assert.equal(await composeDecision(ctx as any,"Question","Original proposal"),next);
  next=undefined;assert.equal(await composeDecision(ctx as any,"Question","Original proposal"),undefined);
  const controller=new AbortController();controller.abort();
  assert.equal(await composeDecision(ctx as any,"Question","Original proposal",controller.signal),undefined);
  assert.equal(editorCalls,3);
});

test("tool draft cancellation and stale or plan-blocked selection never reach signer/enrollment", async () => {
  const h = harness(); let active = true, dialogs = 0, reads = 0;
  (h.pi as any).getActiveTools = () => active ? ["openrig_resolve_human_request"] : [];
  registerMonitor(h.pi as any, { read: async op => {
    reads++;
    return JSON.stringify(op === "fleet" ? fleet : op === "detail" ? { ...row, body: "Exact fixture question", humanDetail: null, humanQuestions: null, humanIntent: null } : [row]);
  } });
  const ctx = { mode: "tui", hasUI: true, ui: { async editor() { dialogs++; return undefined; }, custom(factory: any) {
    dialogs++;
    return new Promise<string | null>(done => {
      const component = factory({ requestRender() {} }, { fg: (_c: string, text: string) => text }, {}, done);
      component.render(80); component.handleInput("\x1b");
    });
  } } };
  const input = { qitemId: id, expectedDestination: owner, expectedUpdatedAt: row.tsUpdated, decision: "Synthetic proposal" };
  const tool = h.tools.get("openrig_resolve_human_request");
  await assert.rejects(tool.execute("fixture", input, undefined, undefined, ctx), /approval_cancelled/);
  assert.equal(dialogs, 1); assert.equal(reads, 3);
  await assert.rejects(tool.execute("fixture", { ...input, expectedUpdatedAt: "2026-10-25T00:00:00.000Z" }, undefined, undefined, ctx), /approval_stale/);
  assert.equal(dialogs, 1);
  active = false; const before = reads;
  await assert.rejects(tool.execute("fixture", input, undefined, undefined, ctx), /interactive_write_not_allowed/);
  assert.equal(dialogs, 1); assert.equal(reads, before);
});

test("source tree keeps all fields, empty containers and literal multiline strings", () => {
  const source = { body: "One\nTwo", list: ["Choice A", { answer: "Choice B" }], empty: "", nil: null, arr: [], obj: {}, 'hostile\\nlabel': "evidence" };
  const tree = reviewValue(source);
  for (const text of ["│ One", "│ Two", "Choice A", "Choice B", "(empty string)", "null", "(empty list)", "(empty object)", '"hostile\\\\nlabel"']) assert.ok(tree.includes(text), text);
  const snapshot: Snapshot = { connected: true, lastSuccess: row.tsUpdated, error: null, fleet: [], work: [], humanRequests: [] };
  const text = questionText({ ...row, body: "Full request", humanQuestions: ["Q one", "Q two"], humanDetail: source, humanIntent: null, fingerprint: "synthetic" } as any, snapshot);
  assert.ok(text.indexOf("Full request") < text.indexOf("TECHNICAL DETAILS"));
  assert.match(text, /untrusted content/); assert.match(text, /Q one/); assert.match(text, /Q two/);
  assert.doesNotMatch(text, /native human identity and atomic expected-version.*not established/);
});

test("compact sidebar is bounded and uses semantic status colors without claiming activity", () => {
  const snapshot: Snapshot = { connected: true, lastSuccess: row.tsUpdated, error: null, fleet: [], work: Array(20).fill(row), humanRequests: Array(8).fill(row) };
  for (const tab of ["questions", "fleet", "work"] as const) {
    const rows = panelRows(snapshot, tab, Date.parse(row.tsUpdated) + 1000);
    assert.ok(rows.length <= 8); assert.equal(rows[0].tone, "success");
    assert.equal(rows[1].tone, "warning");
    assert.ok(rows.every(r => !r.text.includes("\n")));
    assert.ok(!rows.some(r => r.text.includes(id) || r.text.includes("native identity")));
  }
  const stale = panelRows({ ...snapshot, connected: false }, "questions");
  assert.equal(stale[0].tone, "error"); assert.match(stale.map(r => r.text).join("\n"), /Retained snapshot/);
});

test("compact exact review requires both complete views and fresh rendered controls", async () => {
  let component: any, resolved = false;
  const ctx = { ui: { custom(factory: any) { return new Promise<string | null>(done => {
    component = factory({ requestRender() {} }, { fg: (_c: string, s: string) => s }, {}, (value: string | null) => { resolved = true; done(value); });
  }); } } };
  const promise = reviewDialog(ctx as any, "Exact decision", "Exact question\nEXACT DECISION\nScoped answer", [{ id: "confirm", label: "Confirm", requiresReview: true }, { id: "cancel", label: "Cancel" }], undefined,
    { details: Array.from({ length: 85 }, (_, i) => `Bound source field ${i}`).join("\n"), requireDetails: true });
  component.render(80); component.handleInput("\r"); assert.equal(resolved, false);
  component.handleInput("d"); component.handleInput("\r"); assert.equal(resolved, false);
  let lines = component.render(80); component.handleInput("\r"); assert.equal(resolved, false);
  for (let i = 0; i < 20 && !lines.join("\n").includes("end of review"); i++) { component.handleInput(" "); lines = component.render(80); }
  assert.match(lines.join("\n"), /Bound source field 84/);
  component.handleInput("d"); component.handleInput("\r"); assert.equal(resolved, false);
  component.render(80); component.handleInput("\r"); assert.equal(await promise, "confirm");
});

test("tool summaries are compact while errors and recovery IDs remain complete", () => {
  assert.equal(toolSummary(JSON.stringify({ requests: [row] })), "1 human requests · /openrig questions");
  const summary = toolSummary(JSON.stringify({ receiptVerified: true, actionId: "synthetic-action", localReceiptPersistence: false, recoverRequestId: "original-request-id" }));
  assert.match(summary, /receipt verified/); assert.match(summary, /original-request-id/); assert.ok(summary.split("\n").length <= 3);
  assert.equal(toolSummary("approval_outcome_unknown_recover_same_request original-request-id"), "approval_outcome_unknown_recover_same_request original-request-id");
});

test("tool renderers use Pi error context and expose full details only on expansion", () => {
  const h = harness(); registerMonitor(h.pi as any);
  const colors: string[] = [], theme = { fg(color: string, text: string) { colors.push(color); return text; } };
  const text = JSON.stringify({ receiptVerified: true, actionId: "fixture", owner: "synthetic-owner", extra: "full source detail" });
  for (const name of ["openrig_human_requests", "openrig_status", "openrig_resolve_human_request"]) {
    const tool = h.tools.get(name);
    const collapsed = tool.renderResult({ content: [{ type: "text", text }] }, { expanded: false }, theme, { isError: false }).render(120).join("\n");
    assert.match(collapsed, /receipt verified/); assert.doesNotMatch(collapsed, /full source detail/);
    const expanded = tool.renderResult({ content: [{ type: "text", text }] }, { expanded: true }, theme, { isError: false }).render(120).join("\n");
    assert.match(expanded, /full source detail/);
    const error = tool.renderResult({ content: [{ type: "text", text }] }, { expanded: false }, theme, { isError: true }).render(120).join("\n");
    assert.match(error, /full source detail/); assert.equal(colors.at(-1), "error");
  }
});

test("question viewer exposes Reply and re-fetches changed source before drafting; cancellation never resolves", async t => {
  const directory = await mkdtemp(join(tmpdir(), "openrig-reply-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const h = harness(); let details = 0, dialogs = 0;
  const ops: string[] = [], notices: string[] = [];
  (h.pi as any).getActiveTools = () => ["openrig_resolve_human_request"];
  const updated = "2026-10-25T19:31:41.367Z";
  registerMonitor(h.pi as any, { stateDirectory: directory, read: async op => {
    ops.push(op);
    if (op === "fleet") return JSON.stringify(fleet);
    if (op === "detail") {
      details++;
      return JSON.stringify({ ...row, tsUpdated: details === 1 ? row.tsUpdated : updated,
        body: details === 1 ? "ORIGINAL viewer question" : "REFRESHED draft question", humanDetail: null, humanQuestions: [], humanIntent: null });
    }
    return JSON.stringify([{ ...row, tsUpdated: details > 0 ? updated : row.tsUpdated }]);
  } });
  const ctx = { mode: "tui", hasUI: true, ui: {
    setStatus() {}, setWidget() {}, notify(text: string, level: string) { if (level === "error") notices.push(text); },
    async select(title: string, choices: string[]) { assert.match(title, /view \/ reply/); return choices[0]; },
    custom(factory: any) { return new Promise<string | null>(done => {
      const component = factory({ requestRender() {} }, { fg: (_c: string, s: string) => s }, {}, done);
      const lines = component.render(140).join("\n"); dialogs++;
      if (dialogs === 1) {
        assert.match(lines, /Reply…/); assert.match(lines, /ORIGINAL viewer question/);
        component.handleInput("\r"); // Reply opens drafting, not a signing/approval action.
      } else {
        assert.equal(dialogs, 2); assert.match(lines, /Draft answer/);
        assert.match(lines, /REFRESHED draft question/); assert.doesNotMatch(lines, /ORIGINAL viewer question/);
        component.handleInput("\x1b");
      }
    }); },
    editor() { throw Error("Cancelled draft must not open editor"); },
  } };
  await h.commands.get("openrig")("questions", ctx);
  assert.equal(dialogs, 2); assert.equal(details, 2); assert.deepEqual(notices, []);
  assert.ok(ops.every(op => ["fleet", "queue", "detail"].includes(op)));
});

test("question viewer Close performs no drafting or decision operation", async t => {
  const directory = await mkdtemp(join(tmpdir(), "openrig-close-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const h = harness(); let dialogs = 0, details = 0;
  registerMonitor(h.pi as any, { stateDirectory: directory, read: async op => {
    if (op === "detail") details++;
    return JSON.stringify(op === "fleet" ? fleet : op === "detail" ? { ...row, body: "Read only until Reply", humanDetail: null, humanQuestions: [], humanIntent: null } : [row]);
  } });
  const ctx = { mode: "tui", hasUI: true, ui: { setStatus() {}, setWidget() {}, notify(_text: string, level: string) { if (level === "error") throw Error("Unexpected error notification"); },
    custom(factory: any) { dialogs++; return new Promise<string | null>(done => {
      const component = factory({ requestRender() {} }, { fg: (_c: string, s: string) => s }, {}, done);
      component.render(100); component.handleInput("\t"); component.render(100); component.handleInput("\r");
    }); },
  } };
  await h.commands.get("openrig")(`inspect ${id}`, ctx);
  assert.equal(dialogs, 1); assert.equal(details, 1);
});

test("viewer Reply fails closed in plan mode, and a plan change while typing cannot reach enrollment", async t => {
  const directory = await mkdtemp(join(tmpdir(), "openrig-plan-reply-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const initiallyWritable of [false, true]) {
    const h = harness(); let active = initiallyWritable, dialogs = 0, editorCalls = 0;
    const notices: string[] = [];
    (h.pi as any).getActiveTools = () => active ? ["openrig_resolve_human_request"] : [];
    registerMonitor(h.pi as any, { stateDirectory: directory, read: async op => JSON.stringify(op === "fleet" ? fleet : op === "detail"
      ? { ...row, body: "Synthetic source", humanDetail: null, humanQuestions: [], humanIntent: null } : [row]) });
    const ctx = { mode: "tui", hasUI: true, ui: { setStatus() {}, setWidget() {}, notify(text: string, level: string) { if (level === "error") notices.push(text); },
      custom(factory: any) { dialogs++; return new Promise<string | null>(done => {
        const component = factory({ requestRender() {} }, { fg: (_c: string, s: string) => s }, {}, done);
        component.render(100); component.handleInput("\r");
      }); },
      async editor() { editorCalls++; active = false; return "  Exact draft\nnot submitted  "; },
    } };
    await h.commands.get("openrig")(`inspect ${id}`, ctx);
    assert.equal(dialogs, initiallyWritable ? 2 : 1);
    assert.equal(editorCalls, initiallyWritable ? 1 : 0);
    assert.equal(notices.length, 1); assert.match(notices[0], /interactive_write_not_allowed/);
  }
});

test("reply command and legacy approve alias use the same cancellable drafting path", async t => {
  const directory = await mkdtemp(join(tmpdir(), "openrig-reply-alias-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const h = harness(); let dialogs = 0;
  (h.pi as any).getActiveTools = () => ["openrig_resolve_human_request"];
  registerMonitor(h.pi as any, { stateDirectory: directory, read: async op => JSON.stringify(op === "fleet" ? fleet : op === "detail"
    ? { ...row, body: "Exact alias source", humanDetail: null, humanQuestions: [], humanIntent: null } : [row]) });
  const ctx = { mode: "tui", hasUI: true, ui: { setStatus() {}, setWidget() {}, notify(_text: string, level: string) { if (level === "error") throw Error("Unexpected error notification"); },
    custom(factory: any) { dialogs++; return new Promise<string | null>(done => {
      const component = factory({ requestRender() {} }, { fg: (_c: string, s: string) => s }, {}, done);
      assert.match(component.render(100).join("\n"), /Draft answer/); component.handleInput("\x1b");
    }); },
  } };
  await h.commands.get("openrig")(`reply ${id}`, ctx);
  await h.commands.get("openrig")(`approve ${id}`, ctx);
  assert.equal(dialogs, 2);
});

test("pending external delivery failures surface with Close only and cannot draft or resolve", async t => {
  const directory = await mkdtemp(join(tmpdir(), "openrig-external-view-test-"));t.after(() => rm(directory, { recursive: true, force: true }));
  const h = harness();const notices: string[] = [];let dialogs = 0;
  const external = { ...row, destinationSession: "charles@external", state: "pending", blockedOn: null, humanIntent: "decision", deliveryOutcome: "never-posted", deliveryFailureDetail: "Synthetic no gateway receipt" };
  (h.pi as any).getActiveTools = () => ["openrig_resolve_human_request"];
  registerMonitor(h.pi as any, { stateDirectory: directory, read: async op => JSON.stringify(op === "fleet" ? fleet : op === "detail"
    ? { ...external, body: "Synthetic login recovery decision", humanDetail: null, humanQuestions: null } : [external]) });
  const ctx = { mode: "tui", hasUI: true, ui: { setStatus() {}, setWidget() {}, notify(text: string, level: string) { if (level === "error") notices.push(text); },
    custom(factory: any) { dialogs++;return new Promise<string | null>(done => {
      const component = factory({ requestRender() {} }, { fg: (_c: string, s: string) => s }, {}, done);
      const lines = component.render(160).join("\n");assert.match(lines, /VIEW-ONLY/);assert.match(lines, /DELIVERY FAILED: never-posted/);assert.doesNotMatch(lines, /Reply…|CONFIRM EXACT/);
      component.handleInput("\r");
    }); }, editor() { throw Error("External request must never reach draft or enrollment"); },
  } };
  await h.commands.get("openrig")(`inspect ${id}`, ctx);assert.equal(dialogs, 1);
  for (const command of ["reply", "approve"]) await h.commands.get("openrig")(`${command} ${id}`, ctx);
  assert.equal(dialogs, 1);assert.equal(notices.length, 2);assert.ok(notices.every(s => s.includes("approval_request_read_only")));
  await assert.rejects(() => h.tools.get("openrig_resolve_human_request").execute("fixture", { qitemId: id, expectedDestination: "charles@external", expectedUpdatedAt: external.tsUpdated, decision: "must not submit" }, undefined, undefined, ctx), /approval_request_read_only/);
  assert.equal(dialogs, 1);
  const listing = await h.tools.get("openrig_human_requests").execute("fixture", {}, undefined);assert.equal(JSON.parse(listing.content[0].text).requests.length, 1);
});

test("delivery alerts have a warning on the passive panel without changing native Reply behavior", () => {
  const external = { ...row, destinationSession: "charles@external", state: "pending", blockedOn: null, deliveryOutcome: "transport-failed" as const };
  const snapshot: Snapshot = { connected: true, lastSuccess: new Date().toISOString(), error: null, fleet: [], work: [external], humanRequests: [external] };
  const rows = panelRows(snapshot, "questions");assert.ok(rows.some(r => r.tone === "warning" && r.text.includes("Delivery failed")));
});

test("human-readable review labels retain exact source names and avoid JSON response dumps", () => {
  const source=reviewValue({body:'First line\nSecond line',sourceSession:'planner@fixture',humanIntent:'decision'});
  assert.match(source,/Question \(body\)/);assert.match(source,/Asked by \(sourceSession\)/);assert.match(source,/Request type \(humanIntent\)/);
  assert.ok(source.includes('│ First line\n  │ Second line'));
  const plain=exactTextDetails('Keep validation held.');assert.ok(plain.includes('│ Keep validation held.'));assert.ok(!plain.includes(JSON.stringify('Keep validation held.')));assert.doesNotMatch(plain,/Whitespace guide/);
  const special=exactTextDetails('  日本語\t↵\n');assert.match(special,/Whitespace guide/);assert.ok(special.includes('··日本語⇥\\u{21b5}↵\n'));
});

test("Enter advances through both complete review pages before a separate final Confirm", async () => {
  let component:any,resolved=false;
  const ctx={ui:{custom(factory:any){return new Promise<string|null>(done=>{component=factory({requestRender(){}},{fg:(_c:string,s:string)=>s},{},(value:string|null)=>{resolved=true;done(value);});});}}};
  const p=reviewDialog(ctx as any,'Readable confirmation',Array(55).fill('Question and exact response').join('\n'),[{id:'confirm',label:'Confirm & record reply',requiresReview:true},{id:'cancel',label:'Cancel'}],undefined,{details:Array(55).fill('Source and verification').join('\n'),requireDetails:true});
  component.render(120);component.handleInput('\r');assert.equal(resolved,false);
  for(let i=0;i<8;i++){component.handleInput(' ');component.render(120);}
  assert.match(component.render(120).join('\n'),/Review source & checks/);component.handleInput('\r');component.handleInput('\r');assert.equal(resolved,false);
  assert.match(component.render(120).join('\n'),/Details/);component.handleInput('\r');assert.equal(resolved,false);
  for(let i=0;i<8;i++){component.handleInput(' ');component.render(120);}
  assert.match(component.render(120).join('\n'),/Confirm & record reply/);component.handleInput('\r');assert.equal(await p,'confirm');
});

test("non-TUI lifecycle never polls, opens panels, or reads private state", async () => {
  const h = harness();
  registerMonitor(h.pi as any, { read: async () => { throw Error("Should not poll"); } });
  await h.events.get("session_start")!({}, { mode: "json", hasUI: false });
  await h.events.get("session_shutdown")!({}, { mode: "json", hasUI: false });
});
