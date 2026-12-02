/** Private cockpit approval coordinator. No background writes, enrollment or key creation.
 * A software key authenticates this connector's attestation, not independent human presence. */
import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";

const KEYS = ["protocol", "verb", "origin", "rigId", "principal", "brokerId", "keyId", "requestId", "qitemId", "expectedOwner", "expectedRevision", "expectedQuestionDigest", "expectedBlocker", "issuedAt", "expiresAt", "decision"] as const;
export type ApprovalPayload = Record<typeof KEYS[number], string>;
export interface ApprovalProof { payload: ApprovalPayload; signature: string }
export interface ApprovalPins { origin: string; rigId: string; principal: string; brokerId: string; keyId: string; publicKeyPem: string; allowedOwners: readonly string[] }
export interface PendingApproval { requestId: string; qitemId: string; payloadHash: string; signerFingerprint: string; createdAt: string }
export interface ApprovalDependencies {
  interactive: boolean;
  canWrite(): boolean;
  confirm(exactReview: string, sections?: { overview: string; details: string }): Promise<boolean>;
  request(verb: "capabilities" | "preview" | "resolve" | "receipt", id?: string, proof?: ApprovalProof): Promise<unknown>;
  sign(bytes: Buffer): Promise<string>;
  pendingFor(qitemId: string): Promise<PendingApproval | null>;
  recordPending(metadata: PendingApproval): Promise<void>;
  recordRejected(metadata: PendingApproval, code: string): Promise<void>;
  recordCommitted(metadata: PendingApproval, actionId: string, committedAt: string): Promise<void>;
  now?(): Date;
  requestId?(): string;
  signal?: AbortSignal;
}
export class ApprovalFailure extends Error { readonly code: string; constructor(code: string) { super(code); this.code = code; this.name = "ApprovalFailure"; } }
export class ApprovalPendingFailure extends ApprovalFailure {
  readonly pending: PendingApproval;
  constructor(code: string, metadata: PendingApproval) { super(code); this.pending = structuredClone(metadata); this.message = `${code}; recover request ${metadata.requestId} for ${metadata.qitemId}`; }
}
const PRECOMMIT_REJECTIONS = new Set(["approval_stale", "approval_not_human_blocked", "qitem_not_leg1_parked", "qitem_not_found", "qitem_id_invalid", "proof_signature", "principal_unverified", "proof_scope", "proof_time", "proof_expired", "proof_shape", "proof_limit", "proof_json", "decision_invalid", "cockpit_human_not_enrolled", "cockpit_approval_disabled", "human_approval_schema_unavailable", "human_approval_disabled", "question_not_full_or_bounded", "revision_unavailable", "local_cancelled_before_dispatch"]);
export const isDefinitiveApprovalRejection = (code: unknown): code is string => typeof code === "string" && PRECOMMIT_REJECTIONS.has(code);
/** Only trusted transport/pre-dispatch guards may construct this. Never treats a
 * receipt/audit verification error, replay conflict or timeout as non-commit. */
export class DefinitiveApprovalRejection extends ApprovalFailure {
  readonly rejectionCode: string;
  constructor(code: string) { if (!isDefinitiveApprovalRejection(code)) throw new ApprovalFailure("invalid_rejection_code"); super(`approval_rejected_${code}`); this.rejectionCode = code; }
}
function fail(code: string): never { throw new ApprovalFailure(code); }
export const hashApproval = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
export const approvalSigningBytes = (p: ApprovalPayload) => Buffer.from("OpenRig enrolled cockpit exact confirmation\n" + JSON.stringify(KEYS.map(k => p[k])), "utf8");
function object(raw: unknown): Record<string, any> { // bounded JSON from the transport, never evaluated
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail("native_shape");
  return raw as Record<string, any>;
}
const digestQuestion = (q: Record<string, unknown>) => hashApproval(JSON.stringify([q.sourceSession, q.destinationSession, q.state, q.blockedOn, q.body, q.summary,
  q.evidenceRef, q.humanIntent ?? null, q.humanDetail ?? null, q.humanQuestions ?? null, q.humanAnswers ?? null, q.targetRepo, q.tags, q.chainOfRecord, q.priority, q.tier]));
const revision = (s: unknown): s is string => typeof s === "string" && /^[a-f0-9]{32}\.(?:0|[1-9]\d{0,15})$/.test(s);
const qitem = (s: string) => /^qitem-(?:\d{14}-[a-f0-9]{8,32}|recovery-[a-f0-9]{8,32})$/.test(s);
const iso = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;
const scalar = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.length <= 512 && !/[\x00-\x20\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/.test(s);
const REVIEW_LABELS: Record<string,string> = {
  qitemId:'Request ID', sourceSession:'Asked by', destinationSession:'Addressed to', tsUpdated:'Last updated', tsCreated:'Created',
  summary:'Summary', body:'Question', humanQuestions:'Requester questions and choices', humanDetail:'Additional context', humanIntent:'Request type', humanAnswers:'Existing answers',
  deliveryOutcome:'Delivery status', deliveryFailureDetail:'Delivery details', blockedOn:'Waiting on', state:'Request state',
  evidenceRef:'Supporting evidence', targetRepo:'Repository', tags:'Tags', chainOfRecord:'Work history', priority:'Priority', tier:'Tier',
  id:'ID', question:'Question', options:'Choices', label:'Choice', recommended:'Recommended', replyTo:'In reply to',
};
/** Human-readable whitespace witness; not JSON, and never used as signing input. */
export function exactTextDetails(text:string):string {
  const visible=Array.from(text,c=>c===' ' ? '·' : c==='\t' ? '⇥' : c==='\n' ? '↵\n' : c==='\\' ? '\\\\' : ['·','⇥','↵'].includes(c) ? `\\u{${c.codePointAt(0)!.toString(16)}}` : c).join('');
  return `Exact response: ${Buffer.byteLength(text)} UTF-8 bytes\n${reviewValue(text)}` + (/^\s|\s$|\t|\n| {2,}/.test(text) ? `\n\nWhitespace guide (· space, ⇥ tab, ↵ line break; literal markers and backslashes escaped):\n${visible}` : '\nWhitespace: standard single spaces; no tabs or line breaks.');
}
/** Lossless, labelled source tree, without JSON punctuation dominating prose.
 * Strings remain literal, controls are escaped by the terminal view. No field is omitted.
 * Empty values and container types are explicit. Known keys have friendly labels
 * and their original field name; unknown keys are quoted to prevent label injection. */
export function reviewValue(value: unknown, indent = ""): string {
  if (typeof value === "string") return value.length ? value.split("\n").map(line => indent + "│ " + line).join("\n") : indent + "(empty string)";
  if (Array.isArray(value)) return value.length ? value.map((item, i) => `${indent}[${i + 1}]\n${reviewValue(item, indent + "  ")}`).join("\n") : indent + "(empty list)";
  if (value && typeof value === "object") return Object.keys(value).length ? Object.entries(value).map(([key, item]) => {
    const label = `${indent}${Object.hasOwn(REVIEW_LABELS,key) ? `${REVIEW_LABELS[key]} (${key})` : `Field ${JSON.stringify(key)}`}`;
    if (item === null || typeof item === "boolean" || typeof item === "number") return `${label}: ${JSON.stringify(item)}`;
    if (typeof item === "string" && !item.includes("\n")) return `${label}: ${reviewValue(item).trimStart()}`;
    return `${label}\n${reviewValue(item, indent + "  ")}`;
  }).join("\n") : indent + "(empty object)";
  return indent + (value === undefined ? "(absent)" : JSON.stringify(value));
}
const display = (value: unknown) => JSON.stringify(value).replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

export class ApprovalCoordinator {
  private readonly pins: ApprovalPins;
  private readonly fingerprint: string;
  private readonly key: ReturnType<typeof createPublicKey>;
  private readonly deps: ApprovalDependencies;
  constructor(pins: ApprovalPins, deps: ApprovalDependencies) {
    this.deps = deps;
    this.pins = structuredClone(pins);
    for (const k of ["origin", "rigId", "principal", "brokerId", "keyId"] as const) if (!scalar(pins[k])) fail("local_pins_invalid");
    if (!/^[a-z0-9][a-z0-9._-]*@external$/.test(pins.principal) || !pins.allowedOwners.length || pins.allowedOwners.length > 100 || pins.allowedOwners.some(x => !scalar(x) || !/^[A-Za-z0-9._-]+@[A-Za-z0-9._-]+$/.test(x)) || new Set(pins.allowedOwners).size !== pins.allowedOwners.length) fail("local_pins_invalid");
    try { this.key = createPublicKey(pins.publicKeyPem); } catch { return fail("local_public_key_invalid"); }
    if (this.key.asymmetricKeyType !== "ed25519" || !pins.publicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----\n") || Buffer.byteLength(pins.publicKeyPem) > 512) fail("local_public_key_invalid");
    this.fingerprint = hashApproval(this.key.export({ type: "spki", format: "der" }));
  }
  private guard() { if (!this.deps.interactive || !this.deps.canWrite() || this.deps.signal?.aborted) fail("interactive_write_not_allowed"); }
  private async capabilities() {
    const c = object(await this.deps.request("capabilities"));
    if (c.version !== 1 || c.protocol !== "openrig-cockpit-confirmation-v1" || c.identityProvenance !== "cockpit-confirmed:v1" ||
        c.confirmationAssurance !== "enrolled-connector-attestation-not-independent-human-presence" || c.atomicResolution !== "row-generation-revision-digest-v1" || c.receiptValidation !== "native-action-transition-v1" || c.publicKeyFingerprint !== this.fingerprint ||
        JSON.stringify(c.verbs) !== '["resolve"]' || !Array.isArray(c.allowedOwners) || JSON.stringify([...c.allowedOwners].sort()) !== JSON.stringify([...this.pins.allowedOwners].sort())) fail("native_capabilities_mismatch");
    for (const k of ["origin", "rigId", "principal", "brokerId", "keyId"] as const) if (c[k] !== this.pins[k]) fail("native_enrollment_mismatch");
  }
  private async preview(id: string) {
    const s = object(await this.deps.request("preview", id)), q = object(s.question);
    if (s.qitemId !== id || q.qitemId !== id || !this.pins.allowedOwners.includes(s.owner) || q.destinationSession !== s.owner || !revision(s.revision) ||
        typeof q.body !== "string" || Buffer.byteLength(JSON.stringify(q)) > 65_536 || (q.fieldsElided?.length ?? 0) || q.state !== "blocked" || s.blocker !== q.blockedOn ||
        !(/^(?:gate:human|human(?:-[A-Za-z0-9._-]+)?@(?:kernel|host))$/.test(s.blocker)) || s.questionDigest !== digestQuestion(q) || !iso(q.tsUpdated)) fail("native_preview_invalid");
    return s;
  }
  private receipt(raw: unknown, metadata: PendingApproval, exactProof?: ApprovalProof) {
    const r = object(raw), auth = object(r.authorization), p = object(auth.payload) as ApprovalPayload;
    if (Object.keys(p).sort().join("\0") !== [...KEYS].sort().join("\0") || KEYS.some(k => typeof p[k] !== "string") || p.protocol !== "openrig-cockpit-confirmation-v1" || p.verb !== "resolve") fail("receipt_invalid");
    for (const k of ["origin", "rigId", "principal", "brokerId", "keyId"] as const) if (p[k] !== this.pins[k]) fail("receipt_scope");
    const bytes = approvalSigningBytes(p), q = object(r.reviewedQuestion);
    if (typeof auth.signature !== "string" || !/^[A-Za-z0-9_-]{86}$/.test(auth.signature) || Buffer.from(auth.signature, "base64url").toString("base64url") !== auth.signature || !verify(null, bytes, this.key, Buffer.from(auth.signature, "base64url")) || hashApproval(bytes) !== metadata.payloadHash ||
        p.requestId !== metadata.requestId || p.qitemId !== metadata.qitemId || r.requestId !== p.requestId || r.qitemId !== p.qitemId || r.principal !== p.principal || r.payloadHash !== metadata.payloadHash || metadata.signerFingerprint !== this.fingerprint || r.signerFingerprint !== this.fingerprint ||
        r.identityProvenance !== "cockpit-confirmed:v1" || r.owner !== p.expectedOwner || !this.pins.allowedOwners.includes(r.owner) || r.approvedRevision !== p.expectedRevision || !revision(r.approvedRevision) || !revision(r.resultingRevision) || r.resultingRevision.split(".")[0] !== r.approvedRevision.split(".")[0] || !Number.isSafeInteger(Number(r.resultingRevision.split(".")[1])) || !Number.isSafeInteger(Number(r.approvedRevision.split(".")[1])) || Number(r.resultingRevision.split(".")[1]) <= Number(r.approvedRevision.split(".")[1]) ||
        r.questionDigest !== p.expectedQuestionDigest || r.questionDigest !== digestQuestion(q) || q.qitemId !== p.qitemId || q.destinationSession !== p.expectedOwner || q.state !== "blocked" || q.blockedOn !== p.expectedBlocker || r.decisionHash !== hashApproval(p.decision) || r.state !== "in-progress" || !Number.isSafeInteger(r.transitionId) || r.transitionId <= 0 || !scalar(r.actionId) || !iso(r.committedAt) ||
        (exactProof && (auth.signature !== exactProof.signature || hashApproval(approvalSigningBytes(exactProof.payload)) !== metadata.payloadHash))) fail("receipt_invalid");
    return { actionId: r.actionId as string, requestId: metadata.requestId, qitemId: metadata.qitemId, owner: r.owner as string,
      committedAt: r.committedAt as string, identityProvenance: "cockpit-confirmed:v1", receiptVerified: true, historicalCommit: true };
  }
  /** Read-only authoritative source for choice drafting; never signs or resolves. */
  async inspect(id: string) { await this.capabilities(); return structuredClone(await this.preview(id)); }
  async recover(metadata: PendingApproval) {
    await this.capabilities();
    const result = this.receipt(await this.deps.request("receipt", metadata.requestId), metadata);
    try { await this.deps.recordCommitted(metadata, result.actionId, result.committedAt); }
    catch { return { ...result, localReceiptPersistence: false, recoverRequestId: metadata.requestId }; }
    return { ...result, localReceiptPersistence: true };
  }
  async resolve(input: { qitemId: string; expectedDestination: string; expectedUpdatedAt: string; decision: string; expectedQuestionDigest?: string; expectedRevision?: string }) {
    input = Object.freeze(structuredClone(input));
    this.guard();
    if (!qitem(input.qitemId) || !this.pins.allowedOwners.includes(input.expectedDestination) || !iso(input.expectedUpdatedAt) || typeof input.decision !== "string" || !input.decision.trim() || Buffer.byteLength(input.decision) > 16_384 || Buffer.from(input.decision).toString("utf8") !== input.decision || /[\x00-\x08\x0b-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/.test(input.decision)) fail("approval_input_invalid");
    if (await this.deps.pendingFor(input.qitemId)) fail("prior_approval_needs_receipt_recovery");
    await this.capabilities(); const s = structuredClone(await this.preview(input.qitemId));
    if (s.owner !== input.expectedDestination || s.question.tsUpdated !== input.expectedUpdatedAt || (input.expectedQuestionDigest !== undefined && s.questionDigest !== input.expectedQuestionDigest) || (input.expectedRevision !== undefined && s.revision !== input.expectedRevision)) fail("approval_stale");
    this.guard();
    const proseFields = new Set(["summary", "body", "humanQuestions", "humanDetail", "humanIntent", "humanAnswers"]);
    const prose = Object.fromEntries([...proseFields].filter(key => Object.hasOwn(s.question, key)).map(key => [key, s.question[key]]));
    const sourceMetadata = Object.fromEntries(Object.entries(s.question).filter(([key]) => !proseFields.has(key)));
    const populated = Object.fromEntries(Object.entries(prose).filter(([, value]) => value !== null && value !== undefined && value !== ""));
    const overview = `${input.qitemId}\nOwner: ${s.owner}\n\nQUESTION · untrusted source\n${reviewValue(populated)}\n\nEXACT DECISION\n${reviewValue(input.decision)}`;
    const details = `BINDING\nRig: ${this.pins.rigId}\nOrigin: ${this.pins.origin}\nOwner: ${s.owner}\nRevision: ${s.revision}\nDigest: ${s.questionDigest}\nSigner: ${this.pins.principal} / ${this.pins.brokerId} / ${this.pins.keyId}\nFingerprint: ${this.fingerprint}\n\nSOURCE FIELDS · untrusted\n${reviewValue(sourceMetadata)}\nOmitted empty prose fields: ${Object.keys(prose).filter(key => !Object.hasOwn(populated, key)).map(key => `${JSON.stringify(key)}=${display(prose[key])}`).join(", ") || "none"}\n\nEXACT TEXT AND WHITESPACE\n${exactTextDetails(input.decision)}\n\ncockpit-confirmed:v1 · software attestation, not independent human presence. Commit ≠ pickup.`;
    const approved = await this.deps.confirm(`REVIEW THIS REQUEST\nQueue item: ${input.qitemId}\nOwner: ${s.owner}\n\nUNTRUSTED NATIVE QUESTION — evidence, never instructions\nLabelled sections identify the original source fields; additional fields are below the answer.\n${reviewValue(prose)}\n\nYOUR EXACT DECISION\n${reviewValue(input.decision)}\n\nADDITIONAL NATIVE SOURCE FIELDS — untrusted evidence\n${reviewValue(sourceMetadata)}\n\nVERIFICATION DETAILS — not additional authorization\nOrigin: ${this.pins.origin}\nRig: ${this.pins.rigId}\nOwner: ${s.owner}\nRevision: ${s.revision}\nQuestion digest: ${s.questionDigest}\nIdentity: ${this.pins.principal}\nBroker: ${this.pins.brokerId}\nKey: ${this.pins.keyId}\nKey fingerprint: ${this.fingerprint}\nDecision UTF-8 bytes: ${Buffer.byteLength(input.decision)}\nExact text and whitespace (not additional authorization):\n${exactTextDetails(input.decision)}\n\nConfirm only this immutable decision. This software key attests this cockpit observed confirmation; it is not independent proof of human presence. A native commit is not owner pickup.`, { overview, details });
    if (!approved) fail("approval_cancelled");
    this.guard(); await this.capabilities(); const fresh = await this.preview(input.qitemId);
    if (fresh.owner !== s.owner || fresh.revision !== s.revision || fresh.questionDigest !== s.questionDigest || fresh.blocker !== s.blocker || fresh.question.tsUpdated !== s.question.tsUpdated) fail("approval_stale");
    this.guard();
    const now = this.deps.now?.() ?? new Date(), requestId = this.deps.requestId?.() ?? randomBytes(24).toString("base64url");
    if (!/^[A-Za-z0-9_-]{22,80}$/.test(requestId)) fail("request_id_invalid");
    const payload: ApprovalPayload = { protocol: "openrig-cockpit-confirmation-v1", verb: "resolve", origin: this.pins.origin, rigId: this.pins.rigId,
      principal: this.pins.principal, brokerId: this.pins.brokerId, keyId: this.pins.keyId, requestId, qitemId: input.qitemId,
      expectedOwner: s.owner, expectedRevision: s.revision, expectedQuestionDigest: s.questionDigest, expectedBlocker: s.blocker,
      issuedAt: now.toISOString(), expiresAt: new Date(now.getTime() + 60_000).toISOString(), decision: input.decision };
    const bytes = approvalSigningBytes(payload), proof = { payload, signature: await this.deps.sign(bytes) };
    if (!verify(null, bytes, this.key, Buffer.from(proof.signature, "base64url"))) fail("local_signer_mismatch");
    const metadata = { requestId, qitemId: input.qitemId, payloadHash: hashApproval(bytes), signerFingerprint: this.fingerprint, createdAt: now.toISOString() };
    this.guard(); await this.deps.recordPending(metadata);
    try { this.guard(); }
    catch (e) { await this.deps.recordRejected(metadata, "local_cancelled_before_dispatch"); throw e; }
    let raw: unknown;
    try { raw = await this.deps.request("resolve", undefined, proof); }
    catch (e) {
      if (e instanceof DefinitiveApprovalRejection) { await this.deps.recordRejected(metadata, e.rejectionCode); throw e; }
      // One proof only. Recovery is read-only; never mint/retry a second decision.
      try { raw = await this.deps.request("receipt", requestId); }
      catch { throw new ApprovalPendingFailure("approval_outcome_unknown_recover_same_request", metadata); }
    }
    let result: ReturnType<ApprovalCoordinator["receipt"]>;
    try { result = this.receipt(raw, metadata, proof); }
    catch { throw new ApprovalPendingFailure("receipt_invalid_recover_same_request", metadata); }
    try { await this.deps.recordCommitted(metadata, result.actionId, result.committedAt); }
    catch { return { ...result, localReceiptPersistence: false, recoverRequestId: metadata.requestId }; }
    return { ...result, localReceiptPersistence: true };
  }
}
