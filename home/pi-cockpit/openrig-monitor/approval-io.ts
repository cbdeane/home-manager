import { constants } from "node:fs";
import { open, lstat, mkdir, rename, unlink, rmdir } from "node:fs/promises";
import { createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { spawn } from "node:child_process";
import { dirname, isAbsolute, join } from "node:path";
import { ApprovalFailure, DefinitiveApprovalRejection, isDefinitiveApprovalRejection, hashApproval, type ApprovalPins, type ApprovalProof, type PendingApproval } from "./approval.ts";
const fail = (code: string): never => { throw new ApprovalFailure(code); };
async function directory(path: string) {
  if (!isAbsolute(path)) fail("approval_private_directory");
  const s = await lstat(path);
  if (!s.isDirectory() || s.isSymbolicLink() || s.uid !== process.getuid?.() || (s.mode & 0o777) !== 0o700) fail("approval_private_directory");
}
async function privateRead(path: string, max: number): Promise<string> {
  await directory(dirname(path));
  const fd = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const s = await fd.stat();
    if (!s.isFile() || s.uid !== process.getuid?.() || (s.mode & 0o777) !== 0o600 || s.nlink !== 1 || s.size > max) fail("approval_private_file");
    return new TextDecoder("utf-8", { fatal: true }).decode(await fd.readFile());
  } finally { await fd.close(); }
}
export async function loadApprovalPins(path: string): Promise<ApprovalPins | null> {
  let text: string;
  try { text = await privateRead(path, 16_384); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; return fail("approval_configuration_unavailable"); }
  try {
    const r = JSON.parse(text);
    const keys = ["version", "enabled", "origin", "rigId", "principal", "brokerId", "keyId", "publicKeyPem", "allowedOwners"];
    if (!r || typeof r !== "object" || Object.keys(r).sort().join("\0") !== keys.sort().join("\0") || r.version !== 1 || r.enabled !== true) fail("approval_configuration_invalid");
    const { version: _version, enabled: _enabled, ...pins } = r;
    return pins;
  } catch { return fail("approval_configuration_invalid"); }
}
/** One-time initializer, never called by polling/resolution. Caller must obtain
 * exact local setup approval first. Only public material is returned. */
export async function initializeApprovalKey(path: string) {
  await directory(dirname(path));
  await mkdir(path, { mode: 0o700 }); // Exclusive; never overwrite/reuse a pre-existing directory/key.
  const pair = generateKeyPairSync("ed25519");
  const publicKeyPem = pair.publicKey.export({ type: "spki", format: "pem" }).toString();
  const fd = await open(join(path, "signing-key.pem"), constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
  try { await fd.writeFile(pair.privateKey.export({ type: "pkcs8", format: "pem" })); await fd.sync(); } finally { await fd.close(); }
  const parent = await open(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { await parent.sync(); } finally { await parent.close(); }
  return { publicKeyPem, fingerprint: hashApproval(pair.publicKey.export({ type: "spki", format: "der" })) };
}
export async function signWithApprovalKey(path: string, pins: Pick<ApprovalPins, "publicKeyPem">, bytes: Buffer, allowSign: () => boolean = () => true): Promise<string> {
  try {
    const key = createPrivateKey(await privateRead(join(path, "signing-key.pem"), 512));
    const expected = createPublicKey(pins.publicKeyPem).export({ type: "spki", format: "der" });
    if (key.asymmetricKeyType !== "ed25519" || !createPublicKey(key).export({ type: "spki", format: "der" }).equals(expected)) fail("approval_key_mismatch");
    if (!allowSign()) fail("interactive_write_not_allowed");
    return sign(null, bytes, key).toString("base64url");
  } catch (e) { if (e instanceof ApprovalFailure) throw e; return fail("approval_key_unavailable"); }
}
const qid = (id: string) => /^qitem-(?:\d{14}-[a-f0-9]{8,32}|recovery-[a-f0-9]{8,32})$/.test(id);
const nonce = (id: string) => /^[A-Za-z0-9_-]{22,80}$/.test(id);
function metadata(raw: unknown, rejectionAllowed: (code: unknown) => boolean = isDefinitiveApprovalRejection): PendingApproval & { status: "pending" | "committed" | "rejected"; actionId?: string; committedAt?: string; rejectionCode?: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("approval_metadata_invalid");
  const m = raw as Record<string, any>;
  const keys = ["requestId", "qitemId", "payloadHash", "signerFingerprint", "createdAt", "status", ...(m.status === "committed" ? ["actionId", "committedAt"] : m.status === "rejected" ? ["rejectionCode"] : [])];
  if (Object.keys(m).sort().join("\0") !== keys.sort().join("\0") || !qid(m.qitemId) || !nonce(m.requestId) || !/^[a-f0-9]{64}$/.test(m.payloadHash) || !/^[a-f0-9]{64}$/.test(m.signerFingerprint) || !["pending", "committed", "rejected"].includes(m.status) || (m.status === "rejected" && !rejectionAllowed(m.rejectionCode)) || typeof m.createdAt !== "string" || !Number.isFinite(Date.parse(m.createdAt)) || (m.status === "committed" && (typeof m.actionId !== "string" || m.actionId.length > 160 || !Number.isFinite(Date.parse(m.committedAt))))) fail("approval_metadata_invalid");
  return m as ReturnType<typeof metadata>;
}
export class ApprovalJournal {
  readonly path: string;
  private readonly rejectionAllowed: (code: unknown) => boolean;
  constructor(path: string, rejectionAllowed: (code: unknown) => boolean = isDefinitiveApprovalRejection) { this.path = path; this.rejectionAllowed = rejectionAllowed; }
  private async read(name: string) {
    try { return metadata(JSON.parse(await privateRead(join(this.path, name), 2048)), this.rejectionAllowed); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return null; return fail("approval_metadata_unavailable"); }
  }
  async pendingFor(qitemId: string) {
    if (!qid(qitemId)) return fail("approval_metadata_invalid");
    const m = await this.read(`${qitemId}.json`); if (!m || m.status !== "pending") return null;
    const { status: _status, rejectionCode: _rejectionCode, ...rest } = m; return rest;
  }
  async forRequest(requestId: string) {
    if (!nonce(requestId)) return fail("approval_metadata_invalid");
    const m = await this.read(`request-${requestId}.json`); if (!m) return fail("approval_request_unknown");
    const { status: _status, actionId: _actionId, committedAt: _committedAt, rejectionCode: _rejectionCode, ...rest } = m; return rest;
  }
  private async locked(fn: () => Promise<void>) {
    await directory(dirname(this.path));
    await mkdir(this.path, { mode: 0o700 }).catch(e => { if (e.code !== "EEXIST") throw e; }); await directory(this.path);
    const lock = join(this.path, "write.lock");
    try { await mkdir(lock, { mode: 0o700 }); } catch { return fail("approval_state_locked"); }
    try { await fn(); } finally { await rmdir(lock); }
  }
  private async atomic(name: string, value: unknown) {
    const destination = join(this.path, name), temp = join(this.path, `.tmp-${randomBytes(16).toString("hex")}`);
    try {
      try { await privateRead(destination, 2048); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
      const fd = await open(temp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
      try { await fd.writeFile(JSON.stringify(value)); await fd.sync(); } finally { await fd.close(); }
      await rename(temp, destination);
      const parent = await open(this.path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
      try { await parent.sync(); } finally { await parent.close(); }
    } finally { await unlink(temp).catch(() => {}); }
  }
  async recordPending(m: PendingApproval) {
    await this.locked(async () => {
      if (await this.pendingFor(m.qitemId)) fail("prior_approval_needs_receipt_recovery");
      if (await this.read(`request-${m.requestId}.json`)) fail("approval_request_collision");
      const value = metadata({ ...m, status: "pending" }, this.rejectionAllowed);
      // Request index first: a partial write can be recovered by request ID and
      // never licenses a decision. No full proof/question/decision is persisted.
      await this.atomic(`request-${m.requestId}.json`, value); await this.atomic(`${m.qitemId}.json`, value);
    });
  }
  async recordRejected(m: PendingApproval, code: string) {
    await this.locked(async () => {
      const original = await this.read(`request-${m.requestId}.json`);
      if (!original || original.status === "committed" || ["requestId", "qitemId", "payloadHash", "signerFingerprint", "createdAt"].some(k => original[k as keyof PendingApproval] !== m[k as keyof PendingApproval])) fail("approval_metadata_mismatch");
      const value = metadata({ ...m, status: "rejected", rejectionCode: code }, this.rejectionAllowed);
      await this.atomic(`request-${m.requestId}.json`, value);
      const current = await this.read(`${m.qitemId}.json`);
      if (current?.requestId === m.requestId) await this.atomic(`${m.qitemId}.json`, value);
    });
  }
  async recordCommitted(m: PendingApproval, actionId: string, committedAt: string) {
    await this.locked(async () => {
      const original = await this.forRequest(m.requestId);
      if (["requestId", "qitemId", "payloadHash", "signerFingerprint", "createdAt"].some(k => original[k as keyof PendingApproval] !== m[k as keyof PendingApproval])) fail("approval_metadata_mismatch");
      const value = metadata({ ...m, status: "committed", actionId, committedAt }, this.rejectionAllowed);
      await this.atomic(`request-${m.requestId}.json`, value);
      const current = await this.read(`${m.qitemId}.json`);
      if (current?.requestId === m.requestId) await this.atomic(`${m.qitemId}.json`, value);
    });
  }
}
const quote = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;
export function approvalCommand(verb: "capabilities" | "preview" | "resolve" | "receipt", id?: string): string[] {
  if (!["capabilities", "preview", "resolve", "receipt"].includes(verb) || (verb === "preview" ? !id || !qid(id) : verb === "receipt" ? !id || !nonce(id) : id !== undefined)) fail("approval_transport_scope");
  const args = ["env", "-u", "OPENRIG_SESSION_NAME", "-u", "RIGGED_SESSION_NAME", "-u", "OPENRIG_SENDER", "-u", "RIGGED_SENDER", "/usr/local/bin/rig", "cockpit-approval", verb,
    ...(verb === "resolve" ? ["--stdin"] : []), "--json", ...(id ? ["--", id] : [])];
  return ["-T", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", "-o", "StrictHostKeyChecking=yes", "-o", "ForwardAgent=no", "-o", "ClearAllForwardings=yes", "-o", "PermitLocalCommand=no", "--", "rig-control", args.map(quote).join(" ")];
}
export function approvalRequest(ssh: string, verb: "capabilities" | "preview" | "resolve" | "receipt", id?: string, proof?: ApprovalProof, signal?: AbortSignal): Promise<unknown> {
  const args = approvalCommand(verb, id), input = proof === undefined ? "" : JSON.stringify(proof);
  if ((verb === "resolve") !== (proof !== undefined) || Buffer.byteLength(input) > 32_768 || signal?.aborted) return Promise.reject(new ApprovalFailure("approval_transport_scope"));
  return new Promise((resolve, reject) => {
    // Local SSH plumbing only. Do not give the child provider credentials,
    // cockpit/session context or arbitrary SendEnv material from the Pi process.
    const env: NodeJS.ProcessEnv = { LANG: "C", LC_ALL: "C" };
    for (const key of ["PATH", "HOME", "USER", "LOGNAME", "SSH_AUTH_SOCK"]) if (process.env[key] !== undefined) env[key] = process.env[key];
    const child = spawn(ssh, args, { stdio: ["pipe", "pipe", "pipe"], shell: false, env });
    let finished = false, out = Buffer.alloc(0), stderrBytes = 0;
    const finish = (error?: Error, value?: unknown) => { if (finished) return; finished = true; clearTimeout(timer); signal?.removeEventListener("abort", abort); if (error) { child.kill("SIGTERM"); setTimeout(() => { if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL"); }, 250).unref(); reject(error); } else resolve(value); };
    const abort = () => finish(new ApprovalFailure("approval_transport_aborted"));
    const timer = setTimeout(() => finish(new ApprovalFailure("approval_transport_timeout")), 15_000);
    signal?.addEventListener("abort", abort, { once: true });
    child.stdout.on("data", chunk => { if (finished) return; out = Buffer.concat([out, chunk]); if (out.length > 262_144) finish(new ApprovalFailure("approval_transport_limit")); });
    child.stderr.on("data", chunk => { if (finished) return; stderrBytes += chunk.length; if (stderrBytes > 262_144) finish(new ApprovalFailure("approval_transport_limit")); });
    child.on("error", () => finish(new ApprovalFailure("approval_transport_failed")));
    child.stdin.on("error", () => finish(new ApprovalFailure("approval_transport_failed")));
    child.on("close", code => {
      if (finished) return;
      try {
        const raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(out));
        if (code !== 0 || (raw && typeof raw.error === "string")) return finish(raw && isDefinitiveApprovalRejection(raw.error) ? new DefinitiveApprovalRejection(raw.error) : new ApprovalFailure("approval_native_refused"));
        finish(undefined, raw);
      } catch { finish(new ApprovalFailure("approval_transport_json")); }
    });
    child.stdin.end(input);
  });
}
