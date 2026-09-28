// @vitest-environment node
import {beforeEach,afterEach,describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {openLocalD1,migrateLocal} from "./local-d1.mjs";
import {handleCommerceApi} from "./commerce.mjs";
import {handleAnalyticsApi,cleanEvent,dateRange} from "./analytics.mjs";
import {calculateBazi} from "../src/lib/bazi/engine";
let db,env;
const chart=()=>calculateBazi({birthDate:"1994-05-24",birthTime:"08:35",birthLocation:"臺灣臺南",latitude:22.9999,longitude:120.2056,timezone:"Asia/Taipei",gender:"male",useTrueSolarTime:true,targetYear:2026,coordinateSource:"city-center"});
function request(path,method="GET",body,admin=false,user=""){
 return new Request("https://example.test"+path,{method,headers:{"Content-Type":"application/json",...(admin?{Authorization:"Bearer test-admin"}:{}),...(user?{"oai-authenticated-user-id":user}:{})},body:body?JSON.stringify(body):undefined});
}
const commerce=(path,method,body,admin=false,user="")=>handleCommerceApi(request(path,method,body,admin,user),env);
const event=(name,session=crypto.randomUUID(),visitor=crypto.randomUUID())=>({id:crypto.randomUUID(),event:name,session,visitor,landing:"/",referrer:"Direct",source:"youtube",medium:"shorts",campaign:"shorts_test_01",content:"link_bio",device:"mobile"});
beforeEach(()=>{db=openLocalD1();migrateLocal(db,"drizzle");env={DB:db,REDEMPTION_PEPPER:"test-pepper",REDEMPTION_ADMIN_SECRET:"test-admin"};});
afterEach(()=>db.sqlite.close());
describe("管理中心 真實 SQLite 與 D1 prepared/batch",()=>{
 it("升級前建立的實際雜湊碼經 migration 後可兌換，已用碼不可重用",async()=>{
  const legacy=openLocalD1();
  for(const name of ["0001_stage_one.sql","0002_redemption_admin.sql","0003_chart_book_flow.sql"])legacy.sqlite.exec(readFileSync("drizzle/"+name,"utf8"));
  const code="ZY-ABCD-EFGH-JKLM-NPQR";
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(`code:test-pepper:${code.replace(/-/g,"")}`));
  const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
  legacy.sqlite.prepare("INSERT INTO redemption_codes(id,code_hash,code_last4,product,status,created_at) VALUES (?,?,?,'book399','issued',?)").run("legacy-issued",hash,"NPQR","2026-08-01T00:00:00.000Z");
  legacy.sqlite.exec(readFileSync("drizzle/0004_admin_analytics.sql","utf8"));
  const legacyEnv={...env,DB:legacy};
  try {
   const saved=await (await handleCommerceApi(request("/api/charts","POST",{chart:chart()}),legacyEnv)).json();
   const redeem=()=>handleCommerceApi(request("/api/redeem","POST",{code,chartToken:saved.token}),legacyEnv);
   expect((await redeem()).status).toBe(200);
   expect((await redeem()).status).toBe(400);
   expect(legacy.sqlite.prepare("SELECT code_hash FROM redemption_codes WHERE id='legacy-issued'").get().code_hash).toBe(hash);
  }finally{legacy.sqlite.close();}
 });
 it("新增 migration 保留舊資料、hash、使用狀態與時間",()=>{
  const old=openLocalD1();
  for(const name of ["0001_stage_one.sql","0002_redemption_admin.sql","0003_chart_book_flow.sql"])old.sqlite.exec(readFileSync("drizzle/"+name,"utf8"));
  old.sqlite.exec("INSERT INTO redemption_codes(id,code_hash,code_last4,status,created_at,redeemed_at) VALUES ('old-used','hash-used','1234','redeemed','2026-01-01','2026-01-02'),('old-valid','hash-valid','5678','issued','2026-01-01',NULL)");
  const before=old.sqlite.prepare("SELECT * FROM redemption_codes ORDER BY id").all();
  old.sqlite.exec(readFileSync("drizzle/0004_admin_analytics.sql","utf8"));
  expect(old.sqlite.prepare("SELECT * FROM redemption_codes ORDER BY id").all().map(({claim_id,...r})=>r)).toEqual(before);old.sqlite.close();
 });
 it("未登入不可取得統計、碼列表或批量建立",async()=>{
  expect((await handleAnalyticsApi(request("/api/admin/analytics"),env)).status).toBe(401);
  for(const [path,method,body] of [["/api/admin/redemptions","GET"],["/api/admin/redemptions/batch","POST",{count:2}],["/api/admin/redemptions/revoke","POST",{id:"x"}],["/api/admin/redemptions/note","POST",{id:"x",note:"x"}]])expect((await commerce(path,method,body)).status).toBe(401);
 });
 it("沿用帳號綁定，數據與兌換碼共享同一授權",async()=>{
  expect((await commerce("/api/admin/bootstrap","POST",{secret:"test-admin"},false,"owner")).status).toBe(201);
  expect((await commerce("/api/admin/session","GET",undefined,false,"owner")).status).toBe(200);
  expect((await handleAnalyticsApi(request("/api/admin/analytics","GET",undefined,false,"owner"),env)).status).toBe(200);
  expect((await commerce("/api/admin/redemptions","GET",undefined,false,"owner")).status).toBe(200);
 });
 it("管理密碼錯誤嘗試限速",async()=>{
  for(let i=0;i<10;i++)expect((await commerce("/api/admin/bootstrap","POST",{secret:"wrong"},false,"attacker")).status).toBe(401);
  expect((await commerce("/api/admin/bootstrap","POST",{secret:"test-admin"},false,"attacker")).status).toBe(429);
 });
 it("批量高強度唯一碼、搜尋分頁與資料庫全部筆數",async()=>{
  for(let i=0;i<6;i++)expect((await commerce("/api/admin/redemptions/batch","POST",{count:20,note:"test-batch"},true)).status).toBe(201);
  const page=await (await commerce("/api/admin/redemptions?page=5&q=test-batch","GET",undefined,true)).json();
  expect(page.total).toBe(120);expect(page.items).toHaveLength(20);expect(page.counts.issued).toBe(120);
  expect(page.items[0].code).toBeUndefined();expect(page.items[0].code_hash).toBeUndefined();
  expect((await commerce("/api/admin/redemptions/batch","POST",{count:21},true)).status).toBe(400);
 });
 it("舊格式碼能解鎖同一命盤，並發只成功一次，可恢復命書",async()=>{
  const issued=await (await commerce("/api/admin/redemptions","POST",{},true)).json();
  const saved=await (await commerce("/api/charts","POST",{chart:chart()})).json();
  const results=await Promise.all([1,2].map(()=>commerce("/api/redeem","POST",{code:issued.code,chartToken:saved.token})));
  expect(results.map(r=>r.status).sort()).toEqual([200,400]);
  const result=await results.find(r=>r.status===200).json();
  expect(result.chart.dayPillar).toBe("庚戌");expect(result.report).toBeTruthy();
  expect(db.sqlite.prepare("SELECT COUNT(*) n FROM book_reports").get().n).toBe(1);
  const restored=await commerce("/api/report-session/restore","POST",{chartToken:saved.token});
  expect(restored.status).toBe(200);
 });
 it("作廢碼不可用、補發原子操作並保留備註",async()=>{
  const issued=await (await commerce("/api/admin/redemptions","POST",{note:"reissue"},true)).json();
  const responses=await Promise.all([1,2].map(()=>commerce("/api/admin/redemptions/reissue","POST",{id:issued.id},true)));
  expect(responses.map(x=>x.status).sort()).toEqual([201,400]);
  expect(db.sqlite.prepare("SELECT COUNT(*) n FROM redemption_codes WHERE status='issued'").get().n).toBe(1);
  expect(db.sqlite.prepare("SELECT note FROM redemption_codes WHERE status='issued'").get().note).toBe("reissue");
  const saved=await (await commerce("/api/charts","POST",{chart:chart()})).json();
  expect((await commerce("/api/redeem","POST",{code:issued.code,chartToken:saved.token})).status).toBe(400);
 });
 it("完整 7 事件、UTM 分組及有序漏斗",async()=>{
  const session=crypto.randomUUID(),visitor=crypto.randomUUID();
  for(const name of ["website_visit","start_bazi","complete_bazi","view_result","click_line","click_ai_report","click_human_consult"]){
    expect((await handleAnalyticsApi(request("/api/analytics","POST",event(name,session,visitor)),env)).status).toBe(202);
  }
  const result=await (await handleAnalyticsApi(request("/api/admin/analytics","GET",undefined,true),env)).json();
  expect(result.totals.visitors).toBe(1);expect(result.totals.sessions).toBe(1);expect(result.totals.events).toBe(7);
  expect(result.totals.f5).toBe(1);expect(result.campaigns[0].label).toBe("shorts_test_01");expect(result.sources[0].label).toBe("YouTube");
 });
 it("事件重送不重複，跨 session 訪客去重，不把直接購買算完整漏斗",async()=>{
  const e=event("click_ai_report");
  for(let i=0;i<2;i++)await handleAnalyticsApi(request("/api/analytics","POST",e),env);
  await handleAnalyticsApi(request("/api/analytics","POST",event("website_visit",crypto.randomUUID(),e.visitor)),env);
  const r=await (await handleAnalyticsApi(request("/api/admin/analytics","GET",undefined,true),env)).json();
  expect(r.totals.visitors).toBe(1);expect(r.totals.sessions).toBe(2);expect(r.totals.events).toBe(2);expect(r.totals.f5).toBe(0);
 });
 it("拒絕個資欄位、清除 URL 與來源內容",()=>{
  expect(()=>cleanEvent({...event("website_visit"),birthDate:"1994-05-24"})).toThrow();
  const r=cleanEvent({...event("website_visit"),landing:"/?birth=secret",referrer:"https://test/?secret=x",campaign:"someone@gmail.com"});
  expect(r.landing).toBe("/");expect(r.referrer).toBe("Other");expect(r.campaign).toBe("");
 });
 it("台北日期邊界，D1 失敗有明確狀態",async()=>{
  expect(dateRange(new URL("https://test/?range=today"),new Date("2026-09-27T17:00:00Z")).start).toBe("2026-09-27T16:00:00.000Z");
  expect((await handleAnalyticsApi(request("/api/analytics","POST",event("website_visit")),{})).status).toBe(503);
 });
 it("外站拒絕分析事件及管理操作",async()=>{
  const r=new Request("https://example.test/api/analytics",{method:"POST",headers:{"Content-Type":"application/json",Origin:"https://evil.test"},body:JSON.stringify(event("website_visit"))});
  expect((await handleAnalyticsApi(r,env)).status).toBe(403);
 });
});
