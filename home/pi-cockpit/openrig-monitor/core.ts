import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdir, lstat, open, rename, rmdir, unlink } from "node:fs/promises";
import { join } from "node:path";

export const RIG_ID = "01M5RXBPHP0TYSXFBG2X517M2Q";
export const SEATS = new Set([
  "architecture-collaborator@luhono", "delivery-planning-planner@luhono",
  "agent-engineering-lead@luhono", "agent-engineering-implementer@luhono",
  "frontend-engineering-lead@luhono", "frontend-engineering-implementer@luhono",
  "independent-review-reviewer@luhono", "infrastructure-engineering-lead@luhono",
  "infrastructure-engineering-implementer@luhono", "knowledge-evidence-curator@luhono",
  "product-engineering-lead@luhono", "product-engineering-implementer@luhono",
  "quality-engineering-gatekeeper@luhono", "security-engineering-gatekeeper@luhono",
]);
// Read-only discovery identity, not an enrolled resolution owner or a dispatch seat.
export const HUMAN_DESTINATION = "charles@external";
export const MAX_BYTES = 262_144;
export const MAX_ROWS = 100;
export type ReadOperation = "queue" | "fleet" | "detail" | "capture";
const QITEM = /^qitem-(?:\d{14}-[a-f0-9]{8,32}|recovery-[a-f0-9]{8,32})$/;
export function validateId(id: string): void { if (!QITEM.test(id)) throw Error("Invalid canonical queue item ID"); }
function quote(value: string): string { return "'" + value.replaceAll("'", "'\"'\"'") + "'"; }

// No arbitrary remote command, actor, message body, env or write verb accepted.
export function buildReadCommand(op: ReadOperation, argument?: string): string[] {
  let args: string[];
  switch (op) {
    case "queue": args = ["queue", "list", "-A", "--limit", "101", "--json"]; break;
    case "fleet": args = ["ps", "--no-cleanup", "--nodes", "--rig", "luhono", "--json", "--fields", "rigId,canonicalSessionName,lifecycleState,agentActivity,assignedWorkCount,pendingWorkCount,inProgressWorkCount,blockedWorkCount"]; break;
    case "detail": validateId(argument ?? ""); args = ["queue", "show", argument!, "--full", "--json"]; break;
    case "capture":
      if (!SEATS.has(argument ?? "")) throw Error("Unapproved canonical seat");
      args = ["capture", argument!, "--lines", "60", "--json"]; break;
    default: throw Error("Unsupported read operation");
  }
  const remote = ["env", "-u", "OPENRIG_SESSION_NAME", "-u", "RIGGED_SESSION_NAME", "/usr/local/bin/rig", ...args].map(quote).join(" ");
  return ["-T", "-o", "BatchMode=yes", "-o", "ConnectTimeout=5", "-o", "ForwardAgent=no", "-o", "ClearAllForwardings=yes", "-o", "PermitLocalCommand=no", "rig-control", remote];
}

export async function runBounded(executable: string, args: string[], signal?: AbortSignal, timeoutMs = 12_000): Promise<string> {
  if (signal?.aborted) throw Error("Read aborted");
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { stdio: ["ignore", "pipe", "pipe"] });
    const chunks: Buffer[] = [];
    let bytes = 0, settled = false;
    let killTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true; clearTimeout(timer); signal?.removeEventListener("abort", abort);
      if (error) {
        child.kill("SIGTERM"); killTimer = setTimeout(() => child.kill("SIGKILL"), 500); killTimer.unref();
        reject(error);
      } else {
        try { resolve(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))); }
        catch { reject(Error("Invalid UTF-8 response")); }
      }
    };
    const abort = () => finish(Error("Read aborted"));
    const timer = setTimeout(() => finish(Error("Read timed out")), timeoutMs);
    signal?.addEventListener("abort", abort, { once: true });
    // Cap combined stdout/stderr; never echo remote stderr into logs/prompts.
    child.stdout.on("data", (chunk: Buffer) => {
      if (settled) return;
      bytes += chunk.length;
      if (bytes > MAX_BYTES) finish(Error("Read exceeded output limit")); else chunks.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      bytes += chunk.length; if (bytes > MAX_BYTES) finish(Error("Read exceeded output limit"));
    });
    child.on("error", () => finish(Error("Read executable failed to start")));
    child.on("close", (code) => {
      if (killTimer) clearTimeout(killTimer);
      finish(code === 0 ? undefined : Error("Read command failed; verify SSH access and CLI compatibility"));
    });
  });
}

function json(text: string): unknown {
  if (Buffer.byteLength(text) > MAX_BYTES) throw Error("JSON exceeds output limit");
  try { return JSON.parse(text); } catch { throw Error("Expected one strict JSON document from OpenRig"); }
}
function object(x: unknown): Record<string, unknown> {
  if (!x || typeof x !== "object" || Array.isArray(x)) throw Error("Invalid JSON object");
  return x as Record<string, unknown>;
}
function string(x: unknown, max = 8192): string {
  if (typeof x !== "string" || x.length > max || x.includes("\0")) throw Error("Invalid string field");
  return x;
}
function timestamp(x: unknown): string {
  const s = string(x, 32);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s) || !Number.isFinite(Date.parse(s))) throw Error("Invalid timestamp field");
  return s;
}
function seat(x: unknown): string {
  const s = string(x, 100); if (!SEATS.has(s)) throw Error("Unexpected seat destination/source"); return s;
}
export interface QueueRow {
  qitemId: string; tsUpdated: string; destinationSession: string; sourceSession: string;
  state: string; blockedOn: string | null; summary: string;
  humanIntent?: "decision" | "update" | null;
  deliveryOutcome?: "posted" | "transport-failed" | "never-posted" | null;
  deliveryFailureDetail?: string | null;
}
function queueRow(value: unknown): QueueRow {
  const x = object(value), id = string(x.qitemId, 100); validateId(id);
  const state = string(x.state, 32);
  if (!["pending", "in-progress", "blocked", "done", "canceled", "handed-off", "failed", "denied"].includes(state)) throw Error("Unknown queue state");
  const destinationSession = x.destinationSession === HUMAN_DESTINATION ? HUMAN_DESTINATION : seat(x.destinationSession);
  const sourceSession = seat(x.sourceSession);
  if (x.humanIntent != null && (typeof x.humanIntent !== "string" || !["decision", "update"].includes(x.humanIntent))) throw Error("Unknown human intent");
  if (x.deliveryOutcome != null && (typeof x.deliveryOutcome !== "string" || !["posted", "transport-failed", "never-posted"].includes(x.deliveryOutcome))) throw Error("Unknown human delivery outcome");
  return { qitemId: id, tsUpdated: timestamp(x.tsUpdated), destinationSession,
    sourceSession, state, blockedOn: x.blockedOn === null ? null : string(x.blockedOn, 200), summary: string(x.summary),
    humanIntent: (x.humanIntent ?? null) as QueueRow["humanIntent"], deliveryOutcome: (x.deliveryOutcome ?? null) as QueueRow["deliveryOutcome"],
    deliveryFailureDetail: x.deliveryFailureDetail == null ? null : string(x.deliveryFailureDetail) };
}
export function parseQueue(text: string): QueueRow[] {
  const value = json(text);
  if (!Array.isArray(value) || value.length > MAX_ROWS) throw Error("Unexpected or incomplete queue listing (limit 100)");
  // External requests are admitted only from this rig's canonical source scope.
  // No arbitrary @external destinations, foreign rigs, or new resolution owners.
  const rows = value.filter(v => {
    const x = object(v); const dest = string(x.destinationSession, 200);
    return dest.endsWith("@luhono") || (dest === HUMAN_DESTINATION && string(x.sourceSession, 200).endsWith("@luhono"));
  }).map(queueRow);
  if (new Set(rows.map(r => r.qitemId)).size !== rows.length) throw Error("Duplicate queue IDs");
  return rows;
}
export interface FleetRow {
  canonicalSessionName: string; lifecycleState: string; activity: string; activityAt: string | null;
  assigned: number; pending: number; inProgress: number; blocked: number;
}
function count(x: unknown): number {
  if (x === undefined) return 0;
  if (!Number.isSafeInteger(x) || Number(x) < 0) throw Error("Invalid queue count"); return Number(x);
}
export function parseFleet(text: string): FleetRow[] {
  const x = object(json(text));
  if (x.truncated !== false || x.totalNodes !== 14 || !Array.isArray(x.entries) || x.entries.length !== 14) throw Error("Incomplete or changed fleet topology; inspection required");
  const rows = x.entries.map(v => {
    const r = object(v); if (r.rigId !== RIG_ID) throw Error("Unexpected rig identity");
    const a = object(r.agentActivity);
    const raw = string(a.state, 64);
    const activity = a.stale === true ? "unknown/stale" : raw;
    return { canonicalSessionName: seat(r.canonicalSessionName), lifecycleState: string(r.lifecycleState, 64), activity,
      activityAt: a.eventAt === null || a.eventAt === undefined ? null : timestamp(a.eventAt),
      assigned: count(r.assignedWorkCount), pending: count(r.pendingWorkCount), inProgress: count(r.inProgressWorkCount), blocked: count(r.blockedWorkCount) };
  });
  if (new Set(rows.map(r => r.canonicalSessionName)).size !== 14) throw Error("Duplicate fleet seats");
  return rows;
}
export function isNativeHumanGate(row: QueueRow): boolean {
  return SEATS.has(row.destinationSession) && row.state === "blocked" && row.blockedOn === "gate:human";
}
export function isHuman(row: QueueRow): boolean {
  if (isNativeHumanGate(row)) return true;
  return row.destinationSession === HUMAN_DESTINATION && SEATS.has(row.sourceSession)
    && ["pending", "in-progress", "blocked"].includes(row.state)
    && (row.humanIntent !== "update" || row.deliveryOutcome === "never-posted" || row.deliveryOutcome === "transport-failed");
}
export function requestStatus(row: QueueRow): string {
  if (row.deliveryOutcome === "never-posted" || row.deliveryOutcome === "transport-failed") return `DELIVERY FAILED: ${row.deliveryOutcome} · view-only`;
  return isNativeHumanGate(row) ? "Native human gate · enrolled confirmation required" : "Human-directed request · view-only";
}
function requestMetadataHash(row: QueueRow): string {
  return createHash("sha256").update(JSON.stringify([row.sourceSession, row.destinationSession, row.state, row.blockedOn, row.humanIntent ?? null, row.deliveryOutcome ?? null])).digest("hex");
}
export interface RequestDetail extends QueueRow {
  body: string; humanDetail: unknown; humanQuestions: unknown; fingerprint: string;
}
export function parseDetail(text: string, expectedId: string, expectedDestination: string): RequestDetail {
  const x = object(json(text)), row = queueRow(x);
  if (row.qitemId !== expectedId || row.destinationSession !== expectedDestination || !isHuman(row)) throw Error("Request changed, moved, or no longer requires human attention; refresh first");
  if ((x.fieldsElided !== undefined && (!Array.isArray(x.fieldsElided) || x.fieldsElided.length > 0))
    || x.bodyTruncated === true || (x.readView !== undefined && object(x.readView).complete !== true)) throw Error("Incomplete request details");
  const body = string(x.body, 180_000);
  for (const key of ["humanDetail", "humanQuestions", "humanIntent"]) {
    if (!(key in x)) throw Error("Missing question fields");
  }
  const d = { ...row, body, humanDetail: x.humanDetail, humanQuestions: x.humanQuestions };
  const fingerprint = createHash("sha256").update(JSON.stringify(d)).digest("hex");
  return { ...d, fingerprint };
}

export type ReadTransport = (op: ReadOperation, arg?: string, signal?: AbortSignal) => Promise<string>;
export interface Snapshot {
  fleet: FleetRow[]; work: QueueRow[]; humanRequests: QueueRow[];
  connected: boolean; lastSuccess: string | null; error: string | null;
}
export class Monitor {
  private current: Snapshot = { fleet: [], work: [], humanRequests: [], connected: false, lastSuccess: null, error: null };
  private pending?: Promise<void>;
  private read: ReadTransport;
  constructor(read: ReadTransport) { this.read = read; }
  snapshot(): Snapshot { return structuredClone(this.current); }
  refresh(signal?: AbortSignal): Promise<void> {
    if (this.pending) return this.pending;
    this.pending = (async () => {
      try {
        const [fleetText, queueText] = await Promise.all([this.read("fleet", undefined, signal), this.read("queue", undefined, signal)]);
        const fleet = parseFleet(fleetText), work = parseQueue(queueText);
        this.current = { fleet, work, humanRequests: work.filter(isHuman), connected: true, lastSuccess: new Date().toISOString(), error: null };
      } catch {
        this.current = { ...this.current, connected: false, error: "OpenRig read failed or contract changed; retained data is stale. Refresh/check SSH and CLI compatibility." };
      } finally { this.pending = undefined; }
    })();
    return this.pending;
  }
  async detail(id: string, signal?: AbortSignal): Promise<RequestDetail> {
    validateId(id);
    if (!this.current.connected || !this.current.lastSuccess || Date.now() - Date.parse(this.current.lastSuccess) > 60_000) throw Error("Refresh stale/disconnected listing before inspecting a request");
    const before = this.current.humanRequests.find(r => r.qitemId === id);
    if (!before) throw Error("Request is not in the current human-attention listing");
    const d = parseDetail(await this.read("detail", id, signal), id, before.destinationSession);
    if (d.tsUpdated !== before.tsUpdated || requestMetadataHash(d) !== requestMetadataHash(before)) throw Error("Request changed since listing; refresh and inspect again");
    return d;
  }
  async capture(destination: string, signal?: AbortSignal): Promise<string> {
    if (!SEATS.has(destination)) throw Error("Unapproved canonical seat");
    const text = await this.read("capture", destination, signal);
    // Strict JSON output but no guessing an undocumented pane schema.
    const value = object(json(text));
    return JSON.stringify(value, null, 2);
  }
}

// Escape terminal controls, bidi overrides and invisible formatting without
// silently removing text. Newlines/tabs retain useful question structure.
export function displayText(text: string): string {
  return text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,
    ch => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));
}
export const RESOLUTION_BLOCKER = "Live resolution unavailable: native human identity and atomic expected-version/destination checks are not established. No decision was sent or recorded. Ordinary rig send is informational, not approval evidence.";
export function resolutionUnavailable(): never { throw Error(RESOLUTION_BLOCKER); }

interface Notice { tsUpdated: string; notification: "attempted" | "notified"; statusHash?: string }
export async function notifyNewRequests(directory: string, rows: QueueRow[], notify: (text: string) => Promise<void>): Promise<void> {
  await mkdir(directory, { mode: 0o700, recursive: true });
  const ds = await lstat(directory);
  if (!ds.isDirectory() || ds.isSymbolicLink() || ds.uid !== process.getuid?.() || (ds.mode & 0o777) !== 0o700) throw Error("Notification state requires a private directory (0700)");
  const lock = join(directory, "notifications.lock");
  try { await mkdir(lock, { mode: 0o700 }); }
  catch (e) { if ((e as NodeJS.ErrnoException).code === "EEXIST") return; throw e; }
  const file = join(directory, "notifications.json");
  const temporary = join(directory, ".notifications-" + randomUUID());
  try {
    let ledger: Record<string, Notice> = Object.create(null);
    try {
      const f = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        const s = await f.stat();
        if (!s.isFile() || s.size > 200_000 || s.uid !== process.getuid?.() || (s.mode & 0o777) !== 0o600) throw Error("Unsafe notification metadata");
        const parsed = object(JSON.parse(await f.readFile("utf8")));
        if (Object.keys(parsed).length > 1000) throw Error("Notification metadata limit");
        for (const [id, val] of Object.entries(parsed)) {
          validateId(id); const v = object(val); timestamp(v.tsUpdated);
          const keys = Object.keys(v).sort().join(",");
          if (!["notification,tsUpdated", "notification,statusHash,tsUpdated"].includes(keys)
            || (v.statusHash !== undefined && (typeof v.statusHash !== "string" || !/^[a-f0-9]{64}$/.test(v.statusHash)))
            || !["attempted", "notified"].includes(String(v.notification))) throw Error("Invalid notification metadata");
          ledger[id] = v as unknown as Notice;
        }
      } finally { await f.close(); }
    } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
    const save = async () => {
      if (Object.keys(ledger).length > 1000) throw Error("Notification metadata limit; review local metadata before continuing");
      const f = await open(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
      try { await f.writeFile(JSON.stringify(ledger)); await f.sync(); } finally { await f.close(); }
      await rename(temporary, file);
    };
    for (const row of rows) {
      if (!isHuman(row)) continue;
      validateId(row.qitemId); timestamp(row.tsUpdated);
      const statusHash = requestMetadataHash(row);
      if (ledger[row.qitemId]?.tsUpdated === row.tsUpdated && ledger[row.qitemId]?.statusHash === statusHash) continue;
      ledger[row.qitemId] = { tsUpdated: row.tsUpdated, notification: "attempted", statusHash };
      // Persist before display: ambiguous notification failures are not retried.
      await save();
      try {
        await notify(`OpenRig needs your attention: ${row.qitemId}\nOwner: ${row.destinationSession}\n${requestStatus(row)}\nInspect the exact request with /openrig questions.`);
        ledger[row.qitemId].notification = "notified"; await save();
      } catch { /* attempted remains durable; the board still shows the request */ }
    }
  } finally { await unlink(temporary).catch(() => {}); await rmdir(lock); }
}
