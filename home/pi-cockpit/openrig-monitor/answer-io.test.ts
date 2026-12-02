import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,chmod,mkdir,rm,symlink,link,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateKeyPairSync} from 'node:crypto';
import {loadAnswerPins,answerCommand,answerRequest} from './answer-io.ts';
import {ApprovalJournal} from './approval-io.ts';
import {isDefinitiveAnswerRejection,DefinitiveAnswerRejection} from './answer.ts';
const id='qitem-20261027194909-7d1e9d4a3aaf9e2f';
const metadata={qitemId:id,requestId:'-'.repeat(32),payloadHash:'1'.repeat(64),signerFingerprint:'2'.repeat(64),createdAt:'2026-01-01T00:00:00.000Z'};
test('separate public answer pins are opt-in and require owned private regular single-link files',async()=>{
 const root=await mkdtemp(join(tmpdir(),'answer-public-pins-')),file=join(root,'answer-enrollment.json');
 const pair=generateKeyPairSync('ed25519'),pins={origin:'fixture://answer',rigId:'fixture',principal:'operator@external',brokerId:'fixture-cockpit',keyId:'fixture-key',publicKeyPem:pair.publicKey.export({type:'spki',format:'pem'}).toString(),allowedRequesters:['planner@fixture']};
 try{
  assert.equal(await loadAnswerPins(file),null);await writeFile(file,JSON.stringify({version:1,enabled:true,...pins}),{mode:0o600});assert.deepEqual(await loadAnswerPins(file),pins);
  await chmod(file,0o644);await assert.rejects(()=>loadAnswerPins(file),/answer_configuration_invalid/);await chmod(file,0o600);
  const alias=join(root,'alias');await symlink(file,alias);await assert.rejects(()=>loadAnswerPins(alias),/answer_configuration_unavailable/);
  await link(file,join(root,'second-link'));await assert.rejects(()=>loadAnswerPins(file),/answer_configuration_invalid/);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('answer SSH scope is fixed, forwards no agent, uses stdin, and puts leading-hyphen IDs after --',()=>{
 const args=answerCommand('receipt','-'.repeat(32));assert.ok(args.includes('ForwardAgent=no'));assert.ok(args.includes('ClearAllForwardings=yes'));assert.ok(args.includes('PermitLocalCommand=no'));assert.ok(args.includes('StrictHostKeyChecking=yes'));assert.equal(args.at(-2),'rig-control');assert.match(args.at(-1)!,/'cockpit-answer' 'receipt' '--json' '--' '-{32}'$/);
 assert.match(answerCommand('answer').at(-1)!,/'answer' '--stdin' '--json'$/);assert.throws(()=>answerCommand('preview','qitem-recovery-12345678'),/answer_transport_scope/);assert.throws(()=>answerCommand('answer',id),/answer_transport_scope/);
});
test('answer proof goes only to stdin; transport sanitizes environment and never exports cockpit/provider data',async()=>{
 const root=await mkdtemp(join(tmpdir(),'answer-transport-')),ssh=join(root,'fake-ssh');
 try{
  await writeFile(ssh,`#!${process.execPath}\nlet input='';for await(const c of process.stdin)input+=c;const p=JSON.parse(input);console.log(JSON.stringify({argv:process.argv.slice(2),bytes:Buffer.byteLength(input),protocol:p.payload.protocol,privateEnvironment:!!process.env.PI_ANSWER_FIXTURE_SECRET}));\n`,{mode:0o700});
  process.env.PI_ANSWER_FIXTURE_SECRET='synthetic-not-a-real-secret';const proof={payload:{protocol:'openrig-cockpit-answer-v1',decision:'Synthetic sensitive answer'},signature:'fixture'} as any;
  const r=await answerRequest(ssh,'answer',undefined,proof) as any;assert.equal(r.protocol,proof.payload.protocol);assert.equal(r.privateEnvironment,false);assert.ok(r.bytes>0);assert.ok(!JSON.stringify(r.argv).includes(proof.payload.decision));assert.ok(!JSON.stringify(r.argv).includes('signature'));
 }finally{delete process.env.PI_ANSWER_FIXTURE_SECRET;await rm(root,{recursive:true,force:true});}
});
test('only explicit precommit codes are definite; ambiguous native/receipt failures cannot clear pending state',async()=>{
 assert.equal(isDefinitiveAnswerRejection('answer_stale'),true);assert.equal(isDefinitiveAnswerRejection('answer_replay_conflict'),false);assert.equal(isDefinitiveAnswerRejection('answer_receipt_invalid'),false);assert.throws(()=>new DefinitiveAnswerRejection('answer_receipt_invalid'),/answer_rejection_invalid/);
 const root=await mkdtemp(join(tmpdir(),'answer-journal-'));
 try{
  const answers=new ApprovalJournal(join(root,'answer-journal'),isDefinitiveAnswerRejection);await answers.recordPending(metadata);await assert.rejects(()=>answers.recordRejected(metadata,'answer_receipt_invalid'),/approval_metadata_invalid/);assert.ok(await answers.pendingFor(id));await answers.recordRejected(metadata,'answer_stale');assert.equal(await answers.pendingFor(id),null);
  const stored=JSON.parse(await readFile(join(root,'answer-journal',`request-${metadata.requestId}.json`),'utf8'));assert.deepEqual(Object.keys(stored).sort(),[...Object.keys(metadata),'status','rejectionCode'].sort());
  const old=new ApprovalJournal(join(root,'old-gate-journal'));await old.recordPending(metadata);await assert.rejects(()=>old.recordRejected(metadata,'answer_stale'),/approval_metadata_invalid/);assert.ok(await old.pendingFor(id));
 }finally{await rm(root,{recursive:true,force:true});}
});
