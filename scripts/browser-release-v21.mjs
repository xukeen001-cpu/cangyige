import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'file:///C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const origin=process.env.RELEASE_ORIGIN||'http://127.0.0.1:5202';
const production=origin.startsWith('https:');
let headers={Authorization:'Bearer release-browser-only'};
if(production){process.stdin.setEncoding('utf8');let input='';for await(const chunk of process.stdin)input+=chunk;headers={'OAI-Sites-Authorization':'Bearer '+JSON.parse(input).token};}
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},extraHTTPHeaders:production?headers:{}});
const chart=JSON.parse(await readFile('docs/review/bazi-report-v2/samples/F01.json','utf8')).chart;
if(production){const r=await context.request.get(origin+'/api/admin/session');const a=await r.json();assert(a.authorized,'Production administrator authorization required');}
const issuedResponse=await context.request.post(origin+'/api/admin/redemptions',{headers,data:{note:'V2.1 上線驗收／非客戶訂單'}});assert.equal(issuedResponse.status(),201);const issued=await issuedResponse.json();
const savedResponse=await context.request.post(origin+'/api/charts',{data:{chart}});assert.equal(savedResponse.status(),201);const saved=await savedResponse.json();
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(origin+'/redeem');
await page.evaluate(token=>{localStorage.setItem('zangyige-chart-library-v2',JSON.stringify([token]));localStorage.setItem('zangyige-selected-chart-token-v2',token);},saved.token);
await page.reload();await page.getByPlaceholder('ZY-XXXX-XXXX-XXXX-XXXX').fill(issued.code);
const redeemedPromise=page.waitForResponse(r=>r.url().endsWith('/api/redeem'));
await page.getByRole('button',{name:'立即兌換並開啟命書'}).click();const redeemedResponse=await redeemedPromise;assert.equal(redeemedResponse.status(),200);const redeemed=await redeemedResponse.json();
assert.equal(redeemed.report.formatVersion,'V2.1');await page.locator('.book-workspace').waitFor();assert.equal(await page.locator('.energy-row').count(),5);
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
const dir='docs/review/bazi-report-v2/release';await mkdir(dir,{recursive:true});await page.screenshot({path:dir+'/'+(production?'production':'local')+'-mobile.png'});
if(!production){await page.getByRole('button',{name:'下載 PDF',exact:true}).click();await page.getByRole('link',{name:'開啟 PDF',exact:true}).waitFor({timeout:90000});const d=page.waitForEvent('download');await page.getByRole('link',{name:'開啟 PDF',exact:true}).click();await (await d).saveAs('output/pdf/藏易閣-臺南-V2.1-正式命書.pdf');}
await page.getByRole('button',{name:'返回我的命盤'}).click();await page.reload();await page.getByRole('button',{name:'開啟完整命書'}).click();await page.locator('.book-workspace').waitFor();
const restored=await context.request.post(origin+'/api/report-session/restore',{data:{chartToken:saved.token}});assert.equal(restored.status(),200);assert.deepEqual((await restored.json()).report,redeemed.report);
const reopened=await context.request.get(origin+'/api/report-session',{headers:{'X-Report-Token':redeemed.token}});assert.equal(reopened.status(),200);assert.deepEqual((await reopened.json()).report,redeemed.report);
assert.equal((await context.request.post(origin+'/api/redeem',{data:{chartToken:saved.token,code:issued.code}})).status(),400);
await page.setViewportSize({width:1440,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
const result={origin,format:'V2.1',generated:true,persisted:true,reopened:true,restored:true,reuseDenied:true,mobile:'390x844 passed',desktop:'1440x1000 passed',redemptionId:issued.id,errors};await writeFile(dir+'/'+(production?'production':'local')+'-result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));await browser.close();
