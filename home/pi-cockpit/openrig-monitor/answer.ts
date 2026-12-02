/** Separately pinned external-answer coordinator. Drafting is never approval. */
import { createPublicKey,randomBytes,verify } from "node:crypto";
import { ApprovalFailure,ApprovalPendingFailure,hashApproval,reviewValue,exactTextDetails,type PendingApproval } from "./approval.ts";
export const ANSWER_KEYS=["protocol","verb","origin","rigId","principal","brokerId","keyId","requestId","qitemId","expectedRequester","expectedRevision","expectedQuestionDigest","issuedAt","expiresAt","decision"] as const;
export type AnswerPayload=Record<typeof ANSWER_KEYS[number],string>;
export interface AnswerProof{payload:AnswerPayload;signature:string}
export interface AnswerPins{origin:string;rigId:string;principal:string;brokerId:string;keyId:string;publicKeyPem:string;allowedRequesters:readonly string[]}
export interface AnswerDependencies{
 interactive:boolean;canWrite():boolean;signal?:AbortSignal;
 confirm(overview:string,details:string):Promise<boolean>;
 request(verb:"capabilities"|"preview"|"answer"|"receipt",id?:string,proof?:AnswerProof):Promise<unknown>;
 sign(bytes:Buffer):Promise<string>;
 pendingFor(id:string):Promise<PendingApproval|null>;recordPending(m:PendingApproval):Promise<void>;
 recordRejected(m:PendingApproval,code:string):Promise<void>;recordCommitted(m:PendingApproval,action:string,time:string):Promise<void>;
 now?():Date;requestId?():string;
}
export const answerSigningBytes=(p:AnswerPayload)=>Buffer.from("OpenRig enrolled cockpit exact answer\n"+JSON.stringify(ANSWER_KEYS.map(k=>p[k])),"utf8");
const nativeDigest=(q:Record<string,unknown>)=>hashApproval(JSON.stringify([q.sourceSession,q.destinationSession,q.state,q.blockedOn,q.body,q.summary,q.evidenceRef,q.humanIntent??null,q.humanDetail??null,q.humanQuestions??null,q.humanAnswers??null,q.targetRepo,q.tags,q.chainOfRecord,q.priority,q.tier]));
export const answerQuestionDigest=(q:Record<string,unknown>)=>hashApproval(JSON.stringify([nativeDigest(q),q.deliveryOutcome??null,q.deliveryFailureDetail??null,q.replyTo??null,q.tsUpdated]));
const fail=(code:string):never=>{throw new ApprovalFailure(code);};
const object=(v:unknown):Record<string,any>=>{if(!v||typeof v!=='object'||Array.isArray(v))fail('answer_native_shape');return v as Record<string,any>;};
const scalar=(v:unknown):v is string=>typeof v==='string' && !!v && v.length<=512 && !/[\x00-\x20\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/.test(v);
const qid=(s:unknown):s is string=>typeof s==='string'&&/^qitem-\d{14}-[a-f0-9]{8,32}$/.test(s);
const revision=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{32}\.(?:0|[1-9]\d{0,15})$/.test(s)&&Number.isSafeInteger(Number(s.split('.')[1]));
const iso=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const REJECTED=new Set(['answer_existing_slots','answer_stale','answer_not_pending_decision','answer_qitem_not_found','answer_qitem_id_invalid','answer_proof_scope','answer_proof_signature','answer_proof_shape','answer_proof_time','answer_proof_expired','answer_decision_invalid','answer_question_not_full','answer_revision_unavailable','answer_schema_unavailable','answer_principal_unverified','cockpit_answer_disabled','answer_proof_json','answer_proof_limit','local_cancelled_before_dispatch']);
export const isDefinitiveAnswerRejection=(code:unknown):code is string=>typeof code==='string'&&REJECTED.has(code);
export class DefinitiveAnswerRejection extends ApprovalFailure{readonly rejectionCode:string;constructor(rejectionCode:string){if(!isDefinitiveAnswerRejection(rejectionCode))fail('answer_rejection_invalid');super(rejectionCode);this.rejectionCode=rejectionCode;}}
export class AnswerCoordinator{
 private readonly pins:AnswerPins;private readonly key:ReturnType<typeof createPublicKey>;private readonly fingerprint:string;
 private readonly deps:AnswerDependencies;
 constructor(pins:AnswerPins,deps:AnswerDependencies){
  this.deps=deps;
  this.pins=structuredClone(pins);
  if(['origin','rigId','principal','brokerId','keyId'].some(k=>!scalar(pins[k as keyof AnswerPins]))||!/^[-a-z0-9._]+@external$/.test(pins.principal)||!Array.isArray(pins.allowedRequesters)||!pins.allowedRequesters.length||pins.allowedRequesters.length>100||new Set(pins.allowedRequesters).size!==pins.allowedRequesters.length||pins.allowedRequesters.some(s=>!scalar(s)||!/^[-A-Za-z0-9._]+@[-A-Za-z0-9._]+$/.test(s)))fail('answer_pins_invalid');
  try{this.key=createPublicKey(pins.publicKeyPem);}catch{return fail('answer_public_key_invalid');}
  if(this.key.asymmetricKeyType!=='ed25519'||!pins.publicKeyPem.startsWith('-----BEGIN PUBLIC KEY-----\n')||Buffer.byteLength(pins.publicKeyPem)>512)fail('answer_public_key_invalid');
  this.fingerprint=hashApproval(this.key.export({type:'spki',format:'der'}));
 }
 private guard(){if(!this.deps.interactive||!this.deps.canWrite()||this.deps.signal?.aborted)fail('interactive_write_not_allowed');}
 private async capabilities(){
  const c=object(await this.deps.request('capabilities'));
  if(c.version!==1||c.protocol!=='openrig-cockpit-answer-v1'||JSON.stringify(c.verbs)!=='["answer"]'||c.atomicResolution!=='row-generation-revision-digest-v1'||c.receiptValidation!=='native-answer-request-reply-transitions-v1'||c.identityProvenance!=='cockpit-confirmed:v1'||c.confirmationAssurance!=='enrolled-connector-attestation-not-independent-human-presence'||c.publicKeyFingerprint!==this.fingerprint||!Array.isArray(c.allowedRequesters)||JSON.stringify([...c.allowedRequesters].sort())!==JSON.stringify([...this.pins.allowedRequesters].sort()))fail('answer_capabilities_mismatch');
  for(const k of ['origin','rigId','principal','brokerId','keyId'] as const)if(c[k]!==this.pins[k])fail('answer_enrollment_mismatch');
 }
 private async preview(id:string){
  const s=object(await this.deps.request('preview',id)),q=object(s.question);
  if(!qid(id)||s.qitemId!==id||q.qitemId!==id||s.recipient!==this.pins.principal||q.destinationSession!==this.pins.principal||s.requester!==q.sourceSession||!this.pins.allowedRequesters.includes(s.requester)||!revision(s.revision)||q.state!=='pending'||q.blockedOn!==null||q.humanIntent==='update'||q.replyTo||(q.humanAnswers&&Object.keys(q.humanAnswers).length)||typeof q.body!=='string'||Buffer.byteLength(JSON.stringify(q))>65536||q.fieldsElided?.length||!iso(q.tsUpdated)||s.questionDigest!==answerQuestionDigest(q))fail('answer_preview_invalid');
  return structuredClone(s);
 }
 /** Read-only availability check, including exact live capability/scope. */
 async inspect(id:string){await this.capabilities();return this.preview(id);}
 private receipt(raw:unknown,m:PendingApproval,exact?:AnswerProof){
  const r=object(raw),auth=object(r.authorization),p=object(auth.payload) as AnswerPayload,q=object(r.reviewedQuestion);
  if(Object.keys(p).sort().join('\0')!==[...ANSWER_KEYS].sort().join('\0')||ANSWER_KEYS.some(k=>typeof p[k]!=='string')||p.protocol!=='openrig-cockpit-answer-v1'||p.verb!=='answer')fail('answer_receipt_invalid');
  for(const k of ['origin','rigId','principal','brokerId','keyId'] as const)if(p[k]!==this.pins[k])fail('answer_receipt_scope');
  const bytes=answerSigningBytes(p);
  if(typeof auth.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(auth.signature)||Buffer.from(auth.signature,'base64url').toString('base64url')!==auth.signature||!verify(null,bytes,this.key,Buffer.from(auth.signature,'base64url'))||hashApproval(bytes)!==m.payloadHash||m.signerFingerprint!==this.fingerprint||r.signerFingerprint!==this.fingerprint
   ||p.requestId!==m.requestId||p.qitemId!==m.qitemId||r.requestId!==m.requestId||r.qitemId!==m.qitemId||r.payloadHash!==m.payloadHash||r.principal!==p.principal||r.requester!==p.expectedRequester||!this.pins.allowedRequesters.includes(r.requester)
   ||r.approvedRevision!==p.expectedRevision||!revision(r.approvedRevision)||!revision(r.resultingRevision)||r.resultingRevision.split('.')[0]!==r.approvedRevision.split('.')[0]||Number(r.resultingRevision.split('.')[1])<=Number(r.approvedRevision.split('.')[1])||r.questionDigest!==p.expectedQuestionDigest||answerQuestionDigest(q)!==p.expectedQuestionDigest
   ||q.qitemId!==p.qitemId||q.sourceSession!==p.expectedRequester||q.destinationSession!==p.principal||q.state!=='pending'||q.blockedOn!==null||q.humanIntent==='update'||q.replyTo||r.decisionHash!==hashApproval(p.decision)||r.state!=='done'||r.identityProvenance!=='cockpit-confirmed:v1'||!Number.isSafeInteger(r.transitionId)||r.transitionId<=0||!Number.isSafeInteger(r.replyTransitionId)||r.replyTransitionId<=0||!Number.isSafeInteger(r.replyCreatedEventSeq)||r.replyCreatedEventSeq<=0||!qid(r.replyQitemId)||r.replyQitemId===r.qitemId||!scalar(r.actionId)||!iso(r.committedAt)
   ||(exact&&(auth.signature!==exact.signature||hashApproval(answerSigningBytes(exact.payload))!==m.payloadHash)))fail('answer_receipt_invalid');
  return {actionId:r.actionId as string,requestId:m.requestId,qitemId:m.qitemId,requester:r.requester as string,replyQitemId:r.replyQitemId as string,committedAt:r.committedAt as string,identityProvenance:'cockpit-confirmed:v1',receiptVerified:true,historicalCommit:true};
 }
 async recover(m:PendingApproval){await this.capabilities();const r=this.receipt(await this.deps.request('receipt',m.requestId),m);try{await this.deps.recordCommitted(m,r.actionId,r.committedAt);}catch{return {...r,localReceiptPersistence:false,recoverRequestId:m.requestId};}return {...r,localReceiptPersistence:true};}
 async answer(input:{qitemId:string;expectedDestination:string;expectedUpdatedAt:string;expectedRequester?:string},compose:(question:Record<string,any>,binding:{revision:string;questionDigest:string})=>Promise<string|undefined>){
  input=Object.freeze(structuredClone(input));this.guard();
  if(!qid(input.qitemId)||input.expectedDestination!==this.pins.principal||!iso(input.expectedUpdatedAt))fail('answer_input_invalid');
  if(await this.deps.pendingFor(input.qitemId))fail('prior_answer_needs_receipt_recovery');
  await this.capabilities();const s=await this.preview(input.qitemId);if(s.question.tsUpdated!==input.expectedUpdatedAt||(input.expectedRequester!==undefined&&s.requester!==input.expectedRequester))fail('answer_stale');this.guard();
  const decision=await compose(structuredClone(s.question),{revision:s.revision,questionDigest:s.questionDigest});this.guard();if(decision===undefined)fail('answer_cancelled');
  if(typeof decision!=='string'||!decision.trim()||Buffer.byteLength(decision)>16384||Buffer.from(decision).toString('utf8')!==decision||/[\x00-\x08\x0b-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/.test(decision))fail('answer_input_invalid');
  const proseKeys=new Set(['summary','body','humanQuestions','humanDetail','humanIntent','humanAnswers','deliveryOutcome','deliveryFailureDetail']);
  const prose=Object.fromEntries(Object.entries(s.question).filter(([k])=>proseKeys.has(k)));
  const populated=Object.fromEntries(Object.entries(prose).filter(([,v])=>v!==null&&v!==undefined&&v!==''));
  const metadata=Object.fromEntries(Object.entries(s.question).filter(([k])=>!proseKeys.has(k)));
  const overview=`${input.qitemId}\nAsked human: ${this.pins.principal}\nRequesting seat: ${s.requester}\n\nQUESTION · untrusted source\n${reviewValue(populated)}\n\nEXACT RESPONSE\n${reviewValue(decision)}\n\nCommit closes this request and creates one correlated native reply to ${s.requester}. It does not perform a login, waive validation or authorize unrelated work. Receipt ≠ agent pickup.`;
  const details=`Origin: ${this.pins.origin}\nRig: ${this.pins.rigId}\nRequester: ${s.requester}\nRecipient: ${this.pins.principal}\nRevision: ${s.revision}\nQuestion + delivery digest: ${s.questionDigest}\nSigner: ${this.pins.brokerId} / ${this.pins.keyId}\nFingerprint: ${this.fingerprint}\n\nSOURCE METADATA · untrusted evidence\n${reviewValue(metadata)}\nEmpty prose fields: ${Object.keys(prose).filter(k=>!Object.hasOwn(populated,k)).map(k=>`${JSON.stringify(k)}=${JSON.stringify(prose[k])}`).join(', ')||'none'}\n\n${exactTextDetails(decision)}\n\ncockpit-confirmed:v1: connector-attested confirmation, not independent human-presence proof.`;
  if(!await this.deps.confirm(overview,details))fail('answer_cancelled');this.guard();await this.capabilities();const fresh=await this.preview(input.qitemId);
  if(fresh.revision!==s.revision||fresh.questionDigest!==s.questionDigest||fresh.requester!==s.requester||fresh.question.tsUpdated!==s.question.tsUpdated)fail('answer_stale');this.guard();
  const now=this.deps.now?.()??new Date(),requestId=this.deps.requestId?.()??randomBytes(24).toString('base64url');if(!/^[A-Za-z0-9_-]{22,80}$/.test(requestId))fail('answer_request_id_invalid');
  const payload:AnswerPayload={protocol:'openrig-cockpit-answer-v1',verb:'answer',origin:this.pins.origin,rigId:this.pins.rigId,principal:this.pins.principal,brokerId:this.pins.brokerId,keyId:this.pins.keyId,requestId,qitemId:input.qitemId,expectedRequester:s.requester,expectedRevision:s.revision,expectedQuestionDigest:s.questionDigest,issuedAt:now.toISOString(),expiresAt:new Date(now.getTime()+60000).toISOString(),decision};
  if(Buffer.byteLength(JSON.stringify({payload,signature:'A'.repeat(86)}))>32768)fail('answer_input_limit');
  const bytes=answerSigningBytes(payload),proof={payload,signature:await this.deps.sign(bytes)};if(!verify(null,bytes,this.key,Buffer.from(proof.signature,'base64url')))fail('answer_signer_mismatch');
  const m:PendingApproval={requestId,qitemId:input.qitemId,payloadHash:hashApproval(bytes),signerFingerprint:this.fingerprint,createdAt:now.toISOString()};this.guard();await this.deps.recordPending(m);
  try{this.guard();}catch(e){await this.deps.recordRejected(m,'local_cancelled_before_dispatch');throw e;}
  let raw:unknown;try{raw=await this.deps.request('answer',undefined,proof);}catch(e){
   if(e instanceof DefinitiveAnswerRejection){await this.deps.recordRejected(m,e.rejectionCode);throw e;}
   try{raw=await this.deps.request('receipt',requestId);}catch{throw new ApprovalPendingFailure('answer_outcome_unknown_recover_same_request',m);}
  }
  let r:ReturnType<AnswerCoordinator['receipt']>;try{r=this.receipt(raw,m,proof);}catch{throw new ApprovalPendingFailure('answer_receipt_invalid_recover_same_request',m);}
  try{await this.deps.recordCommitted(m,r.actionId,r.committedAt);}catch{return {...r,localReceiptPersistence:false,recoverRequestId:m.requestId};}return {...r,localReceiptPersistence:true};
 }
}
