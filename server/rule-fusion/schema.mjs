// JSON Schema for deterministic Master; separate from retained AI-output schema.
export const MASTER_JUDGMENT_SCHEMA={
  $schema:'https://json-schema.org/draft/2020-12/schema',type:'object',
  required:['schema_version','id','provider','versions','deterministic_facts','structure','five_elements','useful_elements','evidence','classical_evidence','topics','snapshot','free_snapshot','patterns','pattern_coverage','shared_conclusions','template_bindings','renderer_audit','gaps','metrics'],
  properties:{
    schema_version:{const:'RULE-MASTER-1'},id:{type:'string',pattern:'^ZYJ-[a-f0-9]{64}$'},
    provider:{const:'disabled'},versions:{type:'object'},
    deterministic_facts:{type:'object'},structure:{type:'object'},five_elements:{type:'object'},useful_elements:{type:'object'},
    evidence:{type:'array',items:{type:'object',required:['evidence_id','topic','main_conclusion','source_refs','allowed_claims','gaps']}},
    classical_evidence:{type:'array'},topics:{type:'array',items:{type:'object',required:['topic','facts','matched_zangyige_rules','matched_classical_rules','supporting_factors','conflicting_factors','main_conclusion','secondary_conclusion','strength','confidence','template_key','allowed_claims','disallowed_overclaims'],
      properties:{strength:{type:'integer',minimum:1,maximum:5},event_level:{type:'integer',minimum:1,maximum:3},confidence:{enum:['high','medium','low']}}}},
    snapshot:{type:'object'},free_snapshot:{type:'object'},
    patterns:{type:'array',maxItems:3,items:{type:'object',required:['pattern_id','template_key','title','description','scenario','advice','caution','trigger','owners'],properties:Object.fromEntries(['pattern_id','template_key','title','description','scenario','advice','caution'].map(k=>[k,{type:'string',minLength:1}]))}},
    pattern_coverage:{type:'object'},shared_conclusions:{type:'object'},template_bindings:{type:'array'},renderer_audit:{type:'object'},gaps:{type:'array',items:{type:'string'}},
    metrics:{type:'object',properties:{modelCalls:{const:0},networkCalls:{const:0}}},
  },
};
