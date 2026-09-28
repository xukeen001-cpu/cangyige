import {useEffect,useState} from "react";
type Counts={visitors:number;sessions:number;events:number;[key:string]:number|string};
type Row=Counts&{label:string};
interface Summary {totals:Counts;sources:Row[];campaigns:Row[];firstEvent:string|null;range:{start:string;end:string};campaignLimit:number}
const labels=["網站造訪","開始排盤","完成排盤","查看結果","LINE 點擊","399 命書點擊","真人解盤點擊"];
const funnel=["網站造訪","開始排盤","完成排盤","查看結果","LINE 點擊","付費服務點擊"];
const number=(v:unknown)=>Number(v)||0;
const percent=(n:unknown,d:unknown)=>number(d)?(number(n)/number(d)*100).toFixed(1)+"%":"—";
export function AdminAnalytics({view}:{view:string}){
  const [range,setRange]=useState("today");
  const [data,setData]=useState<Summary|null>(null);
  const [error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  const [campaign,setCampaign]=useState("shorts_test_01");
  const [copied,setCopied]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();setError("");setData(null);
    fetch("/api/admin/analytics?range="+range,{signal:controller.signal}).then(async response=>{
      const value=await response.json();if(!response.ok)throw new Error(value.error||"無法讀取數據");setData(value);
    }).catch(e=>{if(e.name!=="AbortError")setError(e.message);});
    return()=>controller.abort();
  },[range,revision]);
  const title=view==="sources"?"流量來源":view==="campaigns"?"Shorts 活動分析":"數據總覽";
  const url=new URL("/",location.origin);url.search=new URLSearchParams({utm_source:"youtube",utm_medium:"shorts",utm_campaign:campaign,utm_content:"link_bio"}).toString();
  const valid=/^[a-z][a-z0-9_-]{0,63}$/i.test(campaign);
  return <section className="analytics-panel">
    <div className="admin-dashboard-head"><div><h1>{title}</h1><p>台北時間 · 以匿名瀏覽器識別，不包含出生資料。</p></div><button onClick={()=>setRevision(x=>x+1)}>重新整理</button></div>
    <label className="analytics-range">時間範圍<select value={range} onChange={e=>setRange(e.target.value)}><option value="today">今天</option><option value="yesterday">昨天</option><option value="7">最近 7 天</option><option value="30">最近 30 天</option><option value="all">全部</option></select></label>
    {error&&<p role="alert" className="form-error">{error}。請稍後重新整理；這不影響客戶排盤或兌換。</p>}
    {!data&&!error&&<p role="status">正在讀取數據…</p>}
    {data&&<>
      <div className="analytics-key-metrics">{[["獨立訪客",data.totals.visitors],["造訪工作階段",data.totals.sessions],["事件次數",data.totals.events]].map(([label,value])=><article key={label}><span>{label}</span><strong>{number(value).toLocaleString()}</strong></article>)}</div>
      {view==="overview"&&<>
        <div className="analytics-events">{labels.map((label,i)=><article key={label}><span>{label}</span><strong>{number(data.totals["e"+i])}</strong><small>工作階段</small></article>)}</div>
        <h2>排盤轉換漏斗</h2><p>同一工作階段依序完成才計入；直接購買的客戶仍會列在上方點擊數，不會被誤算成完整漏斗。</p>
        <ol className="analytics-funnel">{funnel.map((label,i)=><li key={label}><span>{label}</span><strong>{number(data.totals["f"+i])}</strong><span>{i?percent(data.totals["f"+i],data.totals["f"+(i-1)]):"起點"}</span><meter min="0" max={Math.max(1,number(data.totals.f0))} value={number(data.totals["f"+i])}/></li>)}</ol>
      </>}
      {view!=="overview"&&<>
        <p>轉換率＝有 LINE 點擊的工作階段／全部工作階段；點擊不等於已加好友、付款或成交。</p>
        <div className="analytics-table-wrap" tabIndex={0} aria-label="可左右滑動查看完整統計"><table><thead><tr>{["來源／活動","訪客","造訪","開始排盤","完成排盤","查看結果","LINE","399 命書","真人解盤","LINE 轉換率"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{(view==="sources"?data.sources:data.campaigns).map(row=><tr key={row.label}><th>{row.label||"未設定活動"}</th><td>{row.visitors}</td><td>{row.sessions}</td>{[1,2,3,4,5,6].map(i=><td key={i}>{number(row["e"+i])}</td>)}<td>{percent(row.e4,row.sessions)}</td></tr>)}</tbody></table></div>
        {!(view==="sources"?data.sources:data.campaigns).length&&<p>目前尚無數據，分享帶有 UTM 的網址後即可開始累積。</p>}
      </>}
      <p className="analytics-note">同瀏覽器重新整理不新增獨立訪客。匿名識別保存 30 天，30 分鐘未操作視為新工作階段；換裝置、清除瀏覽器資料或封鎖追蹤可能影響統計。{data.firstEvent?"開始記錄："+new Date(data.firstEvent).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"}):"啟用後才會開始累積，不會補造歷史數據。"} 活動列表最多顯示流量前 200 組。</p>
    </>}
    {view==="campaigns"&&<section className="admin-create-card"><h2>建立 Shorts 活動連結</h2><label>活動名稱<input maxLength={64} value={campaign} onChange={e=>{setCampaign(e.target.value);setCopied(false);}}/></label><p>使用英文字母開頭，可加數字、底線與連字號；不要填姓名、電話或其他個資。</p><textarea readOnly value={valid?url.toString():"請輸入有效活動名稱"} aria-label="活動網址"/><button className="primary-button" disabled={!valid} onClick={()=>void navigator.clipboard.writeText(url.toString()).then(()=>setCopied(true)).catch(()=>setCopied(false))}>{copied?"已複製":"複製活動網址"}</button></section>}
  </section>;
}
