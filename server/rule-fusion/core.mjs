import {paidReportSource,validatePrivateChart} from '../private-analysis.mjs';
import {generateReportV2} from '../report-v2.mjs';
import {CLASSICAL_RULES,CLASSIC_VERSION,retrieveClassics} from './classics.mjs';
import {CopyContext,TEMPLATE_VERSION,TEMPLATES,sentenceAudit} from './templates.mjs';
import {buildPatternJudgments,rendererQA} from './renderer-mapping.mjs';
import {deduplicateAnnualSections} from './annual-dedup.mjs';
import {SHARED_TEMPLATES,PATTERN_TEMPLATES,registryCopy} from './template-registry.mjs';

export const FUSION_VERSION='RULE-FUSION-2';
export const enabled=env=>env?.JUDGMENT_CORE==='rule-fusion';
const copy=x=>structuredClone(x),unique=xs=>[...new Set(xs.filter(Boolean))];
// Worker-compatible; no Node libraries, model SDK, network fetch or API key.
function canonical(x) {
  if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
  if(x&&typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  return JSON.stringify(x);
}
const encoder=new TextEncoder();
const cache=new Map(),inflight=new Map();
export const fusionMetrics={generations:0,cacheHits:0,modelCalls:0,networkCalls:0};
export function clearFusionCache(){cache.clear();inflight.clear();}
export function cleanChart(chart) {
  // Only server-created snapshots can be reused. Never trust uploaded evidence.
  const result=copy(chart);
  delete result._ruleFusionMaster;
  return result;
}
async function cacheKey(chart,secret,asOfDate) {
  if(!secret||secret.length<12)throw new Error('JUDGMENT_SERVER_SECRET_REQUIRED');
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signature=await crypto.subtle.sign('HMAC',key,encoder.encode(canonical({chart,asOfDate,version:FUSION_VERSION,classics:CLASSIC_VERSION,templates:TEMPLATE_VERSION})));
  return 'ZYJ-'+Array.from(new Uint8Array(signature),x=>x.toString(16).padStart(2,'0')).join('');
}
export function evidenceAdapter(report) {
  return report.chapters.flatMap(c=>c.sections.map(s=>({
    evidence_id:'ZY:'+c.chapter_id+':'+s.section_id,topic:s.section_id,domain:c.chapter_id,
    title:s.title,main_conclusion:s.headline||s.summary,secondary_conclusion:s.headline?s.summary:'',
    template_key:s.pattern?.template_key,
    matched_rule_ids:copy(s.source_rule_ids),source_refs:copy(s.source_refs),
    facts:copy(s.rule_basis),allowed_claims:unique([s.title,s.headline,s.summary,...s.key_points,...s.life_manifestations,s.current_luck_effect,s.year_effect,...s.suggestions,...s.cautions]),
    manifestations:copy(s.life_manifestations),actions:copy(s.suggestions),risks:copy(s.cautions),
    priority:80,strength:s.source_rule_ids.length?3:2,
    confidence:s.gaps.length?'low':'medium',
    gaps:unique([...s.gaps,...(!s.source_rule_ids.length?['ORIGINAL_DOCUMENT_RULE_ID_NOT_MAPPED']:[])]),
  })));
}
export function fuseRuleEvidence(evidence,classics) {
  return evidence.map(e=>{
    const related=classics.filter(c=>c.domain.includes(e.domain));
    const conflicts=related.filter(c=>['context-difference','conflicts'].includes(c.relation));
    const supporting=related.filter(c=>c.effect==='explanation-only'&&!conflicts.includes(c));
    return {topic:e.topic,domain:e.domain,facts:e.facts,matched_zangyige_rules:[e.evidence_id],
      matched_classical_rules:related.map(c=>c.rule_id),supporting_factors:supporting.map(c=>c.rule_id),
      conflicting_factors:conflicts.map(c=>({id:c.rule_id,reason:'古籍語境或條件與既有用法不同，未完成校核；保留自有規則，不重算喜忌。'})),
      main_conclusion:e.main_conclusion,secondary_conclusion:e.secondary_conclusion,
      strength:e.strength,confidence:conflicts.length?'low':e.confidence,
      event_level:e.strength>=4?3:e.strength>=3?2:1,
      event_vocabulary:e.strength>=4?'這會成為主要課題':e.strength>=3?'較容易出現':'可以留意',
      template_key:e.template_key||(e.domain==='years'?'annual-composition':e.domain==='current-luck'||e.domain==='next-luck'?'luck-composition':'topic-composition'),
      resolution:conflicts.length?'own-rule-retained-review-required':supporting.length?'supported':'own-rule-only',
      allowed_claims:[...e.allowed_claims,...supporting.flatMap(c=>c.allowed_claims)],
      disallowed_overclaims:['一定結婚','一定離婚','一定破財','一定升職','一定搬家','一定生子','癌症','死亡'],
      gaps:e.gaps,
    };
  });
}
export function validateMaster(master) {
  if(master.schema_version!=='RULE-MASTER-1'||!master.id||!master.snapshot||!master.free_snapshot)throw new Error('MASTER_SCHEMA_INVALID');
  if(master.provider!=='disabled'||master.metrics.modelCalls!==0)throw new Error('RUNTIME_AI_NOT_DISABLED');
  const evidenceIds=new Set(master.evidence.map(e=>e.evidence_id)),classicIds=new Set(master.classical_evidence.map(c=>c.rule_id));
  const errors=[];
  for(const t of master.topics) {
    if(!t.matched_zangyige_rules.every(id=>evidenceIds.has(id))||!t.matched_classical_rules.every(id=>classicIds.has(id)))errors.push('UNKNOWN_EVIDENCE:'+t.topic);
    if(t.strength<1||t.strength>5||t.event_level<1||t.event_level>3)errors.push('CLAIM_STRENGTH_INVALID');
    if(!TEMPLATES[t.template_key]&&!PATTERN_TEMPLATES[t.template_key?.replace(/^pattern\./,'')])errors.push('UNKNOWN_TEMPLATE:'+t.topic);
    if(t.allowed_claims.some(s=>/一定(?:結婚|離婚|破財|升職|搬家|生子)|保證.*獲利/.test(s)))errors.push('UNSAFE_CERTAINTY:'+t.topic);
  }
  if(JSON.stringify(master.five_elements)!==JSON.stringify(master.free_snapshot.elementProfile)||JSON.stringify(master.five_elements)!==JSON.stringify(master.snapshot.elementProfile))errors.push('FREE_PAID_ELEMENT_MISMATCH');
  if(master.versions.fusion!==FUSION_VERSION||master.versions.templates!==TEMPLATE_VERSION||!Array.isArray(master.patterns)||!Array.isArray(master.template_bindings)||!master.shared_conclusions||!master.pattern_coverage||!master.renderer_audit)errors.push('MASTER_VERSION_UPGRADE_REQUIRED');
  const patternSections=master.snapshot.chapters.find(c=>c.chapter_id==='patterns').sections;
  if(JSON.stringify(master.patterns)!==JSON.stringify(patternSections.map(s=>s.pattern)))errors.push('MASTER_PATTERN_MISMATCH');
  if(JSON.stringify(master.shared_conclusions.useful_elements)!==JSON.stringify(master.useful_elements))errors.push('MASTER_USEFUL_MISMATCH');
  if(master.shared_conclusions.current_luck_theme!==master.snapshot.chapters.find(c=>c.chapter_id==='current-luck').sections[0].summary)errors.push('MASTER_LUCK_MISMATCH');
  const expectedBindings=[
    ...(master.free_snapshot.allFeatures.some(f=>f.template_key==='results_to_income_conversion')?['results_to_income_conversion']:[]),
    ...(!master.free_snapshot.lifeStage.isMinor&&master.useful_elements.avoid==='fire'?['network_fire_pressure_caution']:[]),
  ];
  if(JSON.stringify((master.template_bindings||[]).map(b=>b.template_key))!==JSON.stringify(expectedBindings))errors.push('MASTER_TEMPLATE_TRIGGER_MISMATCH');
  for(const binding of master.template_bindings||[]) {
    try{if(registryCopy(binding.template_key,binding.judgment)!==binding.text)errors.push('TEMPLATE_BINDING_COPY_MISMATCH');}catch{errors.push('TEMPLATE_BINDING_CONDITION_MISMATCH');}
  }
  for(const s of patternSections){const e=master.evidence.find(e=>e.topic===s.section_id&&e.domain==='patterns');if(!e||JSON.stringify(e.actions)!==JSON.stringify(s.suggestions)||JSON.stringify(e.manifestations)!==JSON.stringify(s.life_manifestations)||JSON.stringify(e.risks)!==JSON.stringify(s.cautions))errors.push('MASTER_PATTERN_EVIDENCE_MISMATCH');}
  const qa=rendererQA(master.snapshot);if(!qa.passed)errors.push(...qa.errors);
  if(errors.length)throw new Error(errors.join(';'));
  return master;
}
function createMaster(chart,id,asOfDate) {
  fusionMetrics.generations++;
  const source=paidReportSource(chart,chart.input.targetYear);
  const report=generateReportV2(chart,chart.input.targetYear,source);
  const facts={...copy(source.structure),dayMaster:chart.dayMaster,monthBranch:chart.monthPillar[1],
    hasLuck:!!source.currentLuck,hasUseful:!!source.free.elementProfile,
    // From/following transformations are not exposed by existing formal engine.
    unsupportedStructure:source.free.interpretationAudit.ruleGaps.some(x=>/SPECIAL_UNSUPPORTED|FOLLOWING_UNCONFIRMED/.test(x)),
  };
  const classics=retrieveClassics(facts);
  const complement=classics.find(c=>c.effect==='explanation-only');
  if(complement&&!source.free.lifeStage.isMinor) {
    // One condition-matched explanatory sentence, not an invented event.
    const core=report.chapters.find(c=>c.chapter_id==='overview').sections[0];
    const explanation=complement.allowed_claims[0].replace('這張命盤的支持力量已較集中，重點不只是再增加準備，而是讓已有能力實際發揮。','對你來說，現在真正重要的不是繼續準備更多，而是把已經具備的能力做成實際成果。');
    core.summary+=' '+explanation;
    core.source_refs.push(complement.source_url);
    source.free.core.summary=core.summary;
  }
  const patternResult=buildPatternJudgments(report.chapters.find(c=>c.chapter_id==='patterns'),source.free.allFeatures,source.free.lifeStage.isMinor);
  const annualDedup=deduplicateAnnualSections(report.chapters.find(c=>c.chapter_id==='years'));
  const context=new CopyContext();
  report.chapters=report.chapters.map(c=>({...c,sections:c.sections.map(s=>prepareSection(s,c,context))}));
  const evidence=evidenceAdapter(report),topics=fuseRuleEvidence(evidence,classics);
  const master={schema_version:'RULE-MASTER-1',id,provider:'disabled',generated_at:new Date().toISOString(),as_of_date:asOfDate,
    versions:{fusion:FUSION_VERSION,classics:CLASSIC_VERSION,templates:TEMPLATE_VERSION,own_rules:report.ruleVersion},
    deterministic_facts:copy(chart),structure:facts,five_elements:copy(source.free.elementProfile),
    useful_elements:{primary:source.free.elementProfile?.primary,secondary:source.free.elementProfile?.secondary,avoid:source.free.elementProfile?.avoid},
    evidence,classical_evidence:copy(classics),topics,snapshot:copy(report),free_snapshot:copy(source.free),
    annual_contexts:copy(source.years.map(y=>({year:y.year,context:y.context,analysis:y.analysis}))),
    rolling:copy(source.rolling),
    patterns:copy(patternResult.patterns),pattern_coverage:{candidates:patternResult.candidates,supported:patternResult.supported,emitted:patternResult.patterns.length,omitted:patternResult.omitted},
    template_bindings:[
      ...(source.free.allFeatures.some(f=>f.template_key==='results_to_income_conversion')?[{template_key:'results_to_income_conversion',judgment:{resultsToIncome:true},text:SHARED_TEMPLATES.results_to_income_conversion.text}]:[]),
      ...(!source.free.lifeStage.isMinor&&source.useful.avoid==='fire'?[{template_key:'network_fire_pressure_caution',judgment:{networkRuleApplies:true,isMinor:false,avoid:'fire'},text:SHARED_TEMPLATES.network_fire_pressure_caution.text}]:[]),
    ],
    shared_conclusions:{useful_elements:{primary:source.free.elementProfile.primary,secondary:source.free.elementProfile.secondary,avoid:source.free.elementProfile.avoid},
      current_luck_theme:report.chapters.find(c=>c.chapter_id==='current-luck').sections[0].summary,
      personality:source.free.allFeatures.filter(f=>f.feature_type==='性格').map(f=>({feature_id:f.feature_id,title:f.display_name,summary:f.free_summary})),
      wealth:source.free.allFeatures.filter(f=>f.feature_type==='金錢'&&f.level!=='CURRENT_TRIGGER').map(f=>({feature_id:f.feature_id,title:f.display_name,summary:f.free_summary})),
    },
    renderer_audit:{annual_dedup:annualDedup,template_changes:context.changes,unresolved:context.unresolved},
    gaps:unique([...report.gaps,...evidence.flatMap(e=>e.gaps),...CLASSICAL_RULES.filter(c=>c.review_status.startsWith('pending')).map(c=>'CLASSIC_SOURCE_PENDING:'+c.rule_id)]),
    metrics:{modelCalls:0,networkCalls:0},
  };
  return validateMaster(master);
}
export async function getCompatibleMaster(chart,saved,options){
 if(saved?.versions?.fusion===FUSION_VERSION&&saved?.versions?.templates===TEMPLATE_VERSION)return validateMaster(copy(saved));
 return getMasterJudgment(cleanChart(chart),options);
}
export async function getMasterJudgment(input,{secret,asOfDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}={}) {
  const chart=cleanChart(input);validatePrivateChart(chart);
  const id=await cacheKey(chart,secret,asOfDate);
  const cached=cache.get(id);
  if(cached&&cached.expires>Date.now()){fusionMetrics.cacheHits++;return copy(cached.master);}
  if(inflight.has(id)){fusionMetrics.cacheHits++;return copy(await inflight.get(id));}
  const job=Promise.resolve().then(()=>{
    const master=createMaster(chart,id,asOfDate);
    cache.set(id,{master,expires:Date.now()+3600000});
    if(cache.size>64)cache.delete(cache.keys().next().value);
    return master;
  });
  inflight.set(id,job);
  try{return copy(await job);}finally{inflight.delete(id);}
}
function publicFeature(f) {
  return {...copy(f),triggered_rule_ids:[]};
}
export function renderFree(master) {
  validateMaster(master);
  const f=master.free_snapshot;
  const selectedFeatures=f.selectedFeatures.slice(0,3).map(publicFeature);
  const currentStage=copy(f.currentStage);
  if(currentStage.major_luck)currentStage.major_luck.summary=master.shared_conclusions.current_luck_theme;
  const byDomain=domain=>master.topics.find(t=>t.domain===domain);
  const brief=t=>t?String(t.main_conclusion).split(/(?<=[。！？])/u).slice(0,2).join(''):'目前沒有足夠依據。';
  // Whitelist existing UI shape; omit private appendix, rule IDs and master.
  return {version:f.version,judgment_id:master.id,elementProfile:copy(master.five_elements),lifeStage:copy(f.lifeStage),
    core:{...copy(f.core),triggered_rule_ids:[],basis:[]},
    allFeatures:copy(selectedFeatures),selectedFeatures,
    advantages:copy(f.advantages.slice(0,2)),risks:copy(f.risks.slice(0,1)),currentStage,
    patterns:master.patterns.slice(0,2).map(p=>({pattern_id:p.pattern_id,title:p.title,description:p.description})),
    currentYear:copy(f.currentYear),pastReviews:f.pastReviews.map(r=>({...copy(r),triggered_rule_ids:[]})),
    followUp:copy(f.followUp),paidCapabilities:copy(f.paidCapabilities),
    domainSummaries:['career','wealth','relationships'].map(domain=>({domain,title:({career:f.lifeStage.isMinor?'學習與發展':'事業方向',wealth:f.lifeStage.isMinor?'成長資源':'金錢安排',relationships:f.lifeStage.isMinor?'相處與支持':'感情相處'})[domain],summary:brief(byDomain(domain))})),
    action:byDomain('career')?.allowed_claims.find(s=>s===master.evidence.find(e=>e.domain==='career')?.actions[0])||master.evidence.flatMap(e=>e.actions).find(Boolean)||'',
  };
}
function prepareSection(s,c,context) {
  const scope=c.chapter_id+':'+s.section_id;
  const protectedChapter=['elements','useful','luck-table','technical','tradition'].includes(c.chapter_id);
  const slots=[];
  const slot=(type,text)=>{const clean=text.replace(/((?:留意|現在先處理|下一步更要留意)：)可能的壞處：/g,'$1');const value=context.slot(type,clean,scope);slots.push({type,value});return value;};
  const narrative=protectedChapter||c.chapter_id==='patterns'?'FACT':'NARRATIVE';
  const isDate=text=>/^\d{4}-\d{2}-\d{2}(?:—|–|-)\d{4}-\d{2}-\d{2}$/.test(text);
  const result={...copy(s),title:slot('TITLE',s.title),headline:slot('SUMMARY',s.headline),
    summary:slot(isDate(s.summary)?'DATE':protectedChapter?'FACT':'SUMMARY',s.summary),
    key_points:s.key_points.map(t=>slot(/^(?:第一用神|第二喜神|需要節制|偏重元素|木|火|土|金|水)：/.test(t)?'LABEL':'FACT',t)),life_manifestations:s.life_manifestations.map(t=>slot(narrative,t)),
    current_luck_effect:slot(narrative,s.current_luck_effect),year_effect:slot(narrative,s.year_effect),
    suggestions:s.suggestions.map(t=>slot('ADVICE',t)),
    cautions:s.cautions.map(t=>slot('CAUTION',t.replace(/^(?:可能的壞處|留意)：/,'')))};
  result.renderer_slots=slots;
  return result;
}
export function renderPaidV2(master) {
  validateMaster(master);
  const report=copy(master.snapshot);
  const references=master.classical_evidence.filter(c=>c.effect==='explanation-only'&&master.topics.some(t=>t.supporting_factors.includes(c.rule_id)));
  if(references.length)report.chapters.find(c=>c.chapter_id==='technical').sections.push({
    section_id:'classical-references',title:'古籍參考',headline:'',summary:'以下原文只補充已符合條件的命局說明，不取代藏易閣原有喜忌。',
    key_points:[],
    rule_basis:[],life_manifestations:[],current_luck_effect:'',year_effect:'',suggestions:[],cautions:[],source_rule_ids:[],source_refs:references.map(c=>c.source_url),gaps:[],
  });
  const conditionLabels={dayElement:{metal:'金日主'},thickResource:{true:'印星的支持力量較集中'},dominantElement:{earth:'土的力量在命盤中較突出'},favorable:{wood:'原有喜用判斷包含木'}};
  if(references.length)report.chapters.find(c=>c.chapter_id==='technical').sections.push(...references.map(c=>({
    section_id:'classical-reference-'+c.rule_id,title:'【'+c.source_title+'｜'+c.chapter+'】',headline:'',
    summary:'【原文】\n'+c.original_text+'\n\n【藏易閣解讀】\n'+c.modern_explanation+'\n\n【適用條件】\n'+c.applicable_conditions.map(x=>conditionLabels[x.path]?.[String(x.value)]||'已符合本條的核對條件').join('；')+'。',
    key_points:[],rule_basis:[],life_manifestations:[],current_luck_effect:'',year_effect:'',suggestions:[],cautions:[],source_rule_ids:[],source_refs:[c.source_url],gaps:[],
  })));
  report.judgment_id=master.id;
  const languageQA=rendererQA(report);
  if(!languageQA.passed)throw new Error('RENDERER_QA_FAILED:'+languageQA.errors.join(';'));
  report.fusion_audit={languageQA,duplicates:sentenceAudit(report.chapters,renderFree(master)),...copy(master.renderer_audit),conflicts:master.topics.filter(t=>t.conflicting_factors.length),gaps:master.gaps};
  return report;
}
