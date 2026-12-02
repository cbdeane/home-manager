import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm, stat, chmod, writeFile, symlink, readFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { initializeApprovalKey, signWithApprovalKey, ApprovalJournal, approvalCommand, approvalRequest, loadApprovalPins } from "./approval-io.ts";
import { ApprovalCoordinator, hashApproval, type ApprovalPins, type PendingApproval } from "./approval.ts";
const id = "qitem-20261025193007-18e7db14", requestId = "synthetic_request_1234567890";
const m: PendingApproval = { requestId, qitemId: id, payloadHash: "a".repeat(64), signerFingerprint: "b".repeat(64), createdAt: "2026-01-01T00:00:00.000Z" };
async function fixture(fn: (root: string) => Promise<void>) { const root = await mkdtemp(join(tmpdir(), "cockpit-key-test-")); try { await fn(root); } finally { await rm(root, { recursive: true, force: true }); } }
test("one-time dedicated key uses private permissions; only public material returns; exact key required", () => fixture(async root => {
  const path = join(root, "keys"), pub = await initializeApprovalKey(path), pins = { publicKeyPem: pub.publicKeyPem } as ApprovalPins;
  assert.deepEqual(Object.keys(pub).sort(), ["fingerprint", "publicKeyPem"]);
  assert.equal((await stat(path)).mode & 0o777, 0o700); assert.equal((await stat(join(path, "signing-key.pem"))).mode & 0o777, 0o600);
  const bytes = Buffer.from("synthetic exact signing bytes"), signature = await signWithApprovalKey(path, pins, bytes);
  assert(verify(null, bytes, createPublicKey(pub.publicKeyPem), Buffer.from(signature, "base64url")));
  await assert.rejects(signWithApprovalKey(path, pins, bytes, () => false), /interactive_write_not_allowed/);
  await assert.rejects(initializeApprovalKey(path), /EEXIST/);
  await chmod(join(path, "signing-key.pem"), 0o644); await assert.rejects(signWithApprovalKey(path, pins, bytes), /approval_private_file/);
}));
test("symlink private keys and mismatched enrolled keys fail without exposing source content", () => fixture(async root => {
  const first = join(root, "first"), second = join(root, "second");
  const pub1 = await initializeApprovalKey(first), pub2 = await initializeApprovalKey(second);
  await assert.rejects(signWithApprovalKey(first, { publicKeyPem: pub2.publicKeyPem } as ApprovalPins, Buffer.from("x")), /approval_key_mismatch/);
  await rm(join(first, "signing-key.pem")); await symlink(join(second, "signing-key.pem"), join(first, "signing-key.pem"));
  await assert.rejects(signWithApprovalKey(first, { publicKeyPem: pub1.publicKeyPem } as ApprovalPins, Buffer.from("x")), /approval_key_unavailable/);
}));
test("public local enrollment is absent by default and refuses non-private files", () => fixture(async root => {
  const path = join(root, "enrollment.json"); assert.equal(await loadApprovalPins(path), null);
  await writeFile(path, "{}", { mode: 0o644 }); await assert.rejects(loadApprovalPins(path), /approval_configuration_unavailable/);
}));
test("journal persists only bounded ID/hash/timestamp/receipt metadata, supports recovery and preserves a newer reservation", () => fixture(async root => {
  const path = join(root, "metadata"), journal = new ApprovalJournal(path);
  assert.equal(await journal.pendingFor(id), null); await journal.recordPending(m);
  assert.deepEqual(await journal.pendingFor(id), m); assert.deepEqual(await journal.forRequest(requestId), m);
  await assert.rejects(journal.recordPending({ ...m, requestId: "other_request_1234567890" }), /prior_approval_needs_receipt_recovery/);
  const text = await readFile(join(path, `${id}.json`), "utf8"); assert(!/decision|question|signature|body/.test(text));
  assert.equal((await stat(join(path, `${id}.json`))).mode & 0o777, 0o600);
  await journal.recordCommitted(m, "action-fixture", m.createdAt); assert.equal(await journal.pendingFor(id), null);
  const next = { ...m, requestId: "newer_request_1234567890" }; await journal.recordPending(next);
  await journal.recordCommitted(m, "action-fixture", m.createdAt); assert.deepEqual(await journal.pendingFor(id), next);
}));
test("journal refuses unknown fields, symlinks and unsafe directory permissions", () => fixture(async root => {
  const journal = new ApprovalJournal(join(root, "metadata"));
  await assert.rejects(journal.recordPending({ ...m, decision: "must not persist" } as any), /approval_metadata_invalid/);
  await journal.recordPending(m); await chmod(join(root, "metadata"), 0o755);
  await assert.rejects(journal.pendingFor(id), /approval_metadata_unavailable/);
  await chmod(join(root, "metadata"), 0o700); await rm(join(root, "metadata", `${id}.json`));
  await symlink(join(root, "metadata", `request-${requestId}.json`), join(root, "metadata", `${id}.json`));
  await assert.rejects(journal.pendingFor(id), /approval_metadata_unavailable/);
}));
test("definitive rejection clears a reservation but cannot overwrite a committed receipt", () => fixture(async root => {
  const journal = new ApprovalJournal(join(root, "metadata")); await journal.recordPending(m);
  await assert.rejects(journal.recordRejected(m, "receipt_invalid"), /approval_metadata_invalid/);
  assert.deepEqual(await journal.pendingFor(id), m);
  await journal.recordRejected(m, "approval_stale"); assert.equal(await journal.pendingFor(id), null);
  assert.deepEqual(await journal.forRequest(requestId), m);
  const next = { ...m, requestId: "newer_request_1234567890" }; await journal.recordPending(next); await journal.recordCommitted(next, "action-fixture", m.createdAt);
  await assert.rejects(journal.recordRejected(next, "approval_stale"), /approval_metadata_mismatch/);
}));
test("concurrent journal reservations admit one writer; a stale lock fails closed", () => fixture(async root => {
  const journal = new ApprovalJournal(join(root, "metadata"));
  const results = await Promise.allSettled([journal.recordPending(m), journal.recordPending({ ...m, requestId: "other_request_1234567890" })]);
  assert.equal(results.filter(x => x.status === "fulfilled").length, 1);
  await mkdir(join(root, "metadata/write.lock"), { mode: 0o700 });
  await assert.rejects(journal.recordCommitted((await journal.pendingFor(id))!, "action-fixture", m.createdAt), /approval_state_locked/);
}));
test("transport has fixed host/verb/CLI, no actor or decision argv and rejects injection", () => {
  const args = approvalCommand("resolve"); assert(args.includes("rig-control")); assert.match(args.at(-1)!, /cockpit-approval.*resolve.*--stdin.*--json/);
  assert(!args.at(-1)!.includes("--actor")); assert(!args.at(-1)!.includes("decision"));
  for (const option of ["StrictHostKeyChecking=yes", "ForwardAgent=no", "ClearAllForwardings=yes", "PermitLocalCommand=no"]) assert(args.includes(option));
  assert.throws(() => approvalCommand("preview", "qitem-$(touch bad)"), /approval_transport_scope/);
  assert.throws(() => approvalCommand("receipt", "bad; id"), /approval_transport_scope/);
  assert.throws(() => approvalCommand("resolve", id), /approval_transport_scope/);
});
test("hyphen-prefixed receipt IDs follow an explicit end-of-options delimiter", () => {
  const requestId = "-" + "A".repeat(31);
  const remote = approvalCommand("receipt", requestId).at(-1)!;
  assert.ok(remote.endsWith(`'receipt' '--json' '--' '${requestId}'`));
  assert.ok(approvalCommand("preview", id).at(-1)!.endsWith(`'preview' '--json' '--' '${id}'`));
});

test("signed JSON is stdin-only and round-trips hostile shell characters without execution", () => fixture(async root => {
  const ssh = join(root, "fake-ssh");
  await writeFile(ssh, `#!${process.execPath}\nlet s=''; process.stdin.on('data',c=>s+=c); process.stdin.on('end',()=>console.log(JSON.stringify({argv:process.argv.slice(2),input:s,hasPrivateEnv:Object.hasOwn(process.env,'SYNTHETIC_COCKPIT_PRIVATE_ENV')})));\n`, { mode: 0o700 });
  const proof = { payload: { decision: "'\"; $(touch SHOULD_NOT_EXIST) `id`\\\n" }, signature: "synthetic" } as any;
  const previous = process.env.SYNTHETIC_COCKPIT_PRIVATE_ENV;
  process.env.SYNTHETIC_COCKPIT_PRIVATE_ENV = "synthetic-context-must-not-reach-ssh";
  try {
    const result = await approvalRequest(ssh, "resolve", undefined, proof) as any;
    assert.deepEqual(JSON.parse(result.input), proof); assert(!result.argv.join(" ").includes(proof.payload.decision));
    assert.deepEqual(result.argv, approvalCommand("resolve")); assert.equal(result.hasPrivateEnv, false);
  } finally { if (previous === undefined) delete process.env.SYNTHETIC_COCKPIT_PRIVATE_ENV; else process.env.SYNTHETIC_COCKPIT_PRIVATE_ENV = previous; }
}));
test("transport bounds malformed and oversized responses; cancellation does not authorize a write", () => fixture(async root => {
  const ssh = join(root, "fake-ssh");
  await writeFile(ssh, `#!${process.execPath}\nconsole.log('not JSON');\n`, { mode: 0o700 });
  await assert.rejects(approvalRequest(ssh, "capabilities"), /approval_transport_json/);
  await writeFile(ssh, `#!${process.execPath}\nconsole.log('x'.repeat(262145));\n`, { mode: 0o700 });
  await assert.rejects(approvalRequest(ssh, "capabilities"), /approval_transport_limit/);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(approvalRequest(ssh, "capabilities", undefined, undefined, controller.signal), /approval_transport_scope/);
}));

function revisionHarness(revision: string, stale = false) {
  const { publicKey } = generateKeyPairSync("ed25519");
  const pins = { origin: "fixture://revision", rigId: "fixture", principal: "operator@external", brokerId: "fixture", keyId: "fixture", publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(), allowedOwners: ["agent-driver@fixture"] };
  const question = { qitemId: id, sourceSession: "planning-planner@fixture", destinationSession: pins.allowedOwners[0], state: "blocked", blockedOn: "gate:human", body: "Synthetic migrated question", summary: "Synthetic", evidenceRef: null, humanIntent: null, humanDetail: null, humanQuestions: null, humanAnswers: null, targetRepo: null, tags: [], chainOfRecord: null, priority: "normal", tier: "human-gate", tsUpdated: m.createdAt };
  const digest = hashApproval(JSON.stringify([question.sourceSession, question.destinationSession, question.state, question.blockedOn, question.body, question.summary, question.evidenceRef, null, null, null, null, question.targetRepo, question.tags, question.chainOfRecord, question.priority, question.tier]));
  const counts = { confirms: 0, signs: 0, previews: 0, writes: 0 };
  const reviews: string[] = [];
  const sections: { overview: string; details: string }[] = [];
  const coordinator = new ApprovalCoordinator(pins, {
    interactive: true, canWrite: () => true, pendingFor: async () => null,
    confirm: async (review, split) => { counts.confirms++; reviews.push(review); if (split) sections.push(split); return stale; },
    sign: async () => { counts.signs++; throw Error("must not sign"); },
    recordPending: async () => { counts.writes++; throw Error("must not reserve"); },
    recordRejected: async () => { throw Error("must not reject reservation"); }, recordCommitted: async () => { throw Error("must not record commit"); },
    request: async verb => {
      if (verb === "capabilities") return { version: 1, ...pins, protocol: "openrig-cockpit-confirmation-v1", identityProvenance: "cockpit-confirmed:v1", confirmationAssurance: "enrolled-connector-attestation-not-independent-human-presence", atomicResolution: "row-generation-revision-digest-v1", receiptValidation: "native-action-transition-v1", publicKeyFingerprint: hashApproval(publicKey.export({ type: "spki", format: "der" })), verbs: ["resolve"] };
      assert.equal(verb, "preview"); counts.previews++;
      return { qitemId: id, owner: question.destinationSession, revision: "a".repeat(32) + "." + (stale && counts.previews > 1 ? "1" : revision), questionDigest: digest, blocker: "gate:human", question };
    },
  });
  return { coordinator, counts, reviews, sections, input: { qitemId: id, expectedDestination: question.destinationSession, expectedUpdatedAt: question.tsUpdated, decision: "Synthetic narrow confirmation" } };
}
test("valid backfilled revision zero reaches exact Confirm, but cancellation never signs or reserves", async () => {
  const h = revisionHarness("0");
  await assert.rejects(h.coordinator.resolve(h.input), /approval_cancelled/);
  assert.equal(h.counts.confirms, 1); assert.equal(h.counts.signs, 0); assert.equal(h.counts.writes, 0);
});
test("readable exact review keeps prose first, all original fields and canonical decision bytes", async () => {
  const h = revisionHarness("0"); h.input.decision = "  A scoped answer\nwith literal whitespace\t  ";
  await assert.rejects(h.coordinator.resolve(h.input), /approval_cancelled/);
  const review = h.reviews[0];
  assert.ok(review.indexOf("Synthetic migrated question") < review.indexOf("YOUR EXACT DECISION"));
  assert.ok(review.indexOf("YOUR EXACT DECISION") < review.indexOf("ADDITIONAL NATIVE SOURCE FIELDS"));
  assert.ok(review.includes('│   A scoped answer\n│ with literal whitespace\t  '));assert.match(review,/Whitespace guide/);assert.ok(!review.includes(JSON.stringify(h.input.decision)));
  for (const field of ["qitemId", "sourceSession", "destinationSession", "state", "blockedOn", "body", "summary", "evidenceRef", "humanIntent", "humanDetail", "humanQuestions", "humanAnswers", "targetRepo", "tags", "chainOfRecord", "priority", "tier", "tsUpdated"]) assert.ok(review.includes(`(${field})`)||review.includes(JSON.stringify(field)),field);
  assert.match(review, /Revision: a{32}\.0/); assert.match(review, /Key fingerprint: [a-f0-9]{64}/);
  assert.match(review, /not independent proof/); assert.equal(h.counts.signs, 0); assert.equal(h.counts.writes, 0);
});

test("compact confirmation separates binding details without losing any exact source/decision fields", async () => {
  const h = revisionHarness("0"); h.input.decision = "  Scoped answer\nwith whitespace\t ";
  await assert.rejects(h.coordinator.resolve(h.input), /approval_cancelled/);
  const { overview, details } = h.sections[0];
  assert.match(overview, /Synthetic migrated question/); assert.match(overview, /EXACT DECISION/);
  assert.doesNotMatch(overview, /Fingerprint:|humanDetail|humanIntent/);
  assert.ok(details.includes('│   Scoped answer\n│ with whitespace\t '));assert.match(details,/Whitespace guide/);assert.ok(!details.includes(JSON.stringify(h.input.decision))); assert.match(details, /Revision: a{32}\.0/);
  assert.match(details, /"humanDetail"=null/); assert.match(details, /"humanIntent"=null/);
  for (const field of ["qitemId", "sourceSession", "destinationSession", "state", "blockedOn", "body", "summary", "evidenceRef", "humanIntent", "humanDetail", "humanQuestions", "humanAnswers", "targetRepo", "tags", "chainOfRecord", "priority", "tier", "tsUpdated"]) assert.ok((overview+details).includes(`(${field})`)||(overview+details).includes(JSON.stringify(field)),field);
  assert.equal(h.counts.signs, 0); assert.equal(h.counts.writes, 0);
});

test("revision-zero compatibility preserves canonical syntax and post-confirm unchanged-row guards", async () => {
  for (const revision of ["00", "01", "-1", "+0", "0.0", "", "1".repeat(17)]) {
    const h = revisionHarness(revision); await assert.rejects(h.coordinator.resolve(h.input), /native_preview_invalid/);
    assert.equal(h.counts.confirms, 0); assert.equal(h.counts.signs, 0); assert.equal(h.counts.writes, 0);
  }
  const h = revisionHarness("0", true); await assert.rejects(h.coordinator.resolve(h.input), /approval_stale/);
  assert.equal(h.counts.confirms, 1); assert.equal(h.counts.previews, 2); assert.equal(h.counts.signs, 0); assert.equal(h.counts.writes, 0);
});
