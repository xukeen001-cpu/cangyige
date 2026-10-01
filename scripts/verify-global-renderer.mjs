// Verification only. Writes review artifacts, never production source or PDF.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {calculateBazi} from '../tmp/rule-fusion/engine.mjs';
import {getMasterJudgment,renderFree,renderPaidV2} from '../server/rule-fusion/core.mjs';
import {CLASSICAL_RULES,matches,retrieveClassics} from '../server/rule-fusion/classics.mjs';
import {paidReportSource} from '../server/private-analysis.mjs';
const directory='docs/review/global-template-verification';await mkdir(directory,{recursive:true});
const files=['server/private-analysis.mjs','server/report-v2.mjs','server/report-v2-editorial.mjs','server/report-v21-rc-editorial.mjs','server/paid-report-release.mjs','server/commerce.mjs','server/rule-fusion/core.mjs','server/rule-fusion/templates.mjs','server/rule-fusion/copy-variants.mjs','server/rule-fusion/renderer-mapping.mjs','server/rule-fusion/classics.mjs'];
const hash=text=>createHash('sha256').update(text).digest('hex');
const texts=await Promise.all(files.map(file=>readFile(file,'utf8'))),before=Object.fromEntries(files.map((f,i)=>[f,hash(texts[i])]));
const literalHits=files.flatMap((file,i)=>texts[i].split('\n').flatMap((line,j)=>/1994-05-24|ZY-C-VRV7YRK2K6HE/.test(line)?[{file,line:j+1,text:line.trim()}]:[]));
assert.deepEqual(literalHits,[]);
const targetBranches=files.flatMap((file,i)=>texts[i].split('\n').flatMap((line,j)=>/(?:if|case|\?|===|==).*(?:birthDate|birth_date|reportId|report_id)|(?:birthDate|birth_date|reportId|report_id).*={2,3}/.test(line)?[{file,line:j+1,text:line.trim()}]:[]));
// Report source references and generic validation are retained in the audit;
// inspect them, not falsely count ordinary birth-date formatting as a patch.
const inputs=[];
for(const name of ['S1','S2','S5'])inputs.push(JSON.parse(await readFile('docs/review/rule-fusion-zero-api/'+name+'-judgment.json','utf8')).deterministic_facts.input);
const results=[];
const income='完成一件能交付、能被看見的成果時，投入才更容易轉化成實際收入。';
for(const [index,input] of inputs.entries()){
 const chart=calculateBazi(input),source=paidReportSource(chart,2026),master=await getMasterJudgment(chart,{secret:'local-global-verification-only',asOfDate:'2026-10-01'});
 const original=JSON.stringify(master),free=renderFree(master),paid=renderPaidV2(master);
 const fire=master.useful_elements.avoid==='fire',text=JSON.stringify(paid.chapters),incomeFeature=master.free_snapshot.allFeatures.find(f=>f.display_name==='收入與實際成果綁得很緊');
 assert.equal(text.includes('會把火的壓力放大的人'),fire&&!free.lifeStage.isMinor);
 assert.equal(text.includes(income),!!incomeFeature);
 assert.deepEqual(free.elementProfile,paid.elementProfile);assert.equal(free.judgment_id,paid.judgment_id);
 assert.deepEqual(master.deterministic_facts,chart);assert.equal(JSON.stringify(master),original);
 assert.deepEqual(master.classical_evidence.map(c=>c.rule_id),retrieveClassics(master.structure).map(c=>c.rule_id));
 const classics=master.classical_evidence.map(c=>({id:c.rule_id,book:c.source_title,effect:c.effect,
  allConditions:c.applicable_conditions.every(x=>matches(master.structure,x)),noExclusion:!c.exclusions.some(x=>matches(master.structure,x))}));
 assert.ok(classics.every(c=>c.allConditions&&c.noExclusion));
 const displayed=paid.chapters.find(c=>c.chapter_id==='technical').sections.filter(s=>s.section_id.startsWith('classical-reference-')).map(s=>s.section_id.slice('classical-reference-'.length));
 for(const id of displayed)assert.ok(master.classical_evidence.some(c=>c.rule_id===id&&c.effect==='explanation-only'&&master.topics.some(t=>t.supporting_factors.includes(id))));
 const skipped=CLASSICAL_RULES.filter(c=>!master.classical_evidence.some(x=>x.rule_id===c.rule_id)).map(c=>({id:c.rule_id,failedConditions:c.applicable_conditions.filter(x=>!matches(master.structure,x)),matchedExclusions:c.exclusions.filter(x=>matches(master.structure,x))}));
 const patterns=paid.chapters.find(c=>c.chapter_id==='patterns').sections.map(s=>{
  const evidence=master.evidence.find(e=>e.domain==='patterns'&&e.topic===s.section_id);
  return {pattern_id:s.pattern?.pattern_id||s.section_id,title:s.title,copy_key:s.pattern?.copy_key||null,trigger:s.pattern?.trigger||null,description:s.summary,scenario:s.life_manifestations,advice:s.suggestions,caution:s.cautions,owners:s.pattern?.owners||null,gaps:s.gaps,
    masterEvidenceAdvice:evidence?.actions||[],masterEvidenceMatchesRendered:JSON.stringify(evidence?.actions||[])===JSON.stringify(s.suggestions)};
 });
 for(const p of patterns.filter(p=>p.trigger)){
  const feature=master.free_snapshot.allFeatures.find(f=>f.feature_id===p.trigger.feature_id);
  assert.ok(feature&&p.pattern_id==='pattern-'+feature.feature_id);
  assert.deepEqual(feature.triggered_rule_ids,p.trigger.rule_ids);
  assert.ok(Object.values(p.owners).every(owner=>owner===p.pattern_id));
  if(!p.copy_key){assert.deepEqual(p.scenario,[]);assert.deepEqual(p.advice,[]);assert.deepEqual(p.caution,[]);assert.ok(p.gaps.includes('PATTERN_SPECIFIC_COPY_NOT_REVIEWED'));}
 }
 const freeIncome=free.selectedFeatures.find(f=>f.display_name==='收入與實際成果綁得很緊');if(freeIncome)assert.ok(freeIncome.free_summary.includes(income));
 const ownRules=master.free_snapshot.core.triggered_rule_ids;
 const selectedRules=master.snapshot.chapters.find(c=>c.chapter_id==='overview').sections[0].source_rule_ids;
 assert.deepEqual(ownRules,selectedRules);
 const result={id:index===0?'BASE':'EXTRA-'+index,input,pillars:master.structure.pillars,dayMaster:chart.dayMaster,
  structure:{strength:master.structure.strength,monthMainGod:master.structure.monthMainGod,monthStemGod:master.structure.monthStemGod,wealthElement:master.structure.wealthElement,officerElement:master.structure.officerElement,thickResource:master.structure.thickResource,isKuiGang:master.structure.isKuiGang,isMetalKuiGang:master.structure.isMetalKuiGang,isJianLu:master.structure.isJianLu},
  useful:master.useful_elements,judgment_id:master.id,checks:{A:true,B:true,CNotFixedThree:true,COwners:true,D:true,E:true},incomeTriggered:!!incomeFeature,freeSelectedIncome:!!freeIncome,patterns,classics,displayedClassics:displayed,skippedClassics:skipped,
  patternCopyGaps:patterns.filter(p=>p.gaps.includes('PATTERN_SPECIFIC_COPY_NOT_REVIEWED')).map(p=>p.pattern_id),fullPatternCopyCoverage:patterns.every(p=>p.trigger&&p.copy_key),
 };
 results.push(result);await writeFile(directory+'/'+result.id+'.json',JSON.stringify({result,master,free,paid},null,2));
}
assert.equal(results[1].useful.secondary,'fire');assert.notEqual(results[2].dayMaster,results[0].dayMaster);assert.notEqual(results[2].structure.monthMainGod,results[0].structure.monthMainGod);assert.notEqual(results[2].structure.isKuiGang,results[0].structure.isKuiGang);
for(const extra of results.slice(1))assert.notDeepEqual(extra.patterns.map(p=>p.title),results[0].patterns.map(p=>p.title));
assert.ok(results[0].displayedClassics.length>0);assert.equal(results[1].displayedClassics.length,0);assert.equal(results[2].displayedClassics.length,0);
const after=Object.fromEntries(await Promise.all(files.map(async file=>[file,hash(await readFile(file,'utf8'))])));assert.deepEqual(before,after);
const audit={verificationOnly:true,runtimeFilesUnchanged:true,hashes:before,literalHits,targetBranches,results,
  limitations:['PATTERN_COPY 目前只審核三種語義，其他 pattern 保留自己的描述但 scenario/advice/caution 空白並標缺口。','收入與人脈沒有獨立 template_key；源頭是原有共用 feature／paidLifestyleSections 分支，topic-composition 為 Master 的通用 metadata。','首頁新句目前在共用 PAID renderer 作同義替換，不是生日特例；FREE 留同一 Judgment 的舊同義句，字面未完全一致。','2030 去重在共用 renderer 以 year-2030 section_id 處理；不是特定命盤，但尚未泛化為任意年份去重。','mapPatterns 尚以 feature.display_name 查語義 copy_key，不是直接按穩定 rule_id 分派；fallback pattern-existing 缺少同級 pattern metadata。','模式修正发生在 renderPaidV2，Master evidence.actions 仍採原 editorial 模式建議；最終顯示與 Master 的模式 advice 並非逐字／逐項一致。','正式 V2.1 路徑仍使用原 editorial；本輪零 API 映射只在 JUDGMENT_CORE=rule-fusion 開啟時生效。'],deployed:false};
await writeFile(directory+'/RESULTS.json',JSON.stringify(audit,null,2));
console.log(JSON.stringify({runtimeFilesUnchanged:true,literalHits,results:results.map(r=>({id:r.id,input:r.input,pillars:r.pillars,dayMaster:r.dayMaster,structure:r.structure,useful:r.useful,incomeTriggered:r.incomeTriggered,patternTitles:r.patterns.map(p=>p.title),copyKeys:r.patterns.map(p=>p.copy_key),displayedClassics:r.displayedClassics,patternCopyGaps:r.patternCopyGaps,checks:r.checks})),limitations:audit.limitations}));
