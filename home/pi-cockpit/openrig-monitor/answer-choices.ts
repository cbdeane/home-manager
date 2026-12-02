import { ApprovalFailure } from "./approval.ts";
import { displayText } from "./core.ts";
import { answerQuestionDigest } from "./answer.ts";
export interface SuggestedAnswer { label:string; value:string; recommended?:boolean }
export interface AuthoredQuestion {id:string;question:string;options:{id:string;label:string;recommended?:boolean}[]}
const fail=():never=>{throw new ApprovalFailure("answer_options_invalid");};
const text=(v:unknown,max:number):v is string=>typeof v==='string' && !!v.trim() && v.length<=max && Buffer.from(v).toString('utf8')===v;
const identifier=(v:unknown):v is string=>typeof v==='string' && /^[A-Za-z0-9_-]{1,40}$/.test(v);
export function authoredQuestions(raw:unknown):AuthoredQuestion[]{
 if(raw==null || (Array.isArray(raw)&&!raw.length))return [];
 if(!Array.isArray(raw)||raw.length>4)fail();const seen=new Set<string>();
 return raw.map(q=>{
  if(!q || typeof q!=='object' || !identifier(q.id) || seen.has(q.id) || !text(q.question,500) || !Array.isArray(q.options) || q.options.length<2 || q.options.length>4)fail();seen.add(q.id);
  const ids=new Set<string>();let recommended=0;
  const options=q.options.map((o:any)=>{
   if(!o || typeof o!=='object' || !identifier(o.id) || ids.has(o.id) || !text(o.label,75) || (o.recommended!=null && typeof o.recommended!=='boolean'))fail();ids.add(o.id);if(o.recommended)recommended++;
   return {id:o.id as string,label:o.label as string,...(o.recommended?{recommended:true}: {})};
  });if(recommended>1)fail();return {id:q.id as string,question:q.question as string,options};
 });
}
export function suggestedAnswers(raw:unknown):SuggestedAnswer[]{
 if(!Array.isArray(raw) || raw.length<2 || raw.length>4)fail();let recommended=0;
 const values=new Set<string>();return raw.map(o=>{
  if(!o || typeof o!=='object' || Array.isArray(o) || Object.keys(o).some(k=>!['label','value','recommended'].includes(k)) || !text(o.label,150) || !text(o.value,4096)
   || values.has(o.value) || (o.recommended!==undefined && typeof o.recommended!=='boolean'))fail();
  values.add(o.value);if(o.recommended && ++recommended>1)fail();
  return {label:o.label,value:o.value,...(o.recommended?{recommended:true}: {})};
 });
}
/** Volatile bounded drafts only. No source question, suggestion or answer is persisted. */
export class AnswerChoiceDrafts {
 private readonly entries=new Map<string,{digest:string;revision?:string;until:number;options:SuggestedAnswer[]}>();
 private readonly now:()=>number;
 constructor(now:()=>number=Date.now){this.now=now;}
 prepare(question:Record<string,any>,raw:unknown,revision?:string){
  if(authoredQuestions(question.humanQuestions).length)throw new ApprovalFailure('answer_source_already_has_options');
  const options=suggestedAnswers(raw);if(options.filter(o=>o.recommended).length!==1)throw new ApprovalFailure('answer_recommendation_required');
  this.entries.delete(question.qitemId);while(this.entries.size>=16)this.entries.delete(this.entries.keys().next().value!);
  this.entries.set(question.qitemId,{digest:answerQuestionDigest(question),revision,until:this.now()+600000,options});
 }
 has(id:string){const entry=this.entries.get(id);if(!entry)return false;if(this.now()>=entry.until){this.entries.delete(id);return false;}return true;}
 get(question:Record<string,any>,revision?:string):SuggestedAnswer[]|undefined{
  const entry=this.entries.get(question.qitemId);if(!entry)return undefined;
  if(this.now()>=entry.until||entry.digest!==answerQuestionDigest(question)||(entry.revision!==undefined&&entry.revision!==revision)){this.entries.delete(question.qitemId);return undefined;}
  return structuredClone(entry.options);
 }
 clear(id?:string){if(id)this.entries.delete(id);else this.entries.clear();}
}
interface ChoiceUI {select(title:string,options:string[]):Promise<string|undefined>;editor(title:string,initial?:string):Promise<string|undefined>}
const label=(s:string)=>displayText(s).replaceAll('\n','\\n').replaceAll('\t','\\t');
/** Choice selection only creates a draft. The independent exact Confirm remains mandatory. */
export async function chooseAnswer(ui:ChoiceUI,raw:unknown,prepared?:readonly SuggestedAnswer[],signal?:AbortSignal):Promise<string|undefined>{
 const questions=authoredQuestions(raw);const groups=questions.length?questions.map(q=>({question:q.question,source:'requester',options:q.options.map(o=>({label:o.label,value:o.label,recommended:o.recommended}))}))
  :prepared?.length?[{question:'Suggested response',source:'cockpit',options:suggestedAnswers(prepared)}]:[];
 if(!groups.length)return signal?.aborted?undefined:ui.editor('Type a response · draft only');
 const responses:{question:string;answer:string}[]=[];
 for(const group of groups){
  if(signal?.aborted)return undefined;
  const options=group.options.map((o,i)=>`${i+1}. ${label(o.label)}${o.recommended?` (Recommended by ${group.source})`:''}`);
  const typed='Type a response…';const selected=await ui.select(`${label(group.question)} · draft only`,[...options,typed]);
  if(selected===undefined || signal?.aborted)return undefined;
  const i=options.indexOf(selected);
  if(selected!==typed&&i<0)return undefined;
  // Always open the complete suggestion as editable text. Enter advances to the
  // independent review, never signs or sends; no copy/paste from a short label.
  const answer=await ui.editor('Your response · Enter to review, not send · Esc cancels',i>=0?group.options[i].value:undefined);
  if(answer===undefined || signal?.aborted)return undefined;
  responses.push({question:group.question,answer});
 }
 if(responses.length===1)return responses[0].answer;
 return responses.map((r,i)=>`Question ${i+1}: ${r.question}\nResponse:\n${r.answer}`).join('\n\n');
}
