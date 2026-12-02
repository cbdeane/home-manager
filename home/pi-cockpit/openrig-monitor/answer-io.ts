import { constants } from "node:fs";
import { open,lstat,realpath } from "node:fs/promises";
import { dirname,isAbsolute } from "node:path";
import { spawn } from "node:child_process";
import { ApprovalFailure } from "./approval.ts";
import { DefinitiveAnswerRejection,isDefinitiveAnswerRejection,type AnswerPins,type AnswerProof } from "./answer.ts";
const fail=(code:string):never=>{throw new ApprovalFailure(code);};
/** Public pins only; no private key or question/answer state is read here. */
export async function loadAnswerPins(path:string):Promise<AnswerPins|null>{
 if(!isAbsolute(path))fail('answer_configuration_invalid');let fd;
 try{const parent=await lstat(dirname(path));if(!parent.isDirectory()||parent.isSymbolicLink()||parent.uid!==process.getuid?.()||(parent.mode&0o777)!==0o700)fail('answer_configuration_invalid');fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);}
 catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;return fail('answer_configuration_unavailable');}
 try{
  const s=await fd.stat();if(!s.isFile()||s.uid!==process.getuid?.()||(s.mode&0o777)!==0o600||s.nlink!==1||s.size>16384||await realpath(path)!==path)fail('answer_configuration_invalid');
  const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await fd.readFile()));
  const keys=['version','enabled','origin','rigId','principal','brokerId','keyId','publicKeyPem','allowedRequesters'];
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join('\0')!==keys.sort().join('\0')||raw.version!==1||raw.enabled!==true)fail('answer_configuration_invalid');
  const {version:_v,enabled:_e,...pins}=raw;return pins;
 }catch(e){if(e instanceof ApprovalFailure)throw e;return fail('answer_configuration_invalid');}finally{await fd.close();}
}
const quote=(s:string)=>`'${s.replaceAll("'",`'\\''`)}'`;
export function answerCommand(verb:'capabilities'|'preview'|'answer'|'receipt',id?:string):string[]{
 if(!['capabilities','preview','answer','receipt'].includes(verb)||(verb==='preview'?!id||!/^qitem-\d{14}-[a-f0-9]{8,32}$/.test(id):verb==='receipt'?!id||!/^[A-Za-z0-9_-]{22,80}$/.test(id):id!==undefined))fail('answer_transport_scope');
 const command=['env','-u','OPENRIG_SESSION_NAME','-u','RIGGED_SESSION_NAME','-u','OPENRIG_SENDER','-u','RIGGED_SENDER','/usr/local/bin/rig','cockpit-answer',verb,...(verb==='answer'?['--stdin']:[]),'--json',...(id?['--',id]:[])];
 return ['-T','-o','BatchMode=yes','-o','ConnectTimeout=8','-o','StrictHostKeyChecking=yes','-o','ForwardAgent=no','-o','ClearAllForwardings=yes','-o','PermitLocalCommand=no','--','rig-control',command.map(quote).join(' ')];
}
export function answerRequest(ssh:string,verb:'capabilities'|'preview'|'answer'|'receipt',id?:string,proof?:AnswerProof,signal?:AbortSignal):Promise<unknown>{
 const args=answerCommand(verb,id),input=proof===undefined?'':JSON.stringify(proof);
 if((verb==='answer')!==(proof!==undefined)||Buffer.byteLength(input)>32768||signal?.aborted)return Promise.reject(new ApprovalFailure('answer_transport_scope'));
 return new Promise((resolve,reject)=>{
  const env:NodeJS.ProcessEnv={LANG:'C',LC_ALL:'C'};for(const k of ['PATH','HOME','USER','LOGNAME','SSH_AUTH_SOCK'])if(process.env[k]!==undefined)env[k]=process.env[k];
  const child=spawn(ssh,args,{stdio:['pipe','pipe','pipe'],shell:false,env});let finished=false,out=Buffer.alloc(0),errBytes=0;
  const finish=(error?:Error,value?:unknown)=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(error){child.kill('SIGTERM');setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');},250).unref();reject(error);}else resolve(value);};
  const abort=()=>finish(new ApprovalFailure('answer_transport_aborted'));const timer=setTimeout(()=>finish(new ApprovalFailure('answer_transport_timeout')),15000);signal?.addEventListener('abort',abort,{once:true});
  child.stdout.on('data',chunk=>{if(finished)return;out=Buffer.concat([out,chunk]);if(out.length>262144)finish(new ApprovalFailure('answer_transport_limit'));});
  child.stderr.on('data',chunk=>{if(finished)return;errBytes+=chunk.length;if(errBytes>262144)finish(new ApprovalFailure('answer_transport_limit'));});
  child.on('error',()=>finish(new ApprovalFailure('answer_transport_failed')));child.stdin.on('error',()=>finish(new ApprovalFailure('answer_transport_failed')));
  child.on('close',code=>{if(finished)return;try{const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out));if(code!==0||(raw&&typeof raw.error==='string'))return finish(raw&&isDefinitiveAnswerRejection(raw.error)?new DefinitiveAnswerRejection(raw.error):new ApprovalFailure('answer_native_refused'));finish(undefined,raw);}catch{finish(new ApprovalFailure('answer_transport_json'));}});
  child.stdin.end(input);
 });
}
