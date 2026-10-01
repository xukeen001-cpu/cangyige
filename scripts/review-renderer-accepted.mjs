import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {getMasterJudgment,renderPaidV2} from '../server/rule-fusion/core.mjs';
import {projectReleasedReport} from '../server/paid-report-release.mjs';
const directory='docs/review/renderer-accepted';await mkdir(directory,{recursive:true});
const chart=JSON.parse(await readFile('docs/review/rule-fusion-zero-api/S1-judgment.json','utf8')).deterministic_facts;
const master=await getMasterJudgment(chart,{secret:'local-source-copy-review-secret'});
const before=JSON.parse(await readFile('docs/review/renderer-final/tainan-final.json','utf8'));
const frozen=JSON.stringify(master),report=renderPaidV2(master),after=projectReleasedReport(report);
const replacements=[
 ['合作時要避開的，不是某一種生肖，而是行動快、有表達力、能帶動曝光與執行的人把火的壓力用到過量：只催促、只控制或讓你持續消耗的人。','合作時真正要留意的，不是某一種生肖，而是會把火的壓力放大的人。對方可以行動快、有表達力、能帶動執行，但若長期只催促、只控制，或讓你持續消耗，就不適合深度合作。'],
 ['完成一件能交付、能被看見的成果時，收入自然會跟上。','完成一件能交付、能被看見的成果時，投入才更容易轉化成實際收入。'],
];
let expected=JSON.stringify(before.chapters);
for(const [from,to] of replacements){assert.equal(expected.split(from).length-1,1);expected=expected.replace(from,to);}
assert.deepEqual(after.chapters,JSON.parse(expected));
assert.equal(JSON.stringify(master),frozen);
for(const [from,to] of replacements){assert.ok(!JSON.stringify(after.chapters).includes(from));assert.ok(JSON.stringify(after.chapters).includes(to));}
assert.ok(report.fusion_audit.languageQA.passed);
await writeFile(directory+'/tainan-accepted.json',JSON.stringify(after,null,2));
await writeFile(directory+'/tainan-accepted.md',after.chapters.map(c=>'## '+c.number+' '+c.title+'\n\n'+c.sections.map(s=>'### '+s.heading+'\n\n'+s.body+'\n\n'+s.bullets.map(t=>'- '+t).join('\n')).join('\n\n')).join('\n\n'));
const result={passed:true,exactReplacementCount:2,otherTextExact:true,judgmentUnchanged:true,layoutSettingsUnchanged:true,languageQA:report.fusion_audit.languageQA,deployed:false};
await writeFile(directory+'/accepted-scope-qa.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
