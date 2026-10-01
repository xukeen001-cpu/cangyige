import assert from 'node:assert/strict';
import {randomInt} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {calculateBazi} from '../tmp/rule-fusion/engine.mjs';
import {paidReportSource} from '../server/private-analysis.mjs';
import {getMasterJudgment,renderPaidV2,renderFree} from '../server/rule-fusion/core.mjs';
import {generateReportV2} from '../server/report-v2.mjs';
const fire='合作時真正要留意的，不是某一種生肖，而是會把火的壓力放大的人。對方可以行動快、有表達力、能帶動執行，但若長期只催促、只控制，或讓你持續消耗，就不適合深度合作。';
const income='完成一件能交付、能被看見的成果時，投入才更容易轉化成實際收入。';
const directory='docs/review/shared-copy-source';await mkdir(directory,{recursive:true});
const original=JSON.parse(await readFile('docs/review/rule-fusion-zero-api/S1-judgment.json','utf8')).deterministic_facts;
const charts=[original],generated=[];
// Random adult charts, not edited Judgment fixtures. Cover an additional fire
// case and a non-fire case, plus a non-triggered income feature.
let hasFire=false,hasOther=false,hasNonIncome=false;
for(let attempt=0;attempt<80&&(!hasFire||!hasOther||!hasNonIncome||generated.length<2);attempt++){
 const pad=n=>String(n).padStart(2,'0');
 const input={...original.input,birthDate:`${randomInt(1970,2005)}-${pad(randomInt(1,13))}-${pad(randomInt(1,29))}`,birthTime:`${pad(randomInt(0,24))}:${pad(randomInt(0,60))}`,gender:randomInt(0,2)?'male':'female'};
 const chart=calculateBazi(input),source=paidReportSource(chart,2026);
 const isFire=source.free.elementProfile.avoid==='fire',isIncome=source.free.allFeatures.some(f=>f.display_name==='收入與實際成果綁得很緊');
 if((isFire&&!hasFire)||(!isFire&&!hasOther)||(!isIncome&&!hasNonIncome)||generated.length<2){generated.push(chart);hasFire||=isFire;hasOther||=!isFire;hasNonIncome||=!isIncome;}
}
assert.ok(hasFire&&hasOther&&hasNonIncome&&generated.length>=2);charts.push(...generated);
const results=[];
for(const [index,chart] of charts.entries()){
 const source=paidReportSource(chart,2026),master=await getMasterJudgment(chart,{secret:'local-random-template-source-review'}),free=renderFree(master),paid=renderPaidV2(master),formal=generateReportV2(chart,2026,source);
 const incomeFeature=source.free.allFeatures.find(f=>f.display_name==='收入與實際成果綁得很緊');
 const life=source.v1.chapters.find(c=>c.number==='04').sections.find(s=>s.heading==='黃金人脈與五行互補');
 const fireApplies=source.free.elementProfile.avoid==='fire'&&!source.free.lifeStage.isMinor;
 assert.equal(life?.bullets.includes(fire)||false,fireApplies);
 assert.equal(JSON.stringify(paid.chapters).includes(fire),fireApplies);
 assert.equal(JSON.stringify(formal.chapters).includes(fire),fireApplies);
 assert.equal(JSON.stringify(source.free.allFeatures).includes(income),!!incomeFeature);
 assert.equal(JSON.stringify(paid.chapters).includes(income),!!incomeFeature);
 assert.equal(JSON.stringify(formal.chapters).includes(income),!!incomeFeature);
 assert.ok(!JSON.stringify({source,paid,formal}).includes('收入自然會跟上'));
 const selected=free.selectedFeatures.find(f=>f.display_name==='收入與實際成果綁得很緊');
 if(selected)assert.ok(selected.free_summary.includes(income));
 if(incomeFeature){assert.ok(master.free_snapshot.allFeatures.find(f=>f.feature_id===incomeFeature.feature_id).strength_summary===income);}
 assert.equal(free.judgment_id,paid.judgment_id);
 const result={id:index===0?'TAINAN':'RANDOM-'+index,input:chart.input,pillars:[chart.yearPillar,chart.monthPillar,chart.dayPillar,chart.hourPillar],avoid:source.free.elementProfile.avoid,fireApplies,incomeApplies:!!incomeFeature,freeIncome:incomeFeature?.free_summary||null,freeSelectedIncome:!!selected,paidIncome:!!incomeFeature,peopleCopy:life?.bullets[0]||null,sameJudgment:true,passed:true};
 results.push(result);await writeFile(directory+'/'+result.id+'.json',JSON.stringify({result,free,paid,formal},null,2));
}
// Check actual producer source: source branches, no birth-date case patch.
const producer=await readFile('server/private-analysis.mjs','utf8'),renderer=await readFile('server/rule-fusion/core.mjs','utf8');
assert.ok(producer.includes("useful.avoid === 'fire' ?"));assert.ok(!renderer.includes('approvedCopy'));assert.ok(!renderer.includes(fire));assert.ok(!renderer.includes(income));
assert.ok(!producer.includes('1994-05-24'));
await writeFile(directory+'/results.json',JSON.stringify({passed:true,randomAdditionalCharts:generated.length,conditionsCovered:{fire:hasFire,nonFire:hasOther,incomeNotTriggered:hasNonIncome},sources:{people:'private-analysis.mjs:paidLifestyleSections / adult + useful.avoid=fire',income:'private-analysis.mjs:命局金錢 feature / 收入與實際成果綁得很緊'},results,deployed:false},null,2));
console.log(JSON.stringify({passed:true,randomAdditionalCharts:generated.length,results:results.map(({id,input,avoid,fireApplies,incomeApplies})=>({id,input,avoid,fireApplies,incomeApplies}))}));
