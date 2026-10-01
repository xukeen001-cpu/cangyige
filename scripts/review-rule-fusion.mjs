import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {getMasterJudgment,renderFree,renderPaidV2,fusionMetrics} from '../server/rule-fusion/core.mjs';
import {projectReleasedReport} from '../server/paid-report-release.mjs';
import {CLASSICAL_RULES,CLASSICAL_RULE_SCHEMA} from '../server/rule-fusion/classics.mjs';
import {MASTER_JUDGMENT_SCHEMA} from '../server/rule-fusion/schema.mjs';
const directory=resolve('docs/review/rule-fusion-zero-api');
await mkdir(directory,{recursive:true});
await mkdir('tmp/rule-fusion',{recursive:true});
await build({entryPoints:['src/lib/bazi/engine.ts'],outfile:'tmp/rule-fusion/engine.mjs',bundle:true,platform:'node',format:'esm'});
const {calculateBazi}=await import('../tmp/rule-fusion/engine.mjs');
const base={birthLocation:'臺灣臺南市',latitude:22.9999,longitude:120.2056,timezone:'Asia/Taipei',useTrueSolarTime:true,targetYear:2026,coordinateSource:'city-center'};
const inputs=[
  {...base,birthDate:'1994-05-24',birthTime:'08:35',gender:'male'},
  {...base,birthDate:'1993-01-11',birthTime:'17:22',gender:'female'},
];
for(const n of ['F03','F06','F09'])inputs.push(JSON.parse(await readFile('docs/review/bazi-report-v2/samples/'+n+'.json','utf8')).chart.input);
const samples=[];
const originalFetch=globalThis.fetch;
let attempts=0;
globalThis.fetch=()=>{attempts++;throw new Error('NETWORK_FORBIDDEN_IN_ZERO_API_TEST');};
try{
 for(let index=0;index<inputs.length;index++){
  const id='S'+(index+1),chart=calculateBazi(inputs[index]);
  const master=await getMasterJudgment(chart,{secret:'local-review-not-production-secret'});
  const free=renderFree(master),paid=renderPaidV2(master),release=projectReleasedReport(paid);
  await writeFile(resolve(directory,id+'-judgment.json'),JSON.stringify(master,null,2));
  await writeFile(resolve(directory,id+'-free.json'),JSON.stringify(free,null,2));
  await writeFile(resolve(directory,id+'-paid.json'),JSON.stringify(release,null,2));
  const freeText='# '+id+' 免費解讀\n\n'+free.core.summary+'\n\n'+free.selectedFeatures.map(f=>'## '+f.display_name+'\n\n'+f.free_summary).join('\n\n')+'\n\n'+free.domainSummaries.map(s=>'## '+s.title+'\n\n'+s.summary).join('\n\n')+'\n\n## 目前大運\n\n'+free.currentStage.major_luck?.summary+'\n\n## 今年\n\n'+free.currentStage.overall;
  const paidText='# '+id+' NT$399 完整命書\n\n'+release.chapters.map(c=>'## '+c.number+' '+c.title+'\n\n'+(c.lead||'')+'\n\n'+c.sections.map(s=>'### '+s.heading+'\n\n'+s.body+'\n\n'+s.bullets.map(x=>'- '+x).join('\n')).join('\n\n')).join('\n\n');
  await writeFile(resolve(directory,id+'-free.md'),freeText);
  await writeFile(resolve(directory,id+'-paid.md'),paidText);
  await writeFile(resolve(directory,id+'-duplicate-qa.json'),JSON.stringify(paid.fusion_audit,null,2));
  samples.push({id,input:chart.input,pillars:[chart.yearPillar,chart.monthPillar,chart.dayPillar,chart.hourPillar],strength:master.structure.strength,dominant:master.structure.dominantElement,useful:master.useful_elements,judgment_id:master.id,chapters:release.chapters.length,years:paid.chapters.find(c=>c.chapter_id==='years').sections.map(s=>s.section_id),classics:master.classical_evidence.map(c=>c.rule_id),duplicates:paid.fusion_audit.duplicates.duplicates.length,unresolved:paid.fusion_audit.unresolved.length,gaps:master.gaps});
 }
}finally{globalThis.fetch=originalFetch;}
await writeFile(resolve(directory,'classical-rules.json'),JSON.stringify(CLASSICAL_RULES,null,2));
await writeFile(resolve(directory,'master.schema.json'),JSON.stringify(MASTER_JUDGMENT_SCHEMA,null,2));
await writeFile(resolve(directory,'classical-rule.schema.json'),JSON.stringify(CLASSICAL_RULE_SCHEMA,null,2));
await writeFile(resolve(directory,'summary.json'),JSON.stringify({samples,AI_PROVIDER:'disabled',apiKeysRequired:false,networkAttempts:attempts,metrics:fusionMetrics,deployed:false},null,2));
console.log(JSON.stringify({directory,samples:samples.map(s=>({id:s.id,pillars:s.pillars,strength:s.strength,useful:s.useful,duplicates:s.duplicates,unresolved:s.unresolved})),networkAttempts:attempts}));
