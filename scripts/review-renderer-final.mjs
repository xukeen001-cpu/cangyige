import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {renderPaidV2} from '../server/rule-fusion/core.mjs';
import {projectReleasedReport} from '../server/paid-report-release.mjs';
const directory='docs/review/renderer-final';await mkdir(directory,{recursive:true});
const master=JSON.parse(await readFile('docs/review/rule-fusion-zero-api/S1-judgment.json','utf8'));
const before=JSON.parse(await readFile('docs/review/renderer-language-fix/tainan-fixed.json','utf8'));
const frozen=JSON.stringify(master),report=renderPaidV2(master),after=projectReleasedReport(report);
assert.equal(JSON.stringify(master),frozen);
const oldOpening='這張命盤的支持力量已較集中，重點不只是再增加準備，而是讓已有能力實際發揮。';
const newOpening='對你來說，現在真正重要的不是繼續準備更多，而是把已經具備的能力做成實際成果。';
const repeated='若當年已有較大的財務或生活規劃，容易因資金、條件或時程需要重新調整。';
const expected=structuredClone(before.chapters);
expected.find(c=>c.number==='01').sections[0].body=expected.find(c=>c.number==='01').sections[0].body.replace(oldOpening,newOpening);
const year=expected.find(c=>c.number==='10').sections.find(s=>s.heading.startsWith('2030'));
year.bullets=year.bullets.map(t=>t.startsWith('財務：')?t.replace(' '+repeated,'').replace(repeated,''):t);
for(const c of expected){
 const actual=after.chapters.find(x=>x.number===c.number);
 if(c.number==='B'){
  // Only the reference block may be reformatted; every other appendix stays exact.
  assert.deepEqual(actual.sections.filter(s=>!s.heading.startsWith('【')&&s.heading!=='古籍參考'),c.sections.filter(s=>s.heading!=='古籍參考'));
  const refs=actual.sections.filter(s=>s.heading.startsWith('【'));
  assert.equal(refs.length,2);
  for(const s of refs)for(const label of ['【原文】','【藏易閣解讀】','【適用條件】'])assert.ok(s.body.includes(label));
 }else assert.deepEqual(actual,c);
}
assert.equal((JSON.stringify(after.chapters.find(c=>c.number==='10').sections.find(s=>s.heading.startsWith('2030'))).match(new RegExp(repeated,'g'))||[]).length,1);
assert.ok(!JSON.stringify(after).includes(oldOpening));
await writeFile(directory+'/tainan-final.json',JSON.stringify(after,null,2));
await writeFile(directory+'/tainan-final.md',after.chapters.map(c=>'## '+c.number+' '+c.title+'\n\n'+c.sections.map(s=>'### '+s.heading+'\n\n'+s.body+'\n\n'+s.bullets.map(t=>'- '+t).join('\n')).join('\n\n')).join('\n\n'));
const qa={passed:true,changesOnly:['首頁一句替換','2030 財務段去重','古籍參考四欄拆分'],judgmentUnchanged:true,otherSectionsExact:true,languageQA:report.fusion_audit.languageQA,deployed:false};
await writeFile(directory+'/final-scope-qa.json',JSON.stringify(qa,null,2));console.log(JSON.stringify(qa));
