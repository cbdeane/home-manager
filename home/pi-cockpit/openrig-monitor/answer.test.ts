import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {AnswerCoordinator,answerQuestionDigest,answerSigningBytes,DefinitiveAnswerRejection,type AnswerProof,type AnswerDependencies} from './answer.ts';
import {ApprovalPendingFailure,hashApproval} from './approval.ts';
import {chooseAnswer,AnswerChoiceDrafts,authoredQuestions} from './answer-choices.ts';
const qid='qitem-20261027194909-7d1e9d4a3aaf9e2f';
function fixture(){
 const pair=generateKeyPairSync('ed25519');const pins={origin:'fixture://answers',rigId:'fixture',principal:'operator@external',brokerId:'fixture-cockpit',keyId:'fixture-key',publicKeyPem:pair.publicKey.export({type:'spki',format:'pem'}).toString(),allowedRequesters:['planner@fixture']};
 const question:Record<string,any>={qitemId:qid,sourceSession:'planner@fixture',destinationSession:pins.principal,state:'pending',blockedOn:null,body:'Synthetic question',summary:'Synthetic summary',evidenceRef:'fixture/evidence',humanIntent:'decision',humanDetail:null,humanQuestions:null,humanAnswers:null,targetRepo:null,tags:[],chainOfRecord:[],priority:'normal',tier:null,tsUpdated:'2026-01-01T00:00:00.000Z',deliveryOutcome:'never-posted',deliveryFailureDetail:'fixture not delivered'};
 const fp=hashApproval(pair.publicKey.export({type:'spki',format:'der'}));let revision='1'.repeat(32)+'.0',writable=true,interactive=true;const calls:string[]=[],records:any[]=[];let lastProof:AnswerProof|undefined,lastReceipt:any;
 const caps=()=>({...pins,version:1,protocol:'openrig-cockpit-answer-v1',verbs:['answer'],publicKeyFingerprint:fp,atomicResolution:'row-generation-revision-digest-v1',receiptValidation:'native-answer-request-reply-transitions-v1',identityProvenance:'cockpit-confirmed:v1',confirmationAssurance:'enrolled-connector-attestation-not-independent-human-presence'});
 const deps:AnswerDependencies={interactive,canWrite:()=>writable,now:()=>new Date('2026-01-01T00:00:00.000Z'),requestId:()=>'-'.repeat(32),
  confirm:async()=>{calls.push('confirm');return true;},sign:async bytes=>{calls.push('sign');return sign(null,bytes,pair.privateKey).toString('base64url');},
  pendingFor:async()=>null,recordPending:async m=>{calls.push('pending');records.push({...m});},recordRejected:async(m,code)=>{records.push({requestId:m.requestId,rejected:code});},recordCommitted:async(m,action,time)=>{records.push({requestId:m.requestId,actionId:action,committedAt:time});},
  request:async(verb,id,proof)=>{
   calls.push(verb);if(verb==='capabilities')return caps();if(verb==='preview')return {qitemId:qid,requester:question.sourceSession,recipient:pins.principal,revision,questionDigest:answerQuestionDigest(question),question:structuredClone(question)};
   if(verb==='receipt'){if(!lastReceipt)throw Error('fixture receipt absent');return lastReceipt;}
   lastProof=structuredClone(proof!);const p=proof!.payload;
   lastReceipt={actionId:'fixture-action',principal:p.principal,requestId:p.requestId,payloadHash:hashApproval(answerSigningBytes(p)),signerFingerprint:fp,qitemId:qid,requester:p.expectedRequester,replyQitemId:'qitem-20261027195000-12345678',approvedRevision:p.expectedRevision,resultingRevision:'1'.repeat(32)+'.1',questionDigest:p.expectedQuestionDigest,decisionHash:hashApproval(p.decision),committedAt:'2026-01-01T00:00:00.100Z',state:'done',transitionId:1,replyTransitionId:2,replyCreatedEventSeq:3,identityProvenance:'cockpit-confirmed:v1',authorization:structuredClone(proof),reviewedQuestion:structuredClone(question)};return lastReceipt;
  }};
 return {pins,question,calls,records,deps,caps,get proof(){return lastProof;},get receipt(){return lastReceipt;},setWritable(v:boolean){writable=v;},setRevision(v:string){revision=v;},coordinator:()=>new AnswerCoordinator(pins,deps),input:{qitemId:qid,expectedDestination:pins.principal,expectedUpdatedAt:question.tsUpdated}};
}
test('choice menu preserves authored Recommended and ends with Type a response; selection only returns a draft',async()=>{
 const menus:string[][]=[];let editors=0;const raw=[{id:'login',question:'Who handles recovery?',options:[{id:'self',label:'I will handle it.',recommended:true},{id:'hold',label:'Keep it held.'}]}];
 const answer=await chooseAnswer({select:async(_title,opts)=>{menus.push(opts);return opts[0];},editor:async(title,initial)=>{editors++;assert.match(title,/review, not send/);assert.equal(initial,'I will handle it.');return initial;}},raw);
 assert.equal(answer,'I will handle it.');assert.match(menus[0][0],/Recommended by requester/);assert.equal(menus[0].at(-1),'Type a response…');assert.equal(editors,1);
});
test('selecting a short suggestion edits its entire response; editor cancellation and abort remain drafts',async()=>{
 const options=[{label:'Short choice',value:'The complete suggested response, not just its label.',recommended:true},{label:'Other',value:'Other full response'}];
 let initialText='';const answer=await chooseAnswer({select:async(_t,o)=>o[0],editor:async(_title,initial)=>{initialText=initial!;return 'Edited full response 🦀';}},null,options);
 assert.equal(initialText,options[0].value);assert.equal(answer,'Edited full response 🦀');
 assert.equal(await chooseAnswer({select:async(_t,o)=>o[0],editor:async()=>undefined},null,options),undefined);
 const abort=new AbortController();assert.equal(await chooseAnswer({select:async(_t,o)=>o[0],editor:async()=>{abort.abort();return 'Not submitted';}},null,options,abort.signal),undefined);
});
test('typed option preserves whitespace and Unicode exactly; cancellation/abort does not continue',async()=>{
 const exact='  日本語 🦀\nkeep held\n';const options=[{label:'Hold',value:'Hold',recommended:true},{label:'Name owner',value:'Designate an owner'}];
 assert.equal(await chooseAnswer({select:async(_t,o)=>o.at(-1),editor:async()=>exact},null,options),exact);
 assert.equal(await chooseAnswer({select:async()=>undefined,editor:async()=>{throw Error('not allowed');}},null,options),undefined);
 const abort=new AbortController();abort.abort();assert.equal(await chooseAnswer({select:async()=>{throw Error('not allowed');},editor:async()=>{throw Error('not allowed');}},null,options,abort.signal),undefined);
});
test('multiple questions retain every selected or typed answer, without silently choosing for later slots',async()=>{
 let index=0;const questions=[{id:'one',question:'First?',options:[{id:'a',label:'First answer'},{id:'b',label:'No'}]},{id:'two',question:'Second?',options:[{id:'c',label:'Second answer'},{id:'d',label:'No'}]}];
 const answer=await chooseAnswer({select:async(_t,options)=>++index===1?options[0]:options.at(-1),editor:async(_title,initial)=>initial??'  typed second\n'},questions);
 assert.match(answer!,/First answer/);assert.ok(answer!.endsWith('  typed second\n'));assert.equal(index,2);
});
test('cockpit suggestions are ephemeral, exact-source bound and never masquerade as authored options',async()=>{
 const f=fixture();let now=0;const bank=new AnswerChoiceDrafts(()=>now),suggestions=[{label:'Renew myself',value:'I will renew the login; validation stays held.',recommended:true},{label:'Leave held',value:'Leave validation held.'}];
 bank.prepare(f.question,suggestions);suggestions[0].value='MUTATED';assert.notEqual(bank.get(f.question)![0].value,'MUTATED');
 const menus:string[][]=[];await chooseAnswer({select:async(_t,o)=>{menus.push(o);return undefined;},editor:async()=>undefined},null,bank.get(f.question));assert.match(menus[0][0],/Recommended by cockpit/);
 f.question.deliveryOutcome='posted';assert.equal(bank.get(f.question),undefined);assert.equal(bank.has(qid),false);
 bank.prepare(f.question,suggestions);now=600000;assert.equal(bank.get(f.question),undefined);assert.throws(()=>bank.prepare({...f.question,humanQuestions:[{id:'q',question:'Q?',options:[{id:'a',label:'A'},{id:'b',label:'B'}]}]},suggestions),/already_has_options/);
});
test('revision-bound prepared suggestions are discarded even when source text round-trips unchanged',()=>{
 const f=fixture(),bank=new AnswerChoiceDrafts();bank.prepare(f.question,[{label:'A',value:'A',recommended:true},{label:'B',value:'B'}],'1'.repeat(32)+'.0');assert.equal(bank.get(f.question,'1'.repeat(32)+'.2'),undefined);
});
test('quote-rich wire proof overflow is rejected before signer and journal',async()=>{
 const f=fixture();await assert.rejects(()=>f.coordinator().answer(f.input,async()=>'"'.repeat(16384)),/answer_input_limit/);assert.ok(!f.calls.includes('sign'));assert.equal(f.records.length,0);
});
test('malformed/duplicate questions and recommendations fail closed',()=>{
 assert.throws(()=>authoredQuestions([{id:'q',question:'Q?',options:[{id:'x',label:'X',recommended:true},{id:'x',label:'Y',recommended:true}]}]),/answer_options_invalid/);
 const f=fixture(),bank=new AnswerChoiceDrafts();assert.throws(()=>bank.prepare(f.question,[{label:'A',value:'A'},{label:'B',value:'B'}]),/recommendation_required/);
});
test('read-only availability checks do not compose, confirm, sign or journal',async()=>{
 const f=fixture();f.deps.interactive=false;f.setWritable(false);assert.equal((await f.coordinator().inspect(qid)).qitemId,qid);assert.deepEqual(f.calls,['capabilities','preview']);assert.equal(f.records.length,0);
});
test('exact confirmation precedes revalidation, signature, metadata-only journal and one answer',async()=>{
 const f=fixture(),decision='  I will renew it myself.\n日本語 🦀\n';let review='';f.deps.confirm=async(o,d)=>{review=o+'\n'+d;f.calls.push('confirm');return true;};
 const result=await f.coordinator().answer(f.input,async()=>{f.calls.push('compose');return decision;});
 assert.equal(result.receiptVerified,true);assert.equal(f.proof!.payload.decision,decision);assert.match(review,/not independent human-presence/);assert.match(review,/Synthetic question/);assert.ok(review.includes('│ 日本語 🦀'));assert.ok(review.includes('Whitespace guide'));assert.ok(!review.includes(JSON.stringify(decision)));assert.deepEqual(f.calls,['capabilities','preview','compose','confirm','capabilities','preview','sign','pending','answer']);
 const persisted=JSON.stringify(f.records);assert.ok(!persisted.includes('Synthetic question'));assert.ok(!persisted.includes(decision));assert.ok(!persisted.includes('signature'));
});
test('cancel, plan/no-UI and abort cannot sign, journal or dispatch',async()=>{
 for(const kind of ['cancel','plan','no-ui','abort']){
  const f=fixture();if(kind==='cancel')f.deps.confirm=async()=>false;if(kind==='plan')f.setWritable(false);if(kind==='no-ui')f.deps.interactive=false;if(kind==='abort'){const a=new AbortController();a.abort();f.deps.signal=a.signal;}
  await assert.rejects(()=>f.coordinator().answer(f.input,async()=>'Hold'),/answer_cancelled|interactive_write_not_allowed/);assert.ok(!f.calls.includes('sign'));assert.ok(!f.calls.includes('answer'));assert.equal(f.records.length,0);
 }
});
test('plan toggled during selection or confirmation prevents signing',async()=>{
 for(const stage of ['compose','confirm']){const f=fixture();f.deps.confirm=async()=>{if(stage==='confirm')f.setWritable(false);return true;};await assert.rejects(()=>f.coordinator().answer(f.input,async()=>{if(stage==='compose')f.setWritable(false);return 'Hold';}),/interactive_write_not_allowed/);assert.ok(!f.calls.includes('sign'));assert.equal(f.records.length,0);}
});
test('source revision, answer options and delivery drift after confirmation fail before signing',async()=>{
 for(const kind of ['revision','options','delivery']){const f=fixture();f.deps.confirm=async()=>{if(kind==='revision')f.setRevision('1'.repeat(32)+'.2');if(kind==='options')f.question.humanQuestions=[{id:'changed'}];if(kind==='delivery')f.question.deliveryOutcome='posted';return true;};await assert.rejects(()=>f.coordinator().answer(f.input,async()=>'Hold'),/answer_stale/);assert.ok(!f.calls.includes('sign'));assert.equal(f.records.length,0);}
});
test('capability/protocol/foreign-scope drift fails before draft composition',async()=>{
 const f=fixture(),old=f.deps.request;f.deps.request=async(v,id,p)=>v==='capabilities'?{...f.caps(),protocol:'openrig-cockpit-confirmation-v1'}:old(v,id,p);
 await assert.rejects(()=>f.coordinator().answer(f.input,async()=>{throw Error('must not compose');}),/answer_capabilities_mismatch/);assert.equal(f.records.length,0);
});
test('lost response recovers the same receipt without retrying the signed answer',async()=>{
 const f=fixture(),old=f.deps.request;f.deps.request=async(v,id,p)=>{const r=await old(v,id,p);if(v==='answer')throw Error('fixture lost response');return r;};const result=await f.coordinator().answer(f.input,async()=>'Hold');assert.equal(result.receiptVerified,true);assert.equal(f.calls.filter(v=>v==='answer').length,1);assert.equal(f.calls.at(-1),'receipt');
});
test('unknown or invalid receipts remain pending; no automatic new proof',async()=>{
 const f=fixture(),old=f.deps.request;f.deps.request=async(v,id,p)=>{if(v==='answer'||v==='receipt')throw Error('fixture unavailable');return old(v,id,p);};
 await assert.rejects(()=>f.coordinator().answer(f.input,async()=>'Hold'),e=>e instanceof ApprovalPendingFailure&&e.pending.requestId==='-'.repeat(32));assert.equal(f.records.length,1);assert.ok(!('rejected' in f.records[0]));
});
test('verified native precommit refusal can clear only its matching pending record',async()=>{
 const f=fixture(),old=f.deps.request;f.deps.request=async(v,id,p)=>{if(v==='answer')throw new DefinitiveAnswerRejection('answer_stale');return old(v,id,p);};await assert.rejects(()=>f.coordinator().answer(f.input,async()=>'Hold'),/answer_stale/);assert.equal(f.records[1].rejected,'answer_stale');assert.ok(!f.calls.includes('receipt'));
});
test('local receipt save failure preserves verified historical commit and recovery ID',async()=>{
 const f=fixture();f.deps.recordCommitted=async()=>{throw Error('fixture disk failure');};const r=await f.coordinator().answer(f.input,async()=>'Hold');assert.equal(r.receiptVerified,true);assert.equal(r.localReceiptPersistence,false);assert.equal(r.recoverRequestId,'-'.repeat(32));
});
