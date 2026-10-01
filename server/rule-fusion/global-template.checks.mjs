// Global architecture checks. Fresh deterministic charts; no production writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {calculateBazi} from '../../tmp/rule-fusion/engine.mjs';
import {getMasterJudgment,getCompatibleMaster,renderFree,renderPaidV2,validateMaster} from './core.mjs';
import {PATTERN_TEMPLATES,SHARED_TEMPLATES,registryCopy,patternKeyForTitle,patternCopy} from './template-registry.mjs';
import {buildPatternJudgments,rendererQA} from './renderer-mapping.mjs';
import {deduplicateAnnualSections} from './annual-dedup.mjs';
import {matches} from './classics.mjs';
import {projectReleasedReport} from '../paid-report-release.mjs';
import {handleCommerceApi} from '../commerce.mjs';
import {openLocalD1,migrateLocal} from '../local-d1.mjs';
const root=new URL('../../',import.meta.url),secret='local-final-global-checks-only';
const seeds=await Promise.all([1,2,3,4,5].map(n=>readFile(new URL('docs/review/rule-fusion-zero-api/S'+n+'-judgment.json',root),'utf8').then(JSON.parse)));
const masters=await Promise.all(seeds.map(m=>getMasterJudgment(calculateBazi(m.deterministic_facts.input),{secret,asOfDate:'2026-10-01'})));
const free=masters.map(renderFree),paid=masters.map(renderPaidV2);
const registryFields=['title','scenario','advice','caution'];
const privateSource=await readFile(new URL('server/private-analysis.mjs',root),'utf8');
const producers=privateSource.slice(privateSource.indexOf('function buildFeatures('),privateSource.indexOf('function youngerLuckSummary('));
const titles=[...new Set([...producers.matchAll(/title:\s*"([^"]+)"/g)].map(m=>m[1]))];
test('所有正式 feature 分支都有專屬 pattern registry；無缺漏',()=>{
 assert.equal(titles.length,Object.keys(PATTERN_TEMPLATES).length);
 for(const title of titles)assert.ok(patternKeyForTitle(title),title);
 for(const [key,entry] of Object.entries(PATTERN_TEMPLATES))for(const k of registryFields)assert.ok(entry[k]?.trim(),key+':'+k);
});
test('所有可輸出 pattern 全五欄完整、來源屬於自己、未成年人也完整',()=>{
 for(const [key,entry] of Object.entries(PATTERN_TEMPLATES))for(const minor of [false,true]){
  const f={feature_id:'feature-'+key,pattern_template_key:key,display_name:entry.title,risk_summary:'既有規則的風險說明。',strength_summary:'既有特徵依據。',triggered_rule_ids:['EXISTING'],level:'DISTINCTIVE'};
  const chapter={chapter_id:'patterns',sections:[]},result=buildPatternJudgments(chapter,[f],minor);
  assert.equal(result.patterns.length,1);
  for(const k of ['title','description','scenario','advice','caution'])assert.ok(result.patterns[0][k]?.trim(),key+':'+k);
  assert.equal(result.patterns[0].advice,patternCopy(key,minor).advice);
  assert.ok(rendererQA({chapters:[chapter]}).passed);
 }
});
test('未知或依據不足 pattern 不填充；只保留兩個完整模式',()=>{
 const fs=masters[0].free_snapshot.allFeatures.filter(f=>f.level!=='CURRENT_TRIGGER'&&f.risk_summary).slice(0,2);
 const chapter={chapter_id:'patterns',sections:[]};
 const out=buildPatternJudgments(chapter,[...fs,{feature_id:'unknown',risk_summary:'有風險但尚未有專屬內容。',level:'DISTINCTIVE'}],false);
 assert.equal(out.patterns.length,2);assert.equal(out.omitted.length,1);
 assert.ok(!JSON.stringify(chapter).includes('pattern-existing'));
 assert.ok(rendererQA({chapters:[chapter]}).passed);
});
for(const [i,m] of masters.entries())test('S'+(i+1)+'：Master / FREE / PAID 同步與條件輸出',()=>{
 const frozen=JSON.stringify(m),f=free[i],p=paid[i];
 assert.equal(f.judgment_id,p.judgment_id);
 assert.deepEqual(m.patterns,p.chapters.find(c=>c.chapter_id==='patterns').sections.map(s=>s.pattern));
 assert.deepEqual(f.patterns,m.patterns.slice(0,2).map(p=>({pattern_id:p.pattern_id,title:p.title,description:p.description})));
 assert.deepEqual(f.elementProfile,p.elementProfile);
 assert.deepEqual(m.shared_conclusions.useful_elements,m.useful_elements);
 assert.equal(f.currentStage.major_luck.summary,m.shared_conclusions.current_luck_theme);
 assert.equal(p.chapters.find(c=>c.chapter_id==='current-luck').sections[0].summary,m.shared_conclusions.current_luck_theme);
 assert.equal(f.core.summary,m.free_snapshot.core.summary);
 for(const feature of f.selectedFeatures){const original=m.free_snapshot.allFeatures.find(x=>x.feature_id===feature.feature_id);assert.equal(feature.free_summary,original.free_summary);}
 for(const pattern of m.patterns){
  const e=m.evidence.find(e=>e.topic===pattern.pattern_id&&e.domain==='patterns');
  assert.deepEqual(e.actions,[pattern.advice]);assert.deepEqual(e.manifestations,[pattern.scenario]);assert.deepEqual(e.risks,[pattern.caution]);
  assert.equal(m.topics.find(t=>t.topic===pattern.pattern_id&&t.domain==='patterns').template_key,pattern.template_key);
  assert.ok(Object.values(pattern.owners).every(id=>id===pattern.pattern_id));
 }
 assert.equal(m.pattern_coverage.supported,m.pattern_coverage.candidates);assert.deepEqual(m.pattern_coverage.omitted,[]);
 const bindings=m.template_bindings.map(t=>t.template_key),text=JSON.stringify(p.chapters);
 const fire=!f.lifeStage.isMinor&&m.useful_elements.avoid==='fire';
 assert.equal(bindings.includes('network_fire_pressure_caution'),fire);assert.equal(text.includes(SHARED_TEMPLATES.network_fire_pressure_caution.text),fire);
 const income=m.free_snapshot.allFeatures.some(f=>f.template_key==='results_to_income_conversion');
 assert.equal(bindings.includes('results_to_income_conversion'),income);assert.equal(text.includes(SHARED_TEMPLATES.results_to_income_conversion.text),income);
 for(const c of m.classical_evidence){assert.ok(c.applicable_conditions.every(x=>matches(m.structure,x)));assert.ok(!c.exclusions.some(x=>matches(m.structure,x)));}
 for(const s of p.chapters.find(c=>c.chapter_id==='technical').sections.filter(s=>s.section_id.startsWith('classical-reference-')))assert.ok(m.classical_evidence.some(c=>s.section_id.endsWith(c.rule_id)&&c.effect==='explanation-only'));
 renderFree(m);renderPaidV2(m);assert.equal(JSON.stringify(m),frozen);
});
test('五張結構有差異，不固定同三個 pattern',()=>{
 assert.equal(new Set(masters.map(m=>m.deterministic_facts.dayPillar)).size,5);
 assert.ok(new Set(masters.map(m=>m.structure.strength)).size>=2);
 assert.equal(masters[1].useful_elements.secondary,'fire');
 assert.ok(masters.some(m=>m.useful_elements.primary!=='wood'));
 assert.ok(new Set(masters.map(m=>m.structure.wealthElement)).size>=3);
 assert.equal(new Set(masters.map(m=>m.patterns.map(p=>p.copy_key).join(','))).size,5);
});
test('兩個正式 template_key 的負向條件阻擋硬套',()=>{
 assert.throws(()=>registryCopy('network_fire_pressure_caution',{networkRuleApplies:true,isMinor:false,avoid:'water'}),/CONDITION_NOT_MET/);
 assert.throws(()=>registryCopy('network_fire_pressure_caution',{networkRuleApplies:false,isMinor:false,avoid:'fire'}),/CONDITION_NOT_MET/);
 assert.throws(()=>registryCopy('network_fire_pressure_caution',{networkRuleApplies:true,isMinor:true,avoid:'fire'}),/CONDITION_NOT_MET/);
 assert.throws(()=>registryCopy('results_to_income_conversion',{resultsToIncome:false}),/CONDITION_NOT_MET/);
});
test('年度去重適用任意年份與任何 section_id，不是 2030 特例',()=>{
 const repeated='若當年已有較大的財務或生活規劃，容易因資金、條件或時程需要重新調整。';
 for(const year of [2026,2027,2028,2029,2030,2031,2032,2044]){
  const s={section_id:'annual-'+year,summary:repeated,key_points:['財務：'+repeated+'先確認可動用的資源。','工作：'+repeated,'感情：今年此領域不是主要引動重點。'],life_manifestations:[],suggestions:[repeated+'把條件寫清楚。'],cautions:[repeated+'避免臨時承諾。']};
  const audit=deduplicateAnnualSections({sections:[s]});
  assert.equal(JSON.stringify(s).split(repeated).length-1,1);
  assert.ok(audit.some(a=>a.action==='remove-duplicate'));
  assert.ok(s.key_points.every(Boolean));assert.ok(s.suggestions[0].includes('把條件寫清楚'));
 }
});
test('高度相似但不同含義只標記，不刪除不同事件或跨年課題',()=>{
 const a='若當年已有較大的財務或生活規劃，容易因資金、條件或時程需要重新調整。';
 const b=a.replace('容易因','不會因');
 const s={section_id:'future-year',summary:a,key_points:['財務：'+b],life_manifestations:[],suggestions:[],cautions:[]};
 const audit=deduplicateAnnualSections({sections:[s]});
 assert.ok(audit.length);assert.ok(s.key_points[0].includes(b));assert.equal(audit[0].action,'retain-distinct-or-domain-status');
 const other=structuredClone(s);other.section_id='future-year-2';deduplicateAnnualSections({sections:[s,other]});assert.equal(s.summary,other.summary);
});
test('跨 pattern 借建議、Master 用神或大運不同都會阻擋',()=>{
 const bad=structuredClone(masters[0]);bad.snapshot.chapters.find(c=>c.chapter_id==='patterns').sections[0].suggestions=[bad.patterns[1].advice];
 assert.throws(()=>validateMaster(bad),/PATTERN/);
 const bad2=structuredClone(masters[0]);bad2.shared_conclusions.useful_elements.primary='fire';assert.throws(()=>validateMaster(bad2),/MASTER_USEFUL/);
 const bad3=structuredClone(masters[0]);bad3.shared_conclusions.current_luck_theme='另一份結論';assert.throws(()=>validateMaster(bad3),/MASTER_LUCK/);
});
test('舊 Master 重建一次後 FREE / PAID 共用；不更寫歷史命書',async()=>{
 const m=await getCompatibleMaster(seeds[0].deterministic_facts,seeds[0],{secret,asOfDate:'2026-10-01'});
 assert.equal(m.versions.fusion,'RULE-FUSION-2');assert.equal(renderFree(m).judgment_id,renderPaidV2(m).judgment_id);
 assert.equal((await getCompatibleMaster(m.deterministic_facts,m,{secret})).id,m.id);
});
test('本機資料庫：舊快照升級保存、FREE→兌換→再開啟為同一 Master',async()=>{
 const db=openLocalD1();migrateLocal(db,new URL('drizzle',root).pathname.replace(/^\/([A-Z]:)/,'$1'));
 const env={DB:db,REDEMPTION_PEPPER:secret,REDEMPTION_ADMIN_SECRET:'local-global-admin-only',JUDGMENT_CORE:'rule-fusion',AI_PROVIDER:'disabled'};
 const req=(path,body,headers={})=>new Request('http://localhost'+path,{method:body?'POST':'GET',headers:{origin:'http://localhost',...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
 try{
  const savedResponse=await handleCommerceApi(req('/api/charts',{chart:masters[0].deterministic_facts}),env);assert.equal(savedResponse.status,201);
  const saved=await savedResponse.json();
  await db.prepare('UPDATE chart_records SET chart_json=? WHERE id=?').bind(JSON.stringify({...seeds[0].deterministic_facts,_ruleFusionMaster:seeds[0]}),saved.chart.id).run();
  const fr=await handleCommerceApi(req('/api/chart-analysis',{}, {'x-chart-token':saved.token}),env);assert.equal(fr.status,200);const f=await fr.json();
  const row=await db.prepare('SELECT chart_json FROM chart_records WHERE id=?').bind(saved.chart.id).first();const stored=JSON.parse(row.chart_json)._ruleFusionMaster;
  assert.equal(stored.versions.fusion,'RULE-FUSION-2');assert.equal(stored.id,f.judgment_id);
  const issue=await handleCommerceApi(req('/api/admin/redemptions',{note:'本機全局驗證'}, {Authorization:'Bearer '+env.REDEMPTION_ADMIN_SECRET}),env);assert.equal(issue.status,201);const code=await issue.json();
  const rr=await handleCommerceApi(req('/api/redeem',{code:code.code,chartToken:saved.token}),env);assert.equal(rr.status,200);const r=await rr.json();assert.equal(r.report.judgment_id,f.judgment_id);
  const reopen=await handleCommerceApi(req('/api/report-session',null,{'x-report-token':r.token}),env);assert.equal(reopen.status,200);
  assert.deepEqual((await reopen.json()).report,r.report);
  const again=await handleCommerceApi(req('/api/redeem',{code:code.code,chartToken:saved.token}),env);assert.equal(again.status,400);
 }finally{db.sqlite.close();}
});
test('正式源碼沒有生日／report_id patch，也沒有年份去重判斷',async()=>{
 const files=['server/private-analysis.mjs','server/report-v2.mjs','server/report-v2-editorial.mjs','server/report-v21-rc-editorial.mjs','server/paid-report-release.mjs','server/commerce.mjs','server/rule-fusion/core.mjs','server/rule-fusion/templates.mjs','server/rule-fusion/template-registry.mjs','server/rule-fusion/renderer-mapping.mjs','server/rule-fusion/annual-dedup.mjs'];
 for(const file of files){const text=await readFile(new URL(file,root),'utf8');assert.ok(!/1994-05-24|ZY-C-VRV7YRK2K6HE/.test(text),file);}
 for(const file of ['core.mjs','annual-dedup.mjs'])assert.ok(!(await readFile(new URL(file,import.meta.url),'utf8')).includes('year-2030'));
});
test('基準命书已验收文字保持；仅通用去重可能减少同年度重复',async()=>{
 const before=JSON.parse(await readFile(new URL('docs/review/renderer-accepted/tainan-accepted.json',root),'utf8'));
 const after=projectReleasedReport(paid[0]);
 // Accepted prose and appendix remain exact; new metadata is not customer copy.
 assert.deepEqual(after.chapters,before.chapters);
});
await mkdir(new URL('docs/review/global-template-final/',root),{recursive:true});
for(const [i,m] of masters.entries())await writeFile(new URL('docs/review/global-template-final/S'+(i+1)+'.json',root),JSON.stringify({master:m,free:free[i],paid:paid[i]},null,2));
await writeFile(new URL('docs/review/global-template-final/RESULTS.json',root),JSON.stringify({deployed:false,registryCoverage:{supported:titles.length,total:titles.length},charts:masters.map(m=>({input:m.deterministic_facts.input,pillars:m.structure.pillars,useful:m.useful_elements,patterns:m.patterns.map(p=>({id:p.pattern_id,key:p.copy_key,title:p.title})),coverage:m.pattern_coverage,templateBindings:m.template_bindings.map(b=>b.template_key),classics:m.classical_evidence.filter(c=>c.effect==='explanation-only').map(c=>c.rule_id),annualDedup:m.renderer_audit.annual_dedup}))},null,2));
