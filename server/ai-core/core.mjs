import {VERSIONS,MASTER_SCHEMA,assertSchema} from './contracts.mjs';
import {adaptExistingRules,ClassicalIndex,fuseEvidence} from './evidence.mjs';
import {judgmentRequest} from './prompts.mjs';
import {validateJudgment} from './validation.mjs';
import {privateKey} from './cache.mjs';
import {renderFree,renderPaid} from './renderers.mjs';
const taipeiDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export class JudgmentCore{
 constructor({provider,cache,cacheSecret,classics=new ClassicalIndex(),versions={},adapter=adaptExistingRules,semanticReview,reviewPolicyVersion='manual-review-1',authorizePaid=async()=>false,ttlMs=86400000}){
  if(!provider?.generate||!cache?.get||!Number.isFinite(ttlMs)||ttlMs<=0)throw new Error('CORE_CONFIGURATION_INVALID');
  Object.assign(this,{provider,cache,cacheSecret,classics,adapter,semanticReview,reviewPolicyVersion,authorizePaid,ttlMs});
  this.versions={...VERSIONS,...versions,classical_db_version:classics.version,ai_provider:provider.id,ai_model:provider.model};this.inflight=new Map();
 }
 async generate({chart,scope,asOfDate=taipeiDate()}){
  if(!scope||typeof scope!=='string')throw new Error('OWNER_SCOPE_REQUIRED');
  if(asOfDate!==taipeiDate())throw new Error('EXISTING_ADAPTER_USES_CURRENT_DATE');
  // Includes time context and complete chart, preventing annual/monthly cache staleness.
  const id=privateKey(this.cacheSecret,{scope,chart,asOfDate,versions:this.versions,corpus:this.classics.records,reviewPolicyVersion:this.reviewPolicyVersion});
  const cached=await this.cache.get(id);if(cached)return structuredClone(assertSchema(MASTER_SCHEMA,cached));
  if(this.inflight.has(id))return structuredClone(await this.inflight.get(id));
  const task=this.build(id,chart,asOfDate,scope);this.inflight.set(id,task);
  try{return structuredClone(await task);}finally{this.inflight.delete(id);}
 }
 async build(id,chart,asOfDate,scope){
  const bundle=this.adapter(structuredClone(chart));
  if(!bundle.elementProfile)throw new Error('ELEMENT_PROFILE_UNAVAILABLE');
  const classics=this.classics.retrieve(bundle.facts,bundle.rules.map(r=>r.topic_id));const fusion=fuseEvidence(bundle,classics);
  const raw=await this.provider.generate(judgmentRequest(bundle,fusion,classics));
  const output=typeof raw==='string'?JSON.parse(raw):structuredClone(raw);
  const validation=await validateJudgment(output,bundle,fusion,{semanticReview:this.semanticReview});
  if(validation.errors.length)throw new Error('AI_OUTPUT_REJECTED: '+validation.errors.slice(0,5).join('; '));
  if(this.provider.id!=='mock'&&!classics.length)validation.review_reasons.push('CLASSICAL_CORPUS_NOT_READY');
  const domainMap={personality:'personality',career:'career',wealth:'wealth',relationship:'relationships',current_dayun:'current-luck',next_dayun:'next-luck',annual_years:'years',patterns:'patterns',actions:'actions'};
  const topic_index=Object.fromEntries(Object.entries(domainMap).map(([key,domain])=>[key,fusion.filter(f=>f.domain===domain).map(f=>f.topic_id)]));
  const master={id,owner_binding:privateKey(this.cacheSecret,{scope}),status:validation.review_reasons.length?'review-required':this.provider.id==='mock'?'mock-preview':'validated',versions:this.versions,generated_at:new Date().toISOString(),as_of_date:asOfDate,chart_facts:bundle.facts,five_elements:bundle.elementProfile,useful_elements:{primary:bundle.elementProfile.primary,secondary:bundle.elementProfile.secondary,avoid:bundle.elementProfile.avoid},structure:{currentLuck:bundle.currentLuck,nextLuck:bundle.nextLuck},topic_index,zangyige_rules:bundle.rules,classical_evidence:classics,fusion,judgments:output,validation,gaps:[...new Set([...bundle.gaps,...(!classics.length?['NO_VERIFIED_CLASSICAL_MATCH']:[])])]};
  assertSchema(MASTER_SCHEMA,master);await this.cache.set(id,master,this.ttlMs);return master;
 }
 async load({judgmentId,scope}){
  if(!scope||!/^[a-f0-9]{64}$/.test(judgmentId||''))throw new Error('JUDGMENT_NOT_FOUND');
  const master=await this.cache.get(judgmentId);
  if(!master||master.owner_binding!==privateKey(this.cacheSecret,{scope}))throw new Error('JUDGMENT_NOT_FOUND');
  return structuredClone(assertSchema(MASTER_SCHEMA,master));
 }
 async resolve(input){return input.judgmentId?this.load(input):this.generate(input);}
 async free(input,options){return renderFree(await this.resolve(input),options);}
 async paid(input,authorization,options){
  if(!await this.authorizePaid({scope:input.scope,chart:input.chart,judgmentId:input.judgmentId,authorization}))throw new Error('PAID_ENTITLEMENT_REQUIRED');
  return renderPaid(await this.resolve(input),options);
 }
}
