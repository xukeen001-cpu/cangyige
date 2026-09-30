import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { generateReportV2 } from '../server/report-v2.mjs';
import { analyzePaidChart, analyzePrivateChart } from '../server/private-analysis.mjs';
import { handleCommerceApi } from '../server/commerce.mjs';

const dir='docs/review/bazi-report-v2';
await mkdir(dir,{recursive:true});
// Use the previous turn's exact chart fixtures; do not regenerate birth samples.
const fixtures=await Promise.all(Array.from({length:10},(_,i)=>readFile(`${dir}/samples/F${String(i+1).padStart(2,'0')}.json`,'utf8').then(JSON.parse)));
const base=execFileSync('git',['show','cf969cc0a64d3cb8a0fc016abe1ceb59c3f2cd3a:server/private-analysis.mjs'],{encoding:'utf8'});
const rewritten=base.replace(/from "(\.\.?\/[^\"]+)"/g,(_,p)=>`from "${pathToFileURL(resolve('server',p)).href}"`);
const baseline=await import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'));
const comparison=[];const reports=[];
for(let i=0;i<fixtures.length;i++){
  const chart=fixtures[i].chart, before=JSON.stringify(chart);
  const report=generateReportV2(chart,chart.input.targetYear);
  const v1=analyzePaidChart(chart,chart.input.targetYear), old=baseline.analyzePaidChart(chart,chart.input.targetYear);
  assert.deepEqual(v1.chapters,old.chapters,'V1 must remain identical to live baseline');
  assert.equal(v1.formatVersion,old.formatVersion);
  assert.equal(before,JSON.stringify(chart));
  assert.deepEqual(report.elementProfile,analyzePrivateChart(chart,chart.input.targetYear).elementProfile);
  assert.equal(report.chapters.length,15);
  assert.equal(report.chapters.find(c=>c.chapter_id==='years').sections.length,5);
  assert.equal(report.chapters.find(c=>c.chapter_id==='actions').sections.find(s=>s.section_id==='actions-do').suggestions.length,3);
  assert.equal(report.chapters.find(c=>c.chapter_id==='actions').sections.find(s=>s.section_id==='actions-avoid').cautions.length,3);
  assert(!JSON.stringify(report.chapters).includes('undefined'));
  const id=`F${String(i+1).padStart(2,'0')}`;
  reports.push(report);
  comparison.push({id,dayMaster:chart.dayMaster,elements:report.elementProfile.elements.map(e=>`${e.label}${e.level}`).join(' '),primary:report.elementProfile.primary,core:report.chapters[3].sections[0].summary,work:report.chapters[5].sections[0].summary,money:report.chapters[4].sections[0].summary,relationship:report.chapters[6].sections[0].summary,current:report.chapters[7].sections[0].summary,year:report.chapters[9].sections[0].headline,duplicates:report.audit.duplicateSentences.length,gaps:report.gaps});
  await writeFile(`${dir}/samples/${id}.json`,JSON.stringify(report,null,2)+'\n');
}
assert(new Set(comparison.map(r=>r.work)).size>=4,'work is not sufficiently varied');
assert(new Set(comparison.map(r=>r.relationship)).size>=4,'relationships are not sufficiently varied');
const env={REDEMPTION_ADMIN_SECRET:'v2-local-verification-only'};
const request=(headers={},body={},method='POST')=>new Request('https://example.test/api/admin/report-v2',{method,headers:{'content-type':'application/json',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});
assert.equal((await handleCommerceApi(request(),env)).status,401);
assert.equal((await handleCommerceApi(request({'oai-authenticated-user-id':'not-bound'}),env)).status,401);
assert.equal((await handleCommerceApi(request({authorization:'Bearer '+env.REDEMPTION_ADMIN_SECRET,origin:'https://wrong.test'}),env)).status,403);
const response=await handleCommerceApi(request({authorization:'Bearer '+env.REDEMPTION_ADMIN_SECRET},{chart:fixtures[0].chart}),env);
assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
const payload=await response.json();assert.deepEqual(payload.v1.chapters,baseline.analyzePaidChart(fixtures[0].chart,2026).chapters);
const markdown=r=>['# 藏易閣 NT$399 個人八字命書 V2',`\n管理員驗收樣本｜${r.chart.input.birthDate} ${r.chart.input.birthTime} ${r.chart.input.birthLocation}｜${r.chart.yearPillar} ${r.chart.monthPillar} ${r.chart.dayPillar} ${r.chart.hourPillar}`,
  ...r.chapters.flatMap(c=>[`\n## ${c.number} ${c.title}\n`,...c.sections.flatMap(s=>[`\n### ${s.title}\n`,s.headline?`**${s.headline}**\n`:'',s.summary,s.current_luck_effect,s.year_effect,...s.key_points.map(x=>`- ${x}`),...s.life_manifestations.map(x=>`- 生活表現：${x}`),...s.suggestions.map(x=>`- 建議：${x}`),...s.cautions.map(x=>`- 留意：${x}`),...(s.related_readings||[]).map(x=>`- 相同的重點仍適用，詳見「${x.title}」。`),s.rule_basis.length?`\n<details><summary>解讀依據</summary>\n\n${s.rule_basis.join('\n\n')}\n\n</details>`:''])]),
  '\n本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。'].filter(Boolean).join('\n');
await writeFile(`${dir}/COMPLETE_V2_F01.md`,markdown(reports[0]));
await writeFile(`${dir}/REPRESENTATIVE_COMPARISON.json`,JSON.stringify(comparison,null,2));
const v1=analyzePaidChart(fixtures[0].chart,2026),v2=reports[0];
const pairs=[['五行／命局',v1.chapters.find(c=>c.number==='01').sections[3],v2.chapters[1].sections[0]],['目前大運',v1.chapters.find(c=>c.number==='03').sections.find(s=>s.badge==='目前大運'),v2.chapters[7].sections[0]],['2026 流年',v1.chapters.find(c=>c.number==='03').sections.find(s=>s.heading.startsWith('2026')),v2.chapters[9].sections[0]]];
await writeFile(`${dir}/BEFORE_AFTER.md`,'# V1／V2 實際輸出對照\n\n1994-05-24 08:35 臺南，男。相同正式判斷，僅改呈現與行動整理。\n'+pairs.map(([title,a,b])=>`\n## ${title}\n\n### Before\n\n${a.body}\n${(a.bullets||[]).map(x=>'- '+x).join('\n')}\n\n### After\n\n${b.headline}\n${b.summary}\n${[...b.key_points,...b.suggestions,...b.cautions].map(x=>'- '+x).join('\n')}`).join('\n'));
console.log(JSON.stringify({samples:10,V1BaselineIdentical:true,elementProfilesIdentical:true,adminAuthChecks:'passed',variety:Object.fromEntries(['elements','core','work','money','relationship','current','year'].map(k=>[k,new Set(comparison.map(x=>x[k])).size])),duplicates:comparison.map(x=>({id:x.id,count:x.duplicates}))},null,2));
