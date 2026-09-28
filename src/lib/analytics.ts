type EventName = "website_visit" | "start_bazi" | "complete_bazi" | "view_result" | "click_line" | "click_ai_report" | "click_human_consult";
const KEY="zy-anonymous-analytics-v1";
type State={visitor:string;visitorExpires:number;session:string;last:number;landing:string;referrer:string;source:string;medium:string;campaign:string;content:string;sent:string[]};
let fallback:State|undefined;
let initialized=false;
let pending=Promise.resolve();
const slug=(value:string|null)=>value&&/^[a-z][a-z0-9_-]{0,63}$/i.test(value)?value.toLowerCase():"";
function referral() {
  try {const h=new URL(document.referrer).hostname;
    if(h===location.hostname)return "Direct";
    if(/(^|\.)(youtube\.com|youtu\.be)$/.test(h))return "YouTube";
    if(/(^|\.)instagram\.com$/.test(h))return "Instagram";
    if(/(^|\.)(facebook\.com|fb\.com)$/.test(h))return "Facebook";
    if(/(^|\.)google\.(com|com\.tw)$/.test(h))return "Google";
    if(/(^|\.)(line\.me|line\.biz)$/.test(h))return "LINE";
    return "Other";
  } catch{return "Direct";}
}
function state():State {
  let saved=fallback;
  try {saved=JSON.parse(localStorage.getItem(KEY)||"null") || fallback;}catch{/* Storage may be blocked. */}
  const now=Date.now(),q=new URLSearchParams(location.search);
  const incoming=slug(q.get("utm_campaign"));
  if(!saved || !saved.visitor || saved.visitorExpires<now || now-saved.last>30*60*1000 || (incoming&&incoming!==saved.campaign)){
    const referrer=referral();
    saved={visitor:saved&&saved.visitorExpires>now?saved.visitor:crypto.randomUUID(),visitorExpires:saved&&saved.visitorExpires>now?saved.visitorExpires:now+30*86400000,session:crypto.randomUUID(),last:now,landing:location.pathname,referrer,source:slug(q.get("utm_source"))||referrer.toLowerCase(),medium:slug(q.get("utm_medium")),campaign:incoming,content:slug(q.get("utm_content")),sent:[]};
  }
  saved.last=now;return saved;
}
function persist(s:State){fallback=s;try{localStorage.setItem(KEY,JSON.stringify(s));}catch{/* No impact on customer actions. */}}
function send(event:EventName,s:State) {
  const body=JSON.stringify({id:crypto.randomUUID(),event,visitor:s.visitor,session:s.session,landing:s.landing,referrer:s.referrer,source:s.source,medium:s.medium,campaign:s.campaign,content:s.content,device:matchMedia("(pointer:coarse)").matches?(innerWidth<768?"mobile":"tablet"):"desktop"});
  pending=pending.then(()=>fetch("/api/analytics",{method:"POST",headers:{"Content-Type":"application/json"},body,keepalive:true,signal:AbortSignal.timeout(4000)})).then(()=>{},()=>{});
}
export function trackEvent(event:EventName) {
  if(location.pathname.startsWith("/admin"))return;
  try{
    const s=state();
    if(!s.sent.includes("website_visit")){s.sent.push("website_visit");send("website_visit",s);}
    // Completion milestones count once per session; clicks remain individual events.
    if(event!=="website_visit" && (!["start_bazi","complete_bazi","view_result"].includes(event)||!s.sent.includes(event))){
      s.sent.push(event);s.sent=[...new Set(s.sent)];send(event,s);
    }
    persist(s);
  }catch{/* Analytics must never interrupt forms, LINE or redemption. */}
}
export function initializeAnalytics(){
  if(initialized)return;initialized=true;trackEvent("website_visit");
  document.addEventListener("click",event=>{
    const anchor=(event.target as Element)?.closest?.("a[href]");
    if(!anchor)return;
    try{const url=new URL(anchor.getAttribute("href")!,location.href);
      if(url.hostname==="line.me")trackEvent("click_line");
      else if(url.origin===location.origin&&["/product","/redeem"].includes(url.pathname))trackEvent("click_ai_report");
      else if(url.origin===location.origin&&url.pathname==="/consultation")trackEvent("click_human_consult");
    }catch{/* Non-http links have no tracked fields. */}
  },{capture:true,passive:true});
}
