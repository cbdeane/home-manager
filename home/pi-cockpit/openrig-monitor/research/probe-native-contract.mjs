import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

// Run only the installed contract's source in a VM with stubbed imports.
// No native database, startup module, daemon, credential store or transport loads.
const sourcePath=process.argv[2] ?? '/tmp/openrig-approval-contract.native.js';
const code=readFileSync(sourcePath,'utf8');
const sourceHash=createHash('sha256').update(code).digest('hex');
assert.equal(sourceHash,'64a0beeeafe37fdc15253625909d90df6bc0fb10a03dcc2e802b638f3b8ef5c6','Source differs from inspected OpenRig 0.6.14; inspect changes before executing this fixture probe');
const context=vm.createContext({});
const module=new vm.SourceTextModule(code,{context,identifier:'native-contract-fixture'});
await module.link(async (specifier)=>{
 if(specifier.endsWith('mission-control-action-log.js')) {
  const dependency=new vm.SyntheticModule(['MissionControlActionLogError'],function(){this.setExport('MissionControlActionLogError',class extends Error {});},{context});
  return dependency;
 }
 if(specifier.endsWith('human-route-enforcer.js')) {
  return new vm.SyntheticModule(['isHumanSeatSession'],function(){this.setExport('isHumanSeatSession',(s)=>typeof s==='string' && /^human(?:-[A-Za-z0-9._-]+)?@(kernel|host)$/.test(s));},{context});
 }
 throw new Error(`Unexpected import: ${specifier}`);
});
await module.evaluate();
const Contract=module.namespace.MissionControlWriteContract;
const baseline={qitemId:'synthetic-question',state:'blocked',blockedOn:'human-review@kernel',destinationSession:'owner-original@fixture',tsUpdated:'2026-01-01T00:00:00.000Z',body:'Original question',summary:'Original summary'};
const expected={expectedDestination:baseline.destinationSession,expectedUpdatedAt:baseline.tsUpdated,expectedFingerprint:'synthetic-original-fingerprint'};
function fixture(changeBeforeTransaction=()=>{}) {
 let item=structuredClone(baseline);let audits=[];let transitions=[];
 const contract=new Contract({
  db:{},
  now:()=>new Date('2026-01-01T00:01:00Z'),
  eventBus:{withNotifyEnvelope:fn=>{changeBeforeTransaction(item);return fn(()=>{});},persistWithinTransaction:event=>event},
  queueRepo:{getById:()=>structuredClone(item), updateWithinTransaction:input=>{transitions.push(input);item={...item,state:input.state};return {persistedEvent:{type:'fixture-update'}}; }},
  actionLog:{record:input=>{audits.push(input);return {actionId:'synthetic-action'};}}
 });
 return {contract,get item(){return item;},audits,transitions};
}
const input={verb:'resolve',qitemId:baseline.qitemId,actorSession:'fixture-actor',decision:'Synthetic decision',notify:false,...expected};
const stale=fixture();
// Simulate a question edited before the request arrives. Row is still human-blocked.
stale.item.body='Changed question'; // getter returns current object intentionally
stale.item.tsUpdated='2026-01-01T00:00:01.000Z';
const a=await stale.contract.act(input);
assert.equal(a.actionId,'synthetic-action');assert.equal(stale.transitions.length,1);
console.log('CONFIRMED: expected owner/timestamp/fingerprint input is ignored; an edited human-blocked row is resolved by the unmodified native contract.');
const interleaving=fixture(item=>{item.destinationSession='owner-changed@fixture';item.body='New question';item.tsUpdated='2026-01-01T00:00:02.000Z';});
const b=await interleaving.contract.act(input);
assert.equal(b.actionId,'synthetic-action');assert.equal(interleaving.item.state,'in-progress');
assert.equal(interleaving.audits[0].beforeState.destinationSession,'owner-original@fixture');
assert.equal(interleaving.audits[0].afterState.destinationSession,'owner-changed@fixture');
console.log('CONFIRMED: synthetic intervening writer at the pre-read/transaction seam is not rejected; the before/after audit snapshots can name different owners. This is a mocked seam test, not a real SQLite concurrency stress test.');
const blank=fixture();
await assert.rejects(blank.contract.act({...input,decision:'  '}),error=>error.code==='decision_required');
assert.equal(blank.transitions.length,0);
console.log('PASS: empty-decision guard rejects without any fixture transition.');
console.log('Native source SHA-256:',sourceHash);
