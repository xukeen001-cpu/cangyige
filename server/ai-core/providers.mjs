import {AI_OUTPUT_SCHEMA} from './contracts.mjs';
// The host injects transport. Never connects to an API unless explicitly enabled.
export function createProvider({kind,model,transport,allowNetwork=false,timeoutMs=30000}){
 if(!['openai','gemini','claude','other'].includes(kind)||!model)throw new Error('PROVIDER_CONFIGURATION_INVALID');
 return {id:kind,model,calls:0,async generate(request){
  if(!allowNetwork)throw new Error('PAID_NETWORK_DISABLED');if(typeof transport!=='function')throw new Error('PROVIDER_TRANSPORT_REQUIRED');
  const controller=new AbortController();let timer;this.calls++;
  try{return await Promise.race([transport({provider:kind,model,system:request.system,input:request.input,schema:request.schema||AI_OUTPUT_SCHEMA,signal:controller.signal}),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('PROVIDER_TIMEOUT'));},timeoutMs);})]);}
  catch(e){throw new Error(e?.message==='PROVIDER_TIMEOUT'?'PROVIDER_TIMEOUT':'PROVIDER_FAILED');}finally{clearTimeout(timer);}
 }};
}
export function createMockProvider(){return {id:'mock',model:'extractive-contract-test-1',calls:0,async generate({input}){
 this.calls++;const claim=(text,id)=>({text,evidence_ids:[id]});
 return {schema_version:'MASTER-1',topics:input.rule_evidence.map((r,i)=>({topic_id:r.topic_id,headline:claim(r.headline,r.evidence_id),explanation:claim(r.conclusion,r.evidence_id),life_manifestations:r.manifestations.slice(0,8).map(x=>claim(x,r.evidence_id)),actions:r.actions.slice(0,6).map(x=>claim(x,r.evidence_id)),cautions:r.cautions.slice(0,6).map(x=>claim(x,r.evidence_id)),confidence:input.fusion[i].confidence,priority:Math.max(1,90-i),adjustment:{changed:false,original_conclusion:'',reason:'',classical_ids:[]}}))};
 }};}
