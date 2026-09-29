import { useCallback, useEffect, useState } from "react";
import { AdminAnalytics } from "./AdminAnalytics";
import { AdminReportPreview } from "./AdminReportPreview";
import "../admin-center.css";
import { PageShell } from "./CommercePages";

interface AdminSession {
  configured: boolean;
  signedIn: boolean;
  authorized: boolean;
}

interface RedemptionItem {
  id: string;
  orderId?: string | null;
  note?: string | null;
  last4: string;
  status: "issued" | "redeemed" | "revoked";
  createdAt: string;
  redeemedAt?: string | null;
  revokedAt?: string | null;
}

interface IssuedCode {
  id: string;
  code: string;
  note?: string | null;
  last4: string;
  status: "issued";
  createdAt: string;
}

const statusLabels = {
  issued: "未使用",
  redeemed: "已兌換",
  revoked: "已作廢",
} as const;

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  headers.set("Accept", "application/json");
  if (options?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(path, {
    ...options,
    headers,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "後台暫時無法處理，請稍後再試。");
  return payload;
}

async function copyCode(value: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Fallback for LINE's in-app browser and older mobile Safari.
    }
  }
  const area = document.createElement("textarea");
  area.value = value;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

function formatTime(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function AdminEntry({ session, refresh }: { session: AdminSession; refresh: () => Promise<void> }) {
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!session.configured) {
    return (
      <section className="admin-entry-card">
        <span className="admin-lock">鎖</span>
        <span className="section-kicker">一次性安全設定</span>
        <h1>管理登入尚未啟用</h1>
        <p>請先在 Sites 的 Secrets 新增 <code>REDEMPTION_ADMIN_SECRET</code>。這個值只在第一次綁定帳號時驗證，日後不需要反覆輸入。</p>
      </section>
    );
  }

  if (!session.signedIn) {
    return (
      <section className="admin-entry-card">
        <span className="admin-lock">藏</span>
        <span className="section-kicker">藏易閣內部管理</span>
        <h1>藏易閣管理中心</h1>
        <p>使用你的 ChatGPT 帳號安全登入。只有完成首次管理員綁定的帳號可以查看與操作兌換碼。</p>
        <a className="primary-button admin-login-button" href={"/signin-with-chatgpt?return_to="+encodeURIComponent(window.location.pathname)} target="_top">使用 ChatGPT 安全登入 <span>→</span></a>
        <small>登入不會讓客戶看到你的管理資料，也不會公開兌換碼。</small>
      </section>
    );
  }

  const bind = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/bootstrap", { method: "POST", body: JSON.stringify({ secret }) });
      setSecret("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "管理員綁定失敗。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="admin-entry-card">
      <span className="admin-lock">初</span>
      <span className="section-kicker">只需做一次</span>
      <h1>綁定管理員帳號</h1>
      <p>你已登入 ChatGPT。現在輸入一次 Sites 中設定的管理密碼，完成後這個帳號就能直接進入後台。</p>
      <form onSubmit={bind}>
        <label>管理密碼<input type="password" autoComplete="current-password" value={secret} onChange={(event) => setSecret(event.target.value)} placeholder="輸入一次管理密碼" /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button full-button" disabled={busy || !secret}>{busy ? "正在安全綁定…" : "完成首次綁定"}</button>
      </form>
      <small>管理密碼只送往本站後端驗證，不會保存在瀏覽器中。</small>
    </section>
  );
}

function IssuedCodeCard({ issued, onDismiss }: { issued: IssuedCode; onDismiss: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await copyCode(issued.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };
  return (
    <section className="issued-code-card" aria-live="polite">
      <div><span>新兌換碼已產生</span><h2>{issued.code}</h2><p>{issued.note || "尚未填寫備註"} · 建立於 {formatTime(issued.createdAt)}</p></div>
      <div className="issued-code-actions"><button className="primary-button" type="button" onClick={copy}>{copied ? "已複製 ✓" : "複製給客戶"}</button><button className="outline-button" type="button" onClick={onDismiss}>關閉提示</button></div>
      <small>完整代碼只在這一次顯示。關閉後，後台只保留末四碼與不可逆雜湊。</small>
    </section>
  );
}

function RedemptionRow({ item, onChanged, onIssued }: { item: RedemptionItem; onChanged: () => Promise<void>; onIssued: (issued: IssuedCode) => void }) {
  const [note, setNote] = useState(item.note || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => setNote(item.note || ""), [item.note]);

  const run = async (action: "note" | "revoke" | "reissue") => {
    if (action === "revoke" && !window.confirm(`確定要作廢末四碼 ${item.last4} 的兌換碼？`)) return;
    if (action === "reissue" && !window.confirm(`補發會立即作廢末四碼 ${item.last4} 的舊碼，確定繼續？`)) return;
    setBusy(true);
    setMessage("");
    try {
      if (action === "note") await api("/api/admin/redemptions/note", { method: "POST", body: JSON.stringify({ id: item.id, note }) });
      if (action === "revoke") await api("/api/admin/redemptions/revoke", { method: "POST", body: JSON.stringify({ id: item.id }) });
      if (action === "reissue") onIssued(await api<IssuedCode>("/api/admin/redemptions/reissue", { method: "POST", body: JSON.stringify({ id: item.id }) }));
      setMessage(action === "note" ? "備註已保存" : "操作完成");
      await onChanged();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "操作失敗。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="redemption-admin-row">
      <div className="redemption-code-id"><span className={`admin-status ${item.status}`}>{statusLabels[item.status]}</span><strong>•••• {item.last4}</strong><small>{item.id.slice(0, 8).toUpperCase()}</small></div>
      <div className="redemption-times"><p><span>建立時間</span>{formatTime(item.createdAt)}</p><p><span>兌換時間</span>{formatTime(item.redeemedAt)}</p>{item.revokedAt && <p><span>作廢時間</span>{formatTime(item.revokedAt)}</p>}</div>
      <div className="redemption-note"><label>客戶／用途備註<input maxLength={120} value={note} onChange={(event) => setNote(event.target.value)} placeholder="例如：林小姐／五月命書" /></label><button type="button" disabled={busy || note === (item.note || "")} onClick={() => void run("note")}>保存備註</button></div>
      <div className="redemption-row-actions">
        {item.status === "issued" && <><button type="button" disabled={busy} onClick={() => void run("reissue")}>補發新碼</button><button className="danger" type="button" disabled={busy} onClick={() => void run("revoke")}>作廢</button></>}
        {message && <small role="status">{message}</small>}
      </div>
    </article>
  );
}

export function AdminDashboard() {
  const [items,setItems]=useState<RedemptionItem[]>([]);
  const [note,setNote]=useState("");
  const [count,setCount]=useState(1);
  const [filter,setFilter]=useState("all");
  const [query,setQuery]=useState("");
  const [page,setPage]=useState(1);
  const [pages,setPages]=useState(1);
  const [total,setTotal]=useState(0);
  const [counts,setCounts]=useState<Record<string,number>>({});
  const [issued,setIssued]=useState<IssuedCode[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const load=useCallback(async()=>{
    try {
      const params=new URLSearchParams({page:String(page),status:filter,q:query});
      const data=await api<{items:RedemptionItem[];pages:number;total:number;counts:Record<string,number>}>("/api/admin/redemptions?"+params);
      setItems(data.items);setPages(data.pages);setTotal(data.total);setCounts(data.counts);setError("");
    }catch(e){setError(e instanceof Error?e.message:"無法讀取紀錄");}
  },[page,filter,query]);
  useEffect(()=>{const timer=setTimeout(()=>void load(),200);return()=>clearTimeout(timer);},[load]);
  const create=async()=>{
    setBusy(true);setError("");
    try{
      const result=await api<{items:IssuedCode[]}>("/api/admin/redemptions/batch",{method:"POST",body:JSON.stringify({note,count})});
      setIssued(result.items);await load();
    }catch(e){setError(e instanceof Error?e.message:"建立失敗");}finally{setBusy(false);}
  };
  return <div className="admin-dashboard">
    <section className="admin-dashboard-head"><div><h1>兌換碼管理</h1><p>舊碼與兌換紀錄保留，完整新碼僅顯示一次。</p></div><button onClick={()=>void load()}>重新整理</button></section>
    <section className="admin-create-card"><div><h2>建立 NT$399 命書兌換碼</h2><p>先填備註，再複製給客戶。一次最多 20 組。</p></div><label>備註<input maxLength={120} value={note} onChange={e=>setNote(e.target.value)}/></label><label>數量<input type="number" min="1" max="20" value={count} onChange={e=>setCount(Number(e.target.value))}/></label><button className="primary-button" disabled={busy||count<1||count>20} onClick={()=>void create()}>{busy?"正在產生…":"產生兌換碼"}</button></section>
    {issued.length>1&&<button className="outline-button" onClick={()=>void copyCode(issued.map(x=>x.code).join("\n"))}>複製全部新碼</button>}
    {issued.map(code=><IssuedCodeCard key={code.id} issued={code} onDismiss={()=>setIssued(current=>current.filter(x=>x.id!==code.id))}/>)}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <section className="admin-stats">{Object.entries({all:"全部",...statusLabels}).map(([key,label])=><button key={key} className={filter===key?"active":""} onClick={()=>{setFilter(key);setPage(1);}}><span>{label}</span><strong>{key==="all"?Object.values(counts).reduce((a,b)=>a+b,0):counts[key]||0}</strong></button>)}</section>
    <label>搜尋備註、末四碼或紀錄編號<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></label>
    <div className="redemption-admin-list">{items.map(item=><RedemptionRow key={item.id} item={item} onChanged={load} onIssued={code=>setIssued([code])}/>)}</div>
    {!items.length&&<p className="admin-empty">目前沒有符合條件的紀錄。</p>}
    <div className="admin-pagination"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>上一頁</button><span>第 {page}／{pages} 頁 · 符合 {total} 筆</span><button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>下一頁</button></div>
  </div>;
}

export function AdminRedemptionsPage() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setSession(await api<AdminSession>("/api/admin/session"));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "無法確認管理登入狀態。");
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <PageShell>
      <div className="admin-page">
        {error && <p className="form-error admin-error" role="alert">{error}</p>}
        {!session && !error && <section className="admin-entry-card"><span className="admin-lock">藏</span><h1>正在確認管理登入…</h1></section>}
        {session && !session.authorized && <AdminEntry session={session} refresh={refresh} />}
        {session?.authorized && <><div className="admin-center-title">藏易閣管理中心</div><nav className="admin-center-nav" aria-label="管理中心">{[["/admin","數據總覽"],["/admin/redeem","兌換碼管理"],["/admin/report-v2","命書 V2 預覽"],["/admin/sources","流量來源"],["/admin/campaigns","Shorts 活動分析"]].map(([href,label])=><a key={href} href={href} aria-current={window.location.pathname===href?"page":undefined}>{label}</a>)}<a className="admin-signout" href="/signout-with-chatgpt?return_to=%2Fadmin" target="_top">登出</a></nav>{window.location.pathname==="/admin/report-v2"?<AdminReportPreview/>:window.location.pathname==="/admin/redeem"||window.location.pathname==="/admin/redemptions"?<AdminDashboard/>:<AdminAnalytics view={window.location.pathname==="/admin/sources"?"sources":window.location.pathname==="/admin/campaigns"?"campaigns":"overview"}/>}</>}
      </div>
    </PageShell>
  );
}
