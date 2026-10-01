import {PATTERN_TEMPLATES,patternCopy} from './template-registry.mjs';
export const PATTERN_COPY=PATTERN_TEMPLATES;

// Once before Master evidence: unsupported candidates are omitted, not padded.
export function buildPatternJudgments(chapter,features,isMinor){
 const old=chapter.sections,omitted=[];
 const candidates=features.filter(f=>f.level!=='CURRENT_TRIGGER'&&f.risk_summary);
 const supported=candidates.filter(f=>{
  if(!f.pattern_template_key||!PATTERN_TEMPLATES[f.pattern_template_key]){omitted.push({feature_id:f.feature_id,reason:'NO_SUPPORTED_PATTERN_TEMPLATE'});return false;}
  return true;
 });
 const sections=supported.slice(0,3).map((f,index)=>{
  const patternId='pattern-'+f.feature_id,entry=patternCopy(f.pattern_template_key,isMinor);
  const prior=old.find(s=>s.section_id===patternId),description=prior?.summary||f.risk_summary;
  const pattern={pattern_id:patternId,copy_key:f.pattern_template_key,template_key:'pattern.'+f.pattern_template_key,
   title:f.display_name,trigger:{feature_id:f.feature_id,rule_ids:[...f.triggered_rule_ids]},description,
   scenario:entry.scenario,advice:entry.advice,caution:entry.caution,is_minor:isMinor,
   owners:Object.fromEntries(['description','scenario','advice','caution'].map(k=>[k,patternId]))};
  for(const field of ['title','description','scenario','advice','caution'])if(!pattern[field]?.trim())throw new Error('EMPTY_PATTERN:'+patternId+':'+field);
  return {section_id:patternId,title:`問題 ${index+1}｜${pattern.title}`,headline:'',summary:description,
   key_points:[],rule_basis:[f.strength_summary],life_manifestations:[pattern.scenario],current_luck_effect:'',year_effect:'',
   suggestions:[pattern.advice],cautions:[pattern.caution],source_rule_ids:[...f.triggered_rule_ids],
   source_refs:['private-analysis.mjs:normalizeNatalFeatures','template-registry.mjs:'+pattern.template_key],gaps:[],pattern};
 });
 chapter.sections=sections;
 return {patterns:sections.map(s=>structuredClone(s.pattern)),omitted,candidates:candidates.length,supported:supported.length};
}
export const GENERIC_PREFIX=/最需要掌握的是：|把重點放在這裡：|在這個階段，請先掌握：|放回今年的條件看：/u;
export function rendererQA(report){
 const errors=[],slots=[];
 for(const c of report.chapters)for(const s of c.sections){
  for(const item of s.renderer_slots||[]){slots.push(item);if(GENERIC_PREFIX.test(item.value))errors.push('GENERIC_PREFIX:'+s.section_id);
   if(/(?:留意|建議|先避免|現在先處理|下一步更要留意)：(?:可能的壞處|留意|建議|先避免)：/.test(item.value))errors.push('DOUBLE_LABEL:'+s.section_id);}
  if(c.chapter_id==='patterns'&&!s.pattern)errors.push('PATTERN_METADATA_MISSING:'+s.section_id);
  if(s.pattern){const p=s.pattern;
   if(!p.copy_key||!PATTERN_COPY[p.copy_key]){errors.push('UNKNOWN_PATTERN_KEY:'+s.section_id);continue;}
   const own=patternCopy(p.copy_key,p.is_minor);
   for(const field of ['title','description','scenario','advice','caution'])if(!p[field]?.trim())errors.push('EMPTY_PATTERN:'+s.section_id+':'+field);
   if(p.scenario!==own.scenario||p.advice!==own.advice||p.caution!==own.caution||p.title!==own.title)errors.push('PATTERN_REGISTRY_MISMATCH:'+s.section_id);
   if(Object.values(p.owners).some(id=>id!==p.pattern_id))errors.push('PATTERN_OWNER_MISMATCH:'+s.section_id);
   if(p.trigger.feature_id!==s.section_id.replace(/^pattern-/,''))errors.push('PATTERN_TRIGGER_MISMATCH:'+s.section_id);
   if(s.summary!==p.description||JSON.stringify(s.suggestions)!==JSON.stringify([p.advice])||JSON.stringify(s.life_manifestations)!==JSON.stringify([p.scenario])||JSON.stringify(s.cautions)!==JSON.stringify([p.caution]))errors.push('PATTERN_COPY_MISMATCH:'+s.section_id);
  }
 }
 return {passed:!errors.length,errors,slotsChecked:slots.length};
}
