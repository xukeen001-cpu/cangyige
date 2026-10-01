import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {JudgmentCore} from '../server/ai-core/core.mjs';
import {MemoryCache} from '../server/ai-core/cache.mjs';
import {createMockProvider} from '../server/ai-core/providers.mjs';
import {AI_OUTPUT_SCHEMA,MASTER_SCHEMA,CLASSICAL_SCHEMA} from '../server/ai-core/contracts.mjs';
const directory=resolve('tmp/ai-core-review');await mkdir(directory,{recursive:true});
const provider=createMockProvider();const cache=new MemoryCache();
const core=new JudgmentCore({provider,cache,cacheSecret:'development-demo-only-not-a-production-key',authorizePaid:async({authorization})=>authorization==='local-demo-only'});
const samples=[];
for(let i=1;i<=10;i++){
 const fixture=`F${String(i).padStart(2,'0')}`;const chart=JSON.parse(await readFile(`docs/review/bazi-report-v2/samples/${fixture}.json`,'utf8')).chart;
 const input={chart,scope:'local-fixtures-only'};const judgment=await core.generate(input);
 const saved={scope:input.scope,judgmentId:judgment.id};
 const free=await core.free(saved,{allowPreview:true});const paid=await core.paid(saved,'local-demo-only',{allowPreview:true});
 await writeFile(resolve(directory,fixture+'.json'),JSON.stringify({mode:'MOCK — NOT LIVE AI',judgment,free,paid},null,2));
 samples.push({fixture,status:judgment.status,judgment_id:judgment.id,free:free.domains,paidChapters:paid.chapters.length,gaps:judgment.gaps});
}
for(const [name,schema] of Object.entries({ai_output:AI_OUTPUT_SCHEMA,master_judgment:MASTER_SCHEMA,classical_evidence:CLASSICAL_SCHEMA}))await writeFile(resolve(directory,name+'.schema.json'),JSON.stringify(schema,null,2));
const summary={samples:samples.length,modelCalls:provider.calls,paidNetworkCalls:0,productionChanged:false,results:samples};
await writeFile(resolve(directory,'summary.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify({directory,samples:10,mockCalls:provider.calls,paidNetworkCalls:0}));
