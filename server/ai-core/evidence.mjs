import {generateReportV2} from '../report-v2.mjs';
import {CLASSICAL_SCHEMA,assertSchema} from './contracts.mjs';
const unique=a=>[...new Set(a.filter(x=>typeof x==='string'&&x.trim()))];
const copy=x=>structuredClone(x);
export function adaptExistingRules(chart){
 const report=generateReportV2(chart);
 const facts=Object.fromEntries(['standardTime','trueSolarTime','previousSolarTerm','nextSolarTerm','yearPillar','monthPillar','dayPillar','hourPillar','dayMaster','hiddenStems','tenGods','luckDirection','luckStartAge','luckStartDate','majorLuckCycles','currentMajorLuck','annualCycles','currentAnnualCycle'].map(k=>[k,copy(chart[k]??null)]));
 facts.targetYear=chart.input.targetYear;
 facts.age=Math.max(0,chart.input.targetYear-Number(chart.input.birthDate.slice(0,4)));
 const rules=report.chapters.flatMap(c=>c.sections.map(s=>({evidence_id:`zy:${c.chapter_id}:${s.section_id}`,topic_id:s.section_id,domain:c.chapter_id,title:s.title,conclusion:s.summary||s.headline||s.title,headline:s.headline||s.title,rule_ids:copy(s.source_rule_ids),source_refs:copy(s.source_refs),source:'zangyige_rulebase',strength:s.source_rule_ids.length?'medium':'low',conditions:[],condition_status:'adapter-does-not-expose-original-predicates',evidence:copy(s.rule_basis),gaps:unique([...s.gaps,...(!s.source_rule_ids.length?['RULE_ID_MAPPING_PENDING']:[])]),allowed_claims:unique([s.title,s.headline,s.summary,...s.key_points,...s.life_manifestations,s.current_luck_effect,s.year_effect,...s.suggestions,...s.cautions]),actions:copy(s.suggestions),cautions:copy(s.cautions),manifestations:unique([...s.key_points,...s.life_manifestations])})));
 return {facts,elementProfile:copy(report.elementProfile),currentLuck:copy(report.currentLuck),nextLuck:copy(report.nextLuck),rules,gaps:unique([...report.gaps,'ORIGINAL_RULE_PREDICATE_MAPPING_PENDING'])};
}
function valueAt(facts,path){return path.split('.').reduce((v,k)=>v&&Object.hasOwn(v,k)?v[k]:undefined,facts);}
export function matchesCondition(facts,c){const value=valueAt(facts,c.path);if(value===undefined||value===null)return false;if(c.op==='eq')return JSON.stringify(value)===JSON.stringify(c.value);if(c.op==='in')return Array.isArray(c.value)&&c.value.includes(value);return c.op==='contains'&&Array.isArray(value)&&value.includes(c.value);}
export class ClassicalIndex{
 constructor(records=[],version='unloaded'){this.version=version;this.records=copy(records);const ids=new Set();for(const r of this.records){assertSchema(CLASSICAL_SCHEMA,r);if(ids.has(r.id))throw new Error('DUPLICATE_CLASSICAL_ID');ids.add(r.id);if(!/^https:\/\//.test(r.source_url))throw new Error('CLASSICAL_SOURCE_URL_REQUIRED');}}
 retrieve(facts,topicIds){return copy(this.records.filter(r=>r.review_status==='verified'&&r.applicable_conditions.every(c=>matchesCondition(facts,c))&&!r.exclusions.some(c=>matchesCondition(facts,c))&&r.topic_ids.some(id=>topicIds.includes(id))));}
}
export function fuseEvidence(bundle,classics){return bundle.rules.map(rule=>{
 const related=classics.filter(c=>c.topic_ids.includes(rule.topic_id));const conflict=related.filter(c=>c.relation==='conflicts');const supporting=related.filter(c=>c.relation==='supports');const complement=related.filter(c=>c.relation==='complements');
 return {topic_id:rule.topic_id,domain:rule.domain,title:rule.title,deterministic_facts:['chart_facts'],zangyige_rules:[rule.evidence_id],classical_evidence:related.map(c=>c.id),supporting_factors:supporting.map(c=>c.id),complementary_factors:complement.map(c=>c.id),conflicting_factors:conflict.map(c=>c.id),resolution:conflict.length?'unresolved':complement.length?'complementary':supporting.length?'supported':'rule-only',confidence:conflict.length?'low':supporting.length&&rule.strength==='medium'?'high':rule.strength,allowed_claims:[{evidence_id:rule.evidence_id,claims:rule.allowed_claims},...related.filter(c=>c.relation!=='conflicts').map(c=>({evidence_id:c.id,claims:c.allowed_claims}))],disallowed_overclaims:['必然婚姻','必然離婚','必然破財','必然疾病','確定搬遷','保證投資獲利']};
 });}
