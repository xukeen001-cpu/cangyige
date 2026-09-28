import { adminAuthorized, sameOrigin } from "./commerce.mjs";
import { allowRequest } from "./request-limits.mjs";
export const EVENTS = ["website_visit","start_bazi","complete_bazi","view_result","click_line","click_ai_report","click_human_consult"];
const paths = new Set(["/","/product","/redeem","/consultation","/privacy","/terms","/refund-policy"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const label = value => typeof value === "string" && /^[a-z][a-z0-9_-]{0,63}$/i.test(value) ? value.toLowerCase() : "";
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
export function cleanEvent(input) {
  const keys = ["id","event","visitor","session","landing","referrer","source","medium","campaign","content","device"];
  if (!input || typeof input !== "object" || Object.keys(input).some(key => !keys.includes(key))) throw new Error("不支援的事件欄位");
  if (!EVENTS.includes(input.event) || ![input.id,input.visitor,input.session].every(v=>typeof v==="string"&&uuid.test(v))) throw new Error("事件格式不正確");
  const sourceLabel=label(input.source);
  const source= /^(youtube|yt)$/.test(sourceLabel)?"YouTube":/^(instagram|ig)$/.test(sourceLabel)?"Instagram":/^(facebook|fb)$/.test(sourceLabel)?"Facebook":sourceLabel==="google"?"Google":sourceLabel==="line"?"LINE":sourceLabel==="direct"||!sourceLabel?"Direct":"Other";
  return {id:input.id,event:input.event,visitor:input.visitor,session:input.session,landing:paths.has(input.landing)?input.landing:"/",referrer:["YouTube","Instagram","Facebook","Google","LINE","Direct","Other"].includes(input.referrer)?input.referrer:"Other",source,medium:label(input.medium),campaign:label(input.campaign),content:label(input.content),device:["mobile","tablet","desktop"].includes(input.device)?input.device:"desktop"};
}
export function dateRange(url, now = new Date()) {
  const today = new Date(now.getTime()+8*3600000).toISOString().slice(0,10);
  const end = new Date(today+"T00:00:00+08:00"); end.setUTCDate(end.getUTCDate()+1);
  const start = new Date(today+"T00:00:00+08:00");
  const range = url.searchParams.get("range") || "today";
  if (range === "all") return {start:"1970-01-01T00:00:00.000Z",end:end.toISOString()};
  if (range === "yesterday") {end.setUTCDate(end.getUTCDate()-1);start.setUTCDate(start.getUTCDate()-1);}
  else if (range === "7" || range === "30") start.setUTCDate(start.getUTCDate()-(Number(range)-1));
  else if(range !== "today") throw new Error("日期範圍不正確");
  return {start:start.toISOString(),end:end.toISOString()};
}
export async function analyticsSummary(env, url) {
  const range = dateRange(url);
  const cols=EVENTS.map((e,i)=>`MIN(CASE WHEN event_name='${e}' THEN occurred_at END) AS t${i}`).join(",");
  const conditions=["t0 IS NOT NULL","t0 IS NOT NULL AND t1>=t0","t0 IS NOT NULL AND t1>=t0 AND t2>=t1","t0 IS NOT NULL AND t1>=t0 AND t2>=t1 AND t3>=t2","t0 IS NOT NULL AND t1>=t0 AND t2>=t1 AND t3>=t2 AND t4>=t3","t0 IS NOT NULL AND t1>=t0 AND t2>=t1 AND t3>=t2 AND t4>=t3 AND ((t5>=t4) OR (t6>=t4))"];
  const cte=`WITH sessions AS (SELECT session_id, MIN(visitor_id) visitor_id, MIN(source) source, MIN(campaign) campaign, COUNT(*) events, ${cols} FROM analytics_events WHERE occurred_at>=? AND occurred_at<? GROUP BY session_id)`;
  const totals=`COUNT(*) sessions,COUNT(DISTINCT visitor_id) visitors,COALESCE(SUM(events),0) events,${EVENTS.map((_,i)=>`SUM(CASE WHEN t${i} IS NOT NULL THEN 1 ELSE 0 END) e${i}`).join(",")},${conditions.map((c,i)=>`SUM(CASE WHEN ${c} THEN 1 ELSE 0 END) f${i}`).join(",")}`;
  const result=await env.DB.batch([
    env.DB.prepare(`${cte} SELECT ${totals} FROM sessions`).bind(range.start,range.end),
    env.DB.prepare(`${cte} SELECT source AS label,${totals} FROM sessions GROUP BY source ORDER BY visitors DESC`).bind(range.start,range.end),
    env.DB.prepare(`${cte} SELECT campaign AS label,${totals} FROM sessions GROUP BY campaign ORDER BY visitors DESC LIMIT 200`).bind(range.start,range.end),
    env.DB.prepare("SELECT MIN(occurred_at) first_event FROM analytics_events"),
  ]);
  return {range,totals:result[0].results[0],sources:result[1].results,campaigns:result[2].results,firstEvent:result[3].results[0]?.first_event,campaignLimit:200};
}
export async function handleAnalyticsApi(request,env) {
  try {
    if (!sameOrigin(request)) return json({error:"請求來源不符"},403);
    if (!env.DB) return json({error:"數據儲存尚未就緒"},503);
    if(new URL(request.url).pathname==="/api/admin/analytics") {
      if(!await adminAuthorized(request,env)) return json({error:"請先登入管理帳號"},401);
      if(request.method!=="GET") return json({error:"不支援的方法"},405);
      return json(await analyticsSummary(env,new URL(request.url)));
    }
    if(request.method!=="POST") return json({error:"不支援的方法"},405);
    if(!request.headers.get("content-type")?.includes("application/json")) return json({error:"格式不符"},415);
    const raw=await request.text(); if(raw.length>3000)return json({error:"事件過大"},413);
    const e=cleanEvent(JSON.parse(raw));
    const identity=request.headers.get("cf-connecting-ip") || e.visitor;
    if(!await allowRequest(env,"analytics",identity,120,60))return json({error:"請稍後再試"},429);
    await env.DB.prepare("INSERT OR IGNORE INTO analytics_events(id,event_name,visitor_id,session_id,occurred_at,landing_page,referrer,source,medium,campaign,content,device) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(e.id,e.event,e.visitor,e.session,new Date().toISOString(),e.landing,e.referrer,e.source,e.medium,e.campaign,e.content,e.device).run();
    return json({ok:true},202);
  } catch {return json({error:"數據服務暫時無法使用"},503);}
}
