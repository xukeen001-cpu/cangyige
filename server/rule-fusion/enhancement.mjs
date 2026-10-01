// Future members only. Core FREE/PAID never imports or calls this hook.
// Uses the retained interchangeable provider interface. Enablement is explicit.
export async function enhanceForMember(master,{provider,memberAuthorized=false,enabled=false}={}) {
  if(!enabled)return {status:'disabled',judgment_id:master.id,calls:0};
  if(!memberAuthorized)throw new Error('MEMBERSHIP_AUTHORIZATION_REQUIRED');
  if(!provider||!['openai','gemini','claude','other'].includes(provider.id))throw new Error('PROVIDER_CONFIGURATION_REQUIRED');
  const schema={type:'object',required:['judgment_id','claims'],additionalProperties:false,properties:{
    judgment_id:{type:'string',const:master.id},claims:{type:'array',items:{type:'object',required:['text','evidence_ids'],additionalProperties:false,properties:{text:{type:'string'},evidence_ids:{type:'array',items:{type:'string'},minItems:1}}}},
  }};
  const output=await provider.generate({
    system:'僅使用提供的命局事實與證據。不可更改四柱、喜忌、大運或流年。只輸出指定 JSON；每句須有證據 ID，不預測未支持的重大事件。',
    input:{judgment_id:master.id,facts:master.deterministic_facts,useful:master.useful_elements,rule_evidence:master.evidence},schema,
  });
  if(output?.judgment_id!==master.id||!Array.isArray(output.claims))throw new Error('ENHANCEMENT_SCHEMA_INVALID');
  const map=new Map(master.evidence.map(e=>[e.evidence_id,e]));
  for(const claim of output.claims) {
    if(typeof claim.text!=='string'||!claim.evidence_ids?.length||!claim.evidence_ids.every(id=>map.has(id)))throw new Error('ENHANCEMENT_UNSUPPORTED_EVIDENCE');
    // Conservative first release: novel paraphrases need human review.
    if(!claim.evidence_ids.some(id=>map.get(id).allowed_claims.includes(claim.text)))throw new Error('ENHANCEMENT_SEMANTIC_REVIEW_REQUIRED');
  }
  return {status:'reviewed-extractive',judgment_id:master.id,claims:output.claims,calls:1};
}
