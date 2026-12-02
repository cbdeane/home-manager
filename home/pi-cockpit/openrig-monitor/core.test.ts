import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, stat, symlink, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import {
  RIG_ID, SEATS, buildReadCommand, parseQueue, parseFleet, parseDetail, displayText,
  Monitor, notifyNewRequests, resolutionUnavailable, runBounded, isHuman, isNativeHumanGate,
} from "./core.ts";

const id = "qitem-20261025193007-18e7db14";
const owner = "agent-engineering-lead@luhono";
const row = (extra = {}) => ({ qitemId: id, tsUpdated: "2026-10-25T19:30:41.367Z", sourceSession: "delivery-planning-planner@luhono", destinationSession: owner, state: "blocked", blockedOn: "gate:human", summary: "Synthetic question", ...extra });
const detail = () => ({ ...row(), body: "Exact question\nDid you authorize the synthetic test?", humanQuestions: null, humanDetail: null, humanIntent: null });
const fleet = () => ({ entries: [...SEATS].map(canonicalSessionName => ({ rigId: RIG_ID, canonicalSessionName, lifecycleState: "running", agentActivity: { state: "unknown", stale: true, eventAt: "2026-10-25T19:30:00.000Z" } })), totalNodes: 14, truncated: false });

test("read command has fixed host/executable, safely quoted args and no writes", () => {
  for (const op of ["queue", "fleet", "detail", "capture"] as const) {
    const args = buildReadCommand(op, op === "detail" ? id : op === "capture" ? owner : undefined);
    assert.equal(args.at(-2), "rig-control");
    assert.match(args.at(-1)!, /\/usr\/local\/bin\/rig/);
    assert.doesNotMatch(args.at(-1)!, /resolve|send|claim|restart/);
  }
  assert.throws(() => buildReadCommand("detail", `${id}; touch /tmp/unsafe`));
  assert.throws(() => buildReadCommand("capture", "intruder@luhono"));
  assert.throws(() => buildReadCommand("resolve" as any, id));
  // Actual POSIX-shell parsing without SSH, rig, or queue mutations.
  const command = buildReadCommand("detail", id).at(-1)!;
  const parsed = spawnSync(process.env.TEST_SHELL ?? "/bin/sh", ["-c", 'env() { printf "%s\\000" "$@"; }; ' + command], { encoding: "utf8" });
  assert.equal(parsed.status, 0);
  assert.ok(parsed.stdout.includes(`${id}\0--full\0--json\0`));
});

test("strict bounded JSON, scope, dates, identities and unknown shapes fail closed", () => {
  assert.equal(parseQueue(JSON.stringify([row()])).length, 1);
  assert.throws(() => parseQueue("debug\n[]"));
  assert.throws(() => parseQueue("{\"entries\":[]}"));
  assert.throws(() => parseQueue(JSON.stringify([row({ destinationSession: "wrong@luhono" })])));
  assert.throws(() => parseQueue(JSON.stringify([row({ tsUpdated: "not a timestamp" })])));
  assert.throws(() => parseQueue(JSON.stringify(Array(101).fill(row()))));
  assert.throws(() => parseQueue(JSON.stringify([row(), row()])));
  assert.throws(() => parseQueue("x".repeat(300_000)));
  assert.throws(() => parseFleet(JSON.stringify({ ...fleet(), truncated: true })));
  assert.throws(() => parseFleet(JSON.stringify({ ...fleet(), entries: fleet().entries.map(x => ({ ...x, rigId: "wrong" })) })));
  assert.throws(() => parseFleet(JSON.stringify({ ...fleet(), entries: [] })));
  assert.equal(parseFleet(JSON.stringify(fleet())).length, 14);
});

test("details bind exact queue ID, destination and human-blocked state", () => {
  const d = parseDetail(JSON.stringify(detail()), id, owner);
  assert.equal(d.body, detail().body);
  assert.equal(d.destinationSession, owner);
  assert.match(d.fingerprint, /^[a-f0-9]{64}$/);
  assert.throws(() => parseDetail(JSON.stringify(detail()), "qitem-20261025193007-ffffffff", owner));
  assert.throws(() => parseDetail(JSON.stringify(detail()), id, "product-engineering-lead@luhono"));
  assert.throws(() => parseDetail(JSON.stringify({ ...detail(), state: "in-progress" }), id, owner));
  assert.throws(() => parseDetail(JSON.stringify({ ...detail(), fieldsElided: ["body"] }), id, owner));
  assert.throws(() => parseDetail(JSON.stringify(row()), id, owner));
});

test("monitor reads only, coalesces refresh, marks failures stale and never silently shows empty success", async () => {
  let calls: string[] = [];
  let fail = false;
  const m = new Monitor(async (op) => {
    calls.push(op);
    if (fail) throw new Error("synthetic offline");
    return JSON.stringify(op === "fleet" ? fleet() : [row()]);
  });
  await Promise.all([m.refresh(), m.refresh()]);
  assert.deepEqual(calls.sort(), ["fleet", "queue"]);
  assert.equal(m.snapshot().humanRequests.length, 1);
  fail = true;
  await m.refresh();
  assert.equal(m.snapshot().connected, false);
  assert.equal(m.snapshot().humanRequests.length, 1);
  assert.ok(m.snapshot().lastSuccess);
  assert.ok(m.snapshot().error);
});

test("notification ledger is private, minimal, cross-instance deduplicated and symlink-safe", async () => {
  const root = await mkdtemp(join(tmpdir(), "openrig-monitor-test-"));
  try {
    const dir = join(root, "metadata");
    let notices: string[] = [];
    const notify = async (message: string) => { notices.push(message); };
    await notifyNewRequests(dir, [row()], notify);
    await notifyNewRequests(dir, [row()], notify);
    await Promise.all([notifyNewRequests(dir, [row()], notify), notifyNewRequests(dir, [row()], notify)]);
    assert.equal(notices.length, 1);
    assert.ok(!notices[0].includes("Synthetic question"));
    assert.equal((await stat(dir)).mode & 0o777, 0o700);
    const file = join(dir, "notifications.json");
    assert.equal((await stat(file)).mode & 0o777, 0o600);
    const text = await readFile(file, "utf8");
    assert.ok(!text.includes("Synthetic question") && !text.includes(owner));
    assert.deepEqual(Object.keys(JSON.parse(text)[id]).sort(), ["notification", "statusHash", "tsUpdated"]);
    await notifyNewRequests(dir, [row({ tsUpdated: "2026-10-25T20:30:41.367Z" })], notify);
    assert.equal(notices.length, 2);
    // An ambiguous delivery must not be retried automatically.
    await notifyNewRequests(dir, [row({ tsUpdated: "2026-10-25T21:30:41.367Z" })], async () => { throw Error("uncertain"); });
    await notifyNewRequests(dir, [row({ tsUpdated: "2026-10-25T21:30:41.367Z" })], notify);
    assert.equal(notices.length, 2);
    const target = join(root, "target"); await mkdir(target);
    const link = join(root, "link"); await symlink(target, link);
    await assert.rejects(() => notifyNewRequests(link, [row()], notify), /private directory/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("terminal control sequences are escaped rather than executed or silently omitted", () => {
  const rendered = displayText("question\n\x1b]52;c;bad\x07\r\u202e");
  assert.ok(rendered.startsWith("question\n"));
  assert.ok(!rendered.includes("\x1b") && !rendered.includes("\x07") && !rendered.includes("\u202e"));
  assert.ok(rendered.includes("\\u001b"));
});

test("resolution is unavailable even after a nominal confirmation; no transport exists", async () => {
  assert.throws(() => resolutionUnavailable(), /identity.*atomic/i);
});

test("external human requests and failed deliveries are visible, scoped and never native-resolvable", () => {
  const external = row({ destinationSession: "charles@external", state: "pending", blockedOn: null, humanIntent: "decision", deliveryOutcome: "never-posted" });
  const parsed = parseQueue(JSON.stringify([external]));
  assert.equal(parsed.length, 1); assert.equal(isHuman(parsed[0]), true); assert.equal(isNativeHumanGate(parsed[0]), false);
  assert.equal(parsed[0].deliveryOutcome, "never-posted");
  assert.equal(parseQueue(JSON.stringify([{ ...external, sourceSession: "planner@other-rig" }])).length, 0);
  assert.equal(parseQueue(JSON.stringify([{ ...external, destinationSession: "someone-else@external" }])).length, 0);
  assert.throws(() => parseQueue(JSON.stringify([{ ...external, sourceSession: "intruder@luhono" }])));
  for (const state of ["done", "canceled", "handed-off", "failed", "denied"]) assert.equal(isHuman({ ...parsed[0], state }), false);
  assert.equal(isHuman({ ...parsed[0], humanIntent: "update", deliveryOutcome: "posted" }), false);
  assert.equal(isHuman({ ...parsed[0], humanIntent: "update", deliveryOutcome: "transport-failed" }), true);
  assert.equal(isHuman({ ...parsed[0], humanIntent: null, deliveryOutcome: null }), true);
  assert.throws(() => parseQueue(JSON.stringify([{ ...external, deliveryOutcome: "pretend-success" }])));
  assert.throws(() => parseQueue(JSON.stringify([{ ...external, humanIntent: "unknown" }])));
  assert.throws(() => parseQueue(JSON.stringify([{ ...external, humanIntent: ["decision"] }])));
  assert.throws(() => parseQueue(JSON.stringify([{ ...external, deliveryOutcome: ["never-posted"] }])));
});

test("external details are exact, complete and view-only, and monitor does not cross scope", async () => {
  const external = row({ destinationSession: "charles@external", state: "pending", blockedOn: null, humanIntent: "decision", deliveryOutcome: "never-posted" });
  const full = { ...external, body: "Synthetic review login request", humanQuestions: null, humanDetail: null };
  const m = new Monitor(async op => JSON.stringify(op === "fleet" ? fleet() : op === "detail" ? full : [external]));
  await m.refresh();assert.equal(m.snapshot().humanRequests.length, 1);
  const d = await m.detail(id);assert.equal(d.destinationSession, "charles@external");assert.equal(d.deliveryOutcome, "never-posted");assert.equal(isNativeHumanGate(d), false);
  assert.throws(() => parseDetail(JSON.stringify({ ...full, bodyTruncated: true }), id, "charles@external"));
  assert.throws(() => parseDetail(JSON.stringify({ ...full, readView: { complete: false } }), id, "charles@external"));
  assert.throws(() => parseDetail(JSON.stringify({ ...full, sourceSession: "planner@other-rig" }), id, "charles@external"));
  await assert.rejects(() => m.capture("charles@external"), /Unapproved/);
});

test("delivery verdict changes notify without tsUpdated changes; ledger remains metadata only", async () => {
  const root = await mkdtemp(join(tmpdir(), "openrig-delivery-notice-test-"));
  try {
    const external = row({ destinationSession: "charles@external", state: "pending", blockedOn: null, humanIntent: "decision", deliveryOutcome: null });
    const m = new Monitor(async op => JSON.stringify(op === "fleet" ? fleet() : [external]));await m.refresh();
    let notices = 0;const notify = async () => { notices++; };
    await notifyNewRequests(root, m.snapshot().humanRequests, notify);
    external.deliveryOutcome = "never-posted" as any;await m.refresh();
    await notifyNewRequests(root, m.snapshot().humanRequests, notify);await notifyNewRequests(root, m.snapshot().humanRequests, notify);
    assert.equal(notices, 2);
    const text = await readFile(join(root, "notifications.json"), "utf8");assert.ok(!text.includes("charles@external") && !text.includes("Synthetic question"));
    const ledger = JSON.parse(text)[id];assert.match(ledger.statusHash, /^[a-f0-9]{64}$/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("legacy notification metadata migrates once without transcripts; detail metadata drift fails closed", async () => {
  const root = await mkdtemp(join(tmpdir(), "openrig-notice-migration-"));
  try {
    const file = join(root, "notifications.json");await writeFile(file, JSON.stringify({ [id]: { tsUpdated: row().tsUpdated, notification: "notified" } }), { mode: 0o600 });
    let notices = 0;await notifyNewRequests(root, [row()], async () => { notices++; });await notifyNewRequests(root, [row()], async () => { notices++; });assert.equal(notices, 1);
    const bad = { [id]: { tsUpdated: row().tsUpdated, notification: "notified", statusHash: "bad" } };await writeFile(file, JSON.stringify(bad));
    await assert.rejects(() => notifyNewRequests(root, [row()], async () => { notices++; }), /Invalid notification metadata/);
    const external = row({ destinationSession: "charles@external", state: "pending", blockedOn: null, humanIntent: "decision", deliveryOutcome: null });
    const m = new Monitor(async op => JSON.stringify(op === "fleet" ? fleet() : op === "detail" ? { ...external, deliveryOutcome: "never-posted", body: "Synthetic body", humanQuestions: null, humanDetail: null } : [external]));
    await m.refresh();await assert.rejects(() => m.detail(id), /changed since listing/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("bounded runner rejects nonzero exits, invalid UTF-8, output floods, timeout and abort", async () => {
  const node = process.execPath;
  assert.equal(await runBounded(node, ["-e", 'process.stdout.write("[]")']), "[]");
  await assert.rejects(() => runBounded(node, ["-e", 'process.exit(2)']), /failed/);
  await assert.rejects(() => runBounded(node, ["-e", 'process.stdout.write(Buffer.from([255]))']), /UTF/);
  await assert.rejects(() => runBounded(node, ["-e", 'process.stdout.write("x".repeat(300000))']), /limit/);
  await assert.rejects(() => runBounded(node, ["-e", 'setTimeout(()=>{},10000)'], undefined, 30), /timed out/);
  const abort = new AbortController(); abort.abort();
  await assert.rejects(() => runBounded(node, ["-e", 'process.stdout.write("[]")'], abort.signal), /aborted/);
});
