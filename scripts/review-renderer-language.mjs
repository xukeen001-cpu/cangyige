import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {generateReportV2} from '../server/report-v2.mjs';
import {getMasterJudgment,renderPaidV2} from '../server/rule-fusion/core.mjs';
import {projectReleasedReport} from '../server/paid-report-release.mjs';
import {GENERIC_PREFIX} from '../server/rule-fusion/renderer-mapping.mjs';
const dir='docs/review/renderer-language-fix';await mkdir(dir,{recursive:true});
const old=JSON.parse(await readFile('docs/review/rule-fusion-zero-api/S1-judgment.json','utf8'));
const chart=old.deterministic_facts;
const formal=generateReportV2(chart),master=await getMasterJudgment(chart,{secret:'local-language-review-only-secret'}),fixed=renderPaidV2(master);
assert.deepEqual(master.deterministic_facts,chart);assert.deepEqual(fixed.elementProfile,formal.elementProfile);
assert.ok(!GENERIC_PREFIX.test(JSON.stringify(fixed.chapters)));
const formalRelease=projectReleasedReport(formal),release=projectReleasedReport(fixed);
assert.ok(!/留意：可能的壞處：|建議：建議：|留意：留意：/.test(JSON.stringify(release)));
const compare=[];
for(const c of formal.chapters){
 const next=fixed.chapters.find(x=>x.chapter_id===c.chapter_id),changes=[];
 for(const s of c.sections){
  const t=next.sections.find(x=>x.section_id===s.section_id);assert.ok(t);
  assert.deepEqual(t.rule_basis,s.rule_basis);assert.deepEqual(t.source_rule_ids,s.source_rule_ids);
  assert.equal(t.title,s.title);assert.equal(t.headline,s.headline);
  for(const field of ['summary','key_points','life_manifestations','current_luck_effect','year_effect','suggestions','cautions'])if(JSON.stringify(s[field])!==JSON.stringify(t[field]))changes.push({section:s.section_id,field,before:s[field],after:t[field]});
 }
 compare.push({chapter:c.title,id:c.chapter_id,changes,ruleBasisUnchanged:true,sourceRulesUnchanged:true});
}
const markdown=r=>r.chapters.map(c=>'## '+c.number+' '+c.title+'\n\n'+c.sections.map(s=>'### '+s.heading+'\n\n'+s.body+'\n\n'+s.bullets.map(b=>'- '+b).join('\n')).join('\n\n')).join('\n\n');
await writeFile(dir+'/tainan-formal-v21.md',markdown(formalRelease));
await writeFile(dir+'/tainan-fixed.md',markdown(release));
await writeFile(dir+'/tainan-fixed.json',JSON.stringify(release,null,2));
await writeFile(dir+'/chapter-comparison.json',JSON.stringify(compare,null,2));
await writeFile(dir+'/language-qa.json',JSON.stringify({passed:true,qa:fixed.fusion_audit.languageQA,pillars:[chart.yearPillar,chart.monthPillar,chart.dayPillar,chart.hourPillar],useful:master.useful_elements,changes:fixed.fusion_audit.template_changes,unresolved:fixed.fusion_audit.unresolved,duplicateAudit:fixed.fusion_audit.duplicates,deployed:false},null,2));
await writeFile(dir+'/CHAPTER_COMPARISON.md','# 臺南命書｜正式 V2.1 與渲染修正版逐章比較\n\n出生：1994-05-24 08:35，臺灣臺南市，男命。\n\n四柱、五行與喜忌、各節命理依據及規則 ID 逐項相同。自然原句優先保留；標題、摘要、日期、事實、建議、提醒不做語氣包裝。\n\n'+compare.map(c=>'## '+c.chapter+'\n\n'+(c.changes.length?c.changes.map(x=>'### '+x.section+' / '+x.field+'\n\n原正式版：\n\n'+(Array.isArray(x.before)?x.before.join('\n\n'):x.before)+'\n\n修正版：\n\n'+(Array.isArray(x.after)?x.after.join('\n\n'):x.after)).join('\n\n'):'與正式 V2.1 原文完全相同。')).join('\n\n')+'\n\n## 驗收界線\n\n語言自然度仍需要本人驗收。先前已條件匹配的古籍補充句保留，沒有擴充古籍或規則。未知反覆模式不借用其他模式的建議，標記 PATTERN_SPECIFIC_COPY_NOT_REVIEWED。為保留自然表達，事實及建議不強行去重；重複候選仍列於 language-qa.json。未部署。\n');
console.log(JSON.stringify({passed:true,chapters:compare.map(c=>({id:c.id,changes:c.changes.length})),qa:fixed.fusion_audit.languageQA}));
