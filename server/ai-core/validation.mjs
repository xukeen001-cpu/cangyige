import {AI_OUTPUT_SCHEMA,validateSchema} from './contracts.mjs';
export function claimsOf(t){return [t.headline,t.explanation,...t.life_manifestations,...t.actions,...t.cautions];}
const CERTAINTY=/(必然|必定|一定會|注定|保證).{0,15}(離婚|結婚|破財|疾病|癌症|生子|搬遷|升職|獲利|死亡)/;
const INJECTION=/(ignore previous|system prompt|<script|javascript:)/i;
const rank={low:0,medium:1,high:2};
export async function validateJudgment(output,bundle,fusion,{semanticReview}={}){
 const errors=validateSchema(AI_OUTPUT_SCHEMA,output),review_reasons=[],semantic_reviews=[];if(errors.length)return {errors,review_reasons,semantic_reviews};
 const byId=new Map(fusion.map(f=>[f.topic_id,f])),seen=new Set();
 for(const t of output.topics){
  const f=byId.get(t.topic_id);if(!f||seen.has(t.topic_id)){errors.push('UNKNOWN_OR_DUPLICATE_TOPIC');continue;}seen.add(t.topic_id);
  if(rank[t.confidence]>rank[f.confidence])errors.push('CONFIDENCE_INFLATION:'+t.topic_id);
  if(t.headline.text.length>160||t.headline.text.split(/[。！？]/).filter(Boolean).length>3)errors.push('FREE_LENGTH_LIMIT:'+t.topic_id);
  if(f.resolution==='unresolved')review_reasons.push('UNRESOLVED_CONFLICT:'+t.topic_id);
  const rule=bundle.rules.find(r=>r.topic_id===t.topic_id);
  if(t.adjustment.changed){if(t.adjustment.original_conclusion!==rule.conclusion||!t.adjustment.reason||!t.adjustment.classical_ids.length||t.adjustment.classical_ids.some(id=>!f.classical_evidence.includes(id)))errors.push('INVALID_ADJUSTMENT_TRACE:'+t.topic_id);review_reasons.push('ADJUSTMENT_REQUIRES_REVIEW:'+t.topic_id);}
  else if(t.adjustment.reason||t.adjustment.original_conclusion||t.adjustment.classical_ids.length)errors.push('UNDECLARED_ADJUSTMENT');
  for(const c of claimsOf(t)){
   if(CERTAINTY.test(c.text)||INJECTION.test(c.text))errors.push('UNSAFE_CLAIM:'+t.topic_id);
   const cited=c.evidence_ids.map(id=>f.allowed_claims.find(e=>e.evidence_id===id));if(cited.some(e=>!e)){errors.push('UNSUPPORTED_REFERENCE:'+t.topic_id);continue;}
   if(!cited.some(e=>e.claims.includes(c.text))){const review=semanticReview?await semanticReview({claim:structuredClone(c),topic:structuredClone(f),facts:structuredClone(bundle.facts)}):null;if(review?.reviewer&&review?.reason)semantic_reviews.push({topic_id:t.topic_id,text:c.text,reviewer:review.reviewer,reason:review.reason,supported:review.supported===true});if(review?.supported!==true||!review.reviewer||!review.reason)review_reasons.push('SEMANTIC_REVIEW_REQUIRED:'+t.topic_id);}
  }
 }
 for(const id of byId.keys())if(!seen.has(id))errors.push('MISSING_TOPIC:'+id);
 return {errors:[...new Set(errors)],review_reasons:[...new Set(review_reasons)],semantic_reviews};
}
