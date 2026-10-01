// Development-only contracts. Not imported by the production Worker.
export const VERSIONS=Object.freeze({engine_version:'judgment-core-0.1',rulebase_version:'ZY-existing-V1.0',classical_db_version:'unloaded',prompt_version:'FUSION-1',schema_version:'MASTER-1',renderer_version:'OUTPUT-1'});
export const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
export const string={type:'string',minLength:1,maxLength:4000};
export const strings={type:'array',items:string,maxItems:200};
const confidence={type:'string',enum:['high','medium','low']};
export const CLAIM_SCHEMA=object({text:string,evidence_ids:{...strings,minItems:1}});
export const TOPIC_SCHEMA=object({topic_id:string,headline:CLAIM_SCHEMA,explanation:CLAIM_SCHEMA,life_manifestations:{type:'array',items:CLAIM_SCHEMA,maxItems:8},actions:{type:'array',items:CLAIM_SCHEMA,maxItems:6},cautions:{type:'array',items:CLAIM_SCHEMA,maxItems:6},confidence,priority:{type:'integer',minimum:0,maximum:100},adjustment:object({changed:{type:'boolean'},original_conclusion:{type:'string',maxLength:4000},reason:{type:'string',maxLength:4000},classical_ids:strings})});
export const AI_OUTPUT_SCHEMA=object({schema_version:{type:'string',enum:['MASTER-1']},topics:{type:'array',minItems:1,maxItems:200,items:TOPIC_SCHEMA}});
const condition=object({path:string,op:{type:'string',enum:['eq','in','contains']},value:{anyOf:[string,{type:'number'},{type:'boolean'},strings]}});
export const CLASSICAL_SCHEMA=object({id:string,source_title:string,author:string,chapter:string,original_text:string,modern_explanation:string,tags:strings,applicable_conditions:{type:'array',minItems:1,maxItems:30,items:condition},exclusions:{type:'array',maxItems:30,items:condition},source_url:string,edition:string,rights:{type:'string',enum:['public-domain','licensed']},verified_by:string,verified_at:string,source_confidence:confidence,topic_ids:strings,relation:{type:'string',enum:['supports','complements','conflicts']},allowed_claims:{...strings,minItems:1},review_status:{type:'string',enum:['pending','verified']}});
export const MASTER_SCHEMA=object({id:string,owner_binding:string,status:{type:'string',enum:['mock-preview','review-required','validated']},versions:object(Object.fromEntries(Object.keys({...VERSIONS,ai_provider:'',ai_model:''}).map(k=>[k,string]))),generated_at:string,as_of_date:string,chart_facts:{type:'object'},five_elements:{type:'object'},useful_elements:{type:'object'},structure:{type:'object'},topic_index:object({personality:strings,career:strings,wealth:strings,relationship:strings,current_dayun:strings,next_dayun:strings,annual_years:strings,patterns:strings,actions:strings}),zangyige_rules:{type:'array',items:{type:'object'}},classical_evidence:{type:'array',items:CLASSICAL_SCHEMA},fusion:{type:'array',items:{type:'object'}},judgments:AI_OUTPUT_SCHEMA,validation:object({errors:strings,review_reasons:strings,semantic_reviews:{type:'array',items:object({topic_id:string,text:string,reviewer:string,reason:string,supported:{type:'boolean'}})}}),gaps:strings});
// Bounded JSON Schema subset; rejects type/shape/unknown fields.
export function validateSchema(schema,value,path='$'){
 const failures=[];const fail=m=>failures.push(`${path}: ${m}`);
 if(schema.anyOf){if(!schema.anyOf.some(s=>!validateSchema(s,value,path).length))fail('no matching union');return failures;}
 const type=Array.isArray(value)?'array':value===null?'null':typeof value;
 if(schema.type==='integer'?!Number.isInteger(value):schema.type!==type){fail(`expected ${schema.type}`);return failures;}
 if(schema.enum&&!schema.enum.includes(value))fail('invalid enum');
 if(type==='string'&&(value.length<(schema.minLength??0)||value.length>(schema.maxLength??Infinity)))fail('string length');
 if((type==='number'||schema.type==='integer')&&(!Number.isFinite(value)||value<(schema.minimum??-Infinity)||value>(schema.maximum??Infinity)))fail('number bounds');
 if(type==='array'){if(value.length<(schema.minItems??0)||value.length>(schema.maxItems??Infinity))fail('array length');value.forEach((v,i)=>failures.push(...validateSchema(schema.items,v,`${path}[${i}]`)));}
 if(type==='object'){for(const k of schema.required||[])if(!Object.hasOwn(value,k))fail(`missing ${k}`);for(const [k,v] of Object.entries(value)){if(schema.properties?.[k])failures.push(...validateSchema(schema.properties[k],v,`${path}.${k}`));else if(schema.additionalProperties===false)fail(`unexpected ${k}`);}}
 return failures;
}
export function assertSchema(schema,value){const errors=validateSchema(schema,value);if(errors.length)throw new Error('SCHEMA_INVALID: '+errors.slice(0,8).join('; '));return value;}
