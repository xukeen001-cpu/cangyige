import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {getMasterJudgment,renderFree,renderPaidV2,clearFusionCache,fusionMetrics,validateMaster,fuseRuleEvidence,cleanChart} from './core.mjs';
import {CLASSICAL_RULES,retrieveClassics,validateClassics,matches} from './classics.mjs';
import {CopyContext,TEMPLATES,CLAIM_VARIANTS,similarity,SLOT_TYPES} from './templates.mjs';
import {rendererQA,GENERIC_PREFIX} from './renderer-mapping.mjs';
import {enhanceForMember} from './enhancement.mjs';
import {generateReleasedReport} from '../paid-report-release.mjs';
import {handleCommerceApi} from '../commerce.mjs';
import {openLocalD1,migrateLocal} from '../local-d1.mjs';
const dir=new URL('../../docs/review/rule-fusion-zero-api/',import.meta.url);
const seeds=await Promise.all([1,2,3,4,5].map(n=>readFile(new URL('S'+n+'-judgment.json',dir),'utf8').then(JSON.parse)));
const masters=await Promise.all(seeds.map(m=>getMasterJudgment(m.deterministic_facts,{secret:'local-checks-fusion-only',asOfDate:'2026-10-01'})));
const chart=masters[0].deterministic_facts,secret='local-checks-fusion-only';
test('A 固定臺南命例精確，不能由模板修補',()=>{
 assert.deepEqual([chart.yearPillar,chart.monthPillar,chart.dayPillar,chart.hourPillar],['甲戌','己巳','庚戌','庚辰']);
 assert.match(chart.trueSolarTime,/08:39:/);assert.equal(chart.luckStartDate,'1998-09-10');
 assert.deepEqual(chart.majorLuckCycles.slice(0,8).map(c=>c.pillar),['庚午','辛未','壬申','癸酉','甲戌','乙亥','丙子','丁丑']);
});
test('B 使用指定女命出生資料，而非 A 換性別',()=>{assert.equal(masters[1].deterministic_facts.input.birthDate,'1993-01-11');assert.equal(masters[1].deterministic_facts.input.birthTime,'17:22');assert.equal(masters[1].deterministic_facts.input.gender,'female');});
test('五盤結構与喜忌有區分',()=>{assert.equal(new Set(masters.map(m=>m.deterministic_facts.dayPillar)).size,5);assert.ok(new Set(masters.map(m=>m.structure.strength)).size>=2);assert.ok(new Set(masters.map(m=>JSON.stringify(m.useful_elements))).size>=3);});
test('六書來源欄位完整，待核資料不觸發',()=>{assert.equal(validateClassics().length,6);const pending={...CLASSICAL_RULES[1],review_status:'pending-edition'};assert.equal(retrieveClassics(masters[0].structure,[pending]).length,0);assert.ok(retrieveClassics(masters[0].structure).some(c=>c.rule_id==='CL-YHZP-LUCK-01'));});
test('古籍必須所有條件符合，排除條件優先',()=>{const facts=masters[0].structure;assert.ok(retrieveClassics(facts).some(c=>c.rule_id==='CL-SMT-RESOURCE-01'));assert.ok(!retrieveClassics({...facts,thickResource:false}).some(c=>c.rule_id==='CL-SMT-RESOURCE-01'));assert.equal(retrieveClassics({...facts,unsupportedStructure:true}).length,0);assert.equal(matches({}, {path:'missing',op:'eq',value:null}),false);});
test('語境衝突不覆蓋木水喜忌',()=>{assert.deepEqual(masters[0].useful_elements,{primary:'wood',secondary:'water',avoid:'fire'});const t=masters[0].topics.find(t=>t.domain==='useful');assert.equal(t.resolution,'own-rule-retained-review-required');assert.ok(t.conflicting_factors.length);});
test('任意衝突保留原結論與可追查紀錄',()=>{const e=masters[0].evidence[0],c={...CLASSICAL_RULES[0],domain:[e.domain],relation:'conflicts'};const t=fuseRuleEvidence([e],[c])[0];assert.equal(t.main_conclusion,e.main_conclusion);assert.equal(t.confidence,'low');assert.equal(t.conflicting_factors.length,1);});
test('FREE 白名單沒有私人原文與完整流年',()=>{const f=renderFree(masters[0]),text=JSON.stringify(f);for(const key of ['original_text','allowed_claims','classical_evidence','source_refs','rule_basis','year-2030'])assert.ok(!text.includes(key));assert.ok(f.selectedFeatures.length<=3);assert.equal(f.domainSummaries.length,3);});
test('FREE / PAID 五行與同一 Judgment 完全一致',()=>{for(const m of masters){assert.equal(renderFree(m).judgment_id,renderPaidV2(m).judgment_id);assert.deepEqual(renderFree(m).elementProfile,renderPaidV2(m).elementProfile);assert.equal(renderPaidV2(m).chapters.length,15);}});
test('所有五年皆可獨立閱讀且三模式與12月存在',()=>{for(const m of masters){const r=renderPaidV2(m),years=r.chapters.find(c=>c.chapter_id==='years').sections;assert.deepEqual(years.map(s=>s.section_id),['year-2026','year-2027','year-2028','year-2029','year-2030']);for(const s of years){assert.ok(s.summary.length>20);assert.ok(s.key_points.length>=3);assert.ok(s.suggestions.length);assert.ok(s.cautions.length);}assert.ok(r.chapters.find(c=>c.chapter_id==='patterns').sections.length>=3);assert.ok(r.chapters.find(c=>c.chapter_id==='actions').sections.some(s=>s.section_id.startsWith('actions-period')));}});
test('模板不包裝前綴，完整句法變體僅用於已重複敘述',()=>{for(const xs of Object.values(TEMPLATES))for(const x of xs)assert.ok(!GENERIC_PREFIX.test(x));for(const xs of CLAIM_VARIANTS)assert.ok(new Set(xs).size>=3);});
test('九種 Slot 分開；非 NARRATIVE 原句逐字保留',()=>{
 const ctx=new CopyContext(2),text=CLAIM_VARIANTS[0][0];
 for(const type of Object.keys(SLOT_TYPES).filter(x=>x!=='NARRATIVE'))for(let n=0;n<3;n++)assert.equal(ctx.slot(type,text,'scope'),text);
 assert.equal(ctx.slot('NARRATIVE',text,'one'),text);assert.notEqual(ctx.slot('NARRATIVE',text,'two'),text);
 assert.throws(()=>ctx.slot('OTHER','text','scope'),/UNKNOWN_SLOT/);
});
test('日期、附錄、五行、喜用不被包裝；全文無通用前綴與雙重標籤',()=>{
 for(const m of masters){const r=renderPaidV2(m);assert.ok(r.fusion_audit.languageQA.passed);assert.ok(!GENERIC_PREFIX.test(JSON.stringify(r.chapters)));
 for(const id of ['elements','useful','luck-table','technical','tradition']){
 const before=m.snapshot.chapters.find(c=>c.chapter_id===id),after=r.chapters.find(c=>c.chapter_id===id);
 for(const s of before.sections){const actual=after.sections.find(a=>a.section_id===s.section_id);assert.equal(actual.summary,s.summary);assert.deepEqual(actual.key_points,s.key_points);assert.deepEqual(actual.rule_basis,s.rule_basis);}
 }
 }
});
test('臺南三模式獨立映射，主見不可借用準備情境',()=>{
 const r=renderPaidV2(masters[0]),p=r.chapters.find(c=>c.chapter_id==='patterns').sections;
 assert.deepEqual(p.map(s=>s.pattern.copy_key),['strong-opinion','extended-preparation','results-to-income']);
 assert.ok(!/找資料|反覆確認|等待.*方法/.test(p[0].life_manifestations.join('')));
 assert.match(p[0].suggestions[0],/不能退讓.*可以調整/);
 assert.match(p[1].suggestions[0],/試行日期/);assert.match(p[2].suggestions[0],/收款/);
 const bad=structuredClone(r);bad.chapters.find(c=>c.chapter_id==='patterns').sections[0].pattern.owners.advice=p[1].section_id;
 assert.ok(rendererQA(bad).errors.some(e=>e.startsWith('PATTERN_OWNER_MISMATCH')));
});
test('QA 攔截日期前綴與雙重標籤',()=>{const r=renderPaidV2(masters[0]);r.chapters[0].sections[0].renderer_slots.push({type:'DATE',value:'把重點放在這裡：1998-09-10—2008-09-09'},{type:'CAUTION',value:'留意：可能的壞處：節奏放慢。'});assert.equal(rendererQA(r).passed,false);});
test('已用同義句會換句，無替代必須揭露',()=>{const ctx=new CopyContext(),s=CLAIM_VARIANTS[0][0];assert.notEqual(ctx.select(s,'2026'),ctx.select(s,'2027'));const text='一個没有核對過任何替代表達的相同具體結論。';ctx.select(text,'A');ctx.select(text,'B');assert.ok(ctx.unresolved.length);assert.equal(similarity(text,text),1);});
test('模型與 fetch 禁用仍完整生成，併發只建一次',async()=>{clearFusionCache();const before=fusionMetrics.generations,fetch=globalThis.fetch;globalThis.fetch=()=>{throw new Error('NETWORK_FORBIDDEN');};try{const [a,b]=await Promise.all([getMasterJudgment(chart,{secret}),getMasterJudgment(chart,{secret})]);assert.equal(a.id,b.id);assert.equal(fusionMetrics.generations-before,1);assert.equal(a.metrics.modelCalls,0);assert.equal((await generateReleasedReport(chart,{JUDGMENT_CORE:'rule-fusion',REDEMPTION_PEPPER:secret,AI_PROVIDER:'disabled'})).formatVersion,'V2.1');}finally{globalThis.fetch=fetch;}});
test('命盤與快照不被 renderer 改寫',()=>{const before=JSON.stringify(masters[0]);renderPaidV2(masters[0]);renderFree(masters[0]);assert.equal(JSON.stringify(masters[0]),before);assert.ok(!cleanChart({...chart,_ruleFusionMaster:{forged:true}})._ruleFusionMaster);});
test('未知證據與保證事件會阻擋',()=>{const m=structuredClone(masters[0]);m.topics[0].matched_zangyige_rules=['FAKE'];assert.throws(()=>validateMaster(m),/UNKNOWN_EVIDENCE/);m.topics[0].matched_zangyige_rules=[m.evidence[0].evidence_id];m.topics[0].allowed_claims.push('一定結婚');assert.throws(()=>validateMaster(m),/UNSAFE_CERTAINTY/);});
test('未来会员增强关闭默认不调用 provider',async()=>{let calls=0;const r=await enhanceForMember(masters[0],{provider:{generate(){calls++;}}});assert.equal(r.status,'disabled');assert.equal(calls,0);await assert.rejects(enhanceForMember(masters[0],{enabled:true}),/MEMBERSHIP_AUTHORIZATION/);});
test('既有 V1 回滾仍可生成',()=>{const r=generateReleasedReport(chart,{PAID_REPORT_EDITION:'V1'});assert.ok(r.chapters.length);assert.ok(!r.judgment_id);});
test('伺服器保存快照，免費重讀與兌換使用同一份',async()=>{
 const db=openLocalD1();migrateLocal(db,new URL('../../drizzle',import.meta.url).pathname.replace(/^\/([A-Z]:)/,'$1'));
 const env={DB:db,REDEMPTION_PEPPER:secret,JUDGMENT_CORE:'rule-fusion',AI_PROVIDER:'disabled'};
 const request=(path,body,headers={})=>new Request('http://localhost'+path,{method:'POST',headers:{origin:'http://localhost','Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 const response=await handleCommerceApi(request('/api/charts',{chart:{...chart,_ruleFusionMaster:{forged:true}}}),env);assert.equal(response.status,201);
 const saved=await response.json(),stored=await db.prepare('SELECT chart_json FROM chart_records WHERE id=?').bind(saved.chart.id).first();
 const snapshot=JSON.parse(stored.chart_json)._ruleFusionMaster;assert.equal(snapshot.schema_version,'RULE-MASTER-1');
 clearFusionCache();
 const free=await handleCommerceApi(request('/api/chart-analysis',{}, {'x-chart-token':saved.token}),env);assert.equal(free.status,200);assert.equal((await free.json()).judgment_id,snapshot.id);
 const denied=await handleCommerceApi(request('/api/chart-analysis',{}, {'x-chart-token':'wrong-token'}),env);assert.equal(denied.status,401);
 // Browser/manual equivalent redemption is exercised separately with an issued local code.
 db.sqlite.close();
});
