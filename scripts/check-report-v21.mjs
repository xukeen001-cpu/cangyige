import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {generateReportV2} from '../server/report-v2.mjs';
const dir='docs/review/bazi-report-v2/v2.1';
await mkdir(dir,{recursive:true});
for(let i=1;i<=10;i++){
  const fixture=JSON.parse(await readFile(`docs/review/bazi-report-v2/samples/F${String(i).padStart(2,'0')}.json`,'utf8'));
  const report=generateReportV2(fixture.chart);
  assert(!/相同的重點仍適用|詳見|整體不是突然暴起/.test(JSON.stringify(report.chapters)));
  const years=report.chapters.find(c=>c.chapter_id==='years').sections;
  assert.equal(years.length,5);
  for(const s of years){assert(s.headline&&s.summary);assert.equal(s.key_points.length,3);assert.equal(s.suggestions.length,1);assert.equal(s.cautions.length,1);assert(s.current_luck_effect);}
  const actions=report.chapters.find(c=>c.chapter_id==='actions');
  assert.match(actions.headline,/\d{4}-\d{2}-\d{2} 到 \d{4}-\d{2}-\d{2}/);
  assert.equal(actions.sections.find(s=>s.section_id==='actions-keywords').key_points.length,3);
  assert.equal(actions.sections.filter(s=>s.section_id.startsWith('actions-period')).length,2);
  if(i===1){
    assert.deepEqual(years.map(s=>s.section_id),[2026,2027,2028,2029,2030].map(y=>'year-'+y));
    assert.match(report.chapters.find(c=>c.chapter_id==='current-luck').sections[0].summary,/穩定/);
    assert.match(report.chapters.find(c=>c.chapter_id==='next-luck').sections[0].summary,/不同/);
    await writeFile(`${dir}/TAINAN_V21.json`,JSON.stringify(report,null,2));
  }
}
console.log('V2.1: 10 existing fixtures passed independent annual sections, banned-phrase scan and rolling-window structure.');
