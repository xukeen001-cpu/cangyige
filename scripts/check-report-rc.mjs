import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {generateReportV2} from '../server/report-v2.mjs';
const directory='docs/review/bazi-report-v2/rc';
await mkdir(directory,{recursive:true});
const body=s=>[s.headline,s.summary,...s.key_points,...s.life_manifestations,...s.suggestions,...s.cautions];
const scan=sections=>{
  const rows=sections.flatMap(s=>body(s).flatMap(p=>p.split(/(?<=[。！？])/u)).map(text=>({id:s.section_id,text:text.trim()}))).filter(x=>x.text.length>22&&!x.text.includes('今年此領域不是主要引動重點'));
  const pairs=[];
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
    if(rows[i].id===rows[j].id)continue;
    const grams=t=>{const clean=t.replace(/[\p{P}\p{N}\s]/gu,'');return new Set(Array.from(clean).slice(1).map((_,i)=>clean.slice(i,i+2)));};
    const a=grams(rows[i].text),b=grams(rows[j].text),common=[...a].filter(x=>b.has(x)).length;
    const similarity=2*common/(a.size+b.size);
    if(similarity>=0.72)pairs.push({...rows[i],other:rows[j],similarity});
  }
  return pairs;
};
for(let i=1;i<=10;i++){
  const old=JSON.parse(await readFile(`docs/review/bazi-report-v2/samples/F${String(i).padStart(2,'0')}.json`,'utf8'));
  const next=generateReportV2(old.chart);
  assert.deepEqual(next.elementProfile,old.elementProfile);
  for(const c of next.chapters){
    const before=old.chapters.find(x=>x.chapter_id===c.chapter_id);
    if(!['years','actions'].includes(c.chapter_id))assert.deepEqual(c,before);
    for(const s of c.sections)assert.deepEqual(s.rule_basis,before.sections.find(x=>x.section_id===s.section_id).rule_basis);
  }
  if(i===1){
    const years=next.chapters.find(c=>c.chapter_id==='years').sections;
    const before=old.chapters.find(c=>c.chapter_id==='years').sections;
    assert.equal(new Set(years.map(s=>s.headline)).size,5);
    for(const s of years){assert.equal(s.key_points.length,3);assert(s.suggestions.length&&s.cautions.length);}
    const paragraphs=years.flatMap(body).join('\n');
    for(const text of ['大運長期基礎仍有支撐','顧慮和準備工作增加，容易卡在流程','合作分帳、人情支出和同業競爭一起增加'])assert(!paragraphs.includes(text));
    const periods=next.chapters.find(c=>c.chapter_id==='actions').sections.filter(s=>s.section_id.startsWith('actions-period'));
    assert.notEqual(periods[0].suggestions[0],periods[1].suggestions[0]);
    assert.match(periods[0].suggestions[0],/核准/);assert.match(periods[1].suggestions[0],/合約/);
    const after=scan(years);assert.equal(after.length,0,'Unreviewed highly similar annual body sentences');
    await writeFile(`${directory}/RC_QA.json`,JSON.stringify({samples:10,unchangedProtectedChapters:true,evidenceUnchanged:true,before:scan(before),after,distinctAnnualThemes:years.map(s=>s.headline),periodActions:periods.map(s=>s.suggestions)},null,2));
    await writeFile(`${directory}/TAINAN_RC.json`,JSON.stringify(next,null,2));
  }
}
console.log('RC passed: 10 fixtures, protected chapters and appendix evidence unchanged; five independent themes; cross-year similarity scan passed.');
