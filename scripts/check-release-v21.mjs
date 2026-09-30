import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {handleCommerceApi} from '../server/commerce.mjs';
import {openLocalD1,migrateLocal} from '../server/local-d1.mjs';
const chart=JSON.parse(readFileSync('docs/review/bazi-report-v2/samples/F01.json')).chart;
mkdirSync('tmp',{recursive:true});
const path=`tmp/release-${Date.now()}.sqlite`;
let db=openLocalD1(path);migrateLocal(db,'drizzle');
const env={DB:db,REDEMPTION_PEPPER:'release-test-only',REDEMPTION_ADMIN_SECRET:'release-test-only'};
async function call(path,body,headers={}){
 const r=await handleCommerceApi(new Request('https://local.test'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...headers},...(body?{body:JSON.stringify(body)}:{})}),env);
 return {status:r.status,data:await r.json()};
}
for(const edition of ['V1','V2.1']){
 env.PAID_REPORT_EDITION=edition;
 const saved=await call('/api/charts',{chart});assert.equal(saved.status,201);
 const issued=await call('/api/admin/redemptions',{note:'Local release regression'},{Authorization:'Bearer release-test-only'});assert.equal(issued.status,201);
 const redeemed=await call('/api/redeem',{code:issued.data.code,chartToken:saved.data.token});assert.equal(redeemed.status,200);
 if(edition==='V2.1'){
  assert.equal(redeemed.data.report.formatVersion,'V2.1');assert.equal(redeemed.data.report.chapters.length,15);
  const text=JSON.stringify(redeemed.data.report);
  assert(text.includes('若當年已有較大的財務或生活規劃，容易因資金、條件或時程需要重新調整。'));
  for(const bad of ['V2.1-PREVIEW','一筆較大的支出、投資或家庭財務安排被啟動','未來規劃、副業、搬遷或子女相關安排出現臨時改變'])assert(!text.includes(bad),bad);
 }
 db.sqlite.close();db=openLocalD1(path);env.DB=db;env.PAID_REPORT_EDITION=edition==='V1'?'V2.1':'V1';
 const reopened=await call('/api/report-session',null,{'X-Report-Token':redeemed.data.token});assert.equal(reopened.status,200);assert.deepEqual(reopened.data.report,redeemed.data.report);
 const restored=await call('/api/report-session/restore',{chartToken:saved.data.token});assert.equal(restored.status,200);assert.deepEqual(restored.data.report,redeemed.data.report);
 assert.equal((await call('/api/redeem',{code:issued.data.code,chartToken:saved.data.token})).status,400);
}
db.sqlite.close();console.log('PASS: V1/V2.1 redeem, persistent DB reconnect, reopen, restore, rollback preservation, reused-code denial.');
