import { useCallback, useEffect, useMemo, useState } from "react";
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
        <h1>兌換碼管理後台</h1>
        <p>使用你的 ChatGPT 帳號安全登入。只有完成首次管理員綁定的帳號可以查看與操作兌換碼。</p>
        <a className="primary-button admin-login-button" href="/signin-with-chatgpt?return_to=%2Fadmin%2Fredemptions">使用 ChatGPT 安全登入 <span>→</span></a>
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

function AdminDashboard() {
  const [items, setItems] = useState<RedemptionItem[]>([]);
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState<"all" | RedemptionItem["status"]>("all");
  const [query, setQuery] = useState("");
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await api<{ items: RedemptionItem[] }>("/api/admin/redemptions");
      setItems(result.items);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "無法讀取兌換碼。");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api<IssuedCode>("/api/admin/redemptions", { method: "POST", body: JSON.stringify({ note }) });
      setIssued(result);
      setNote("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "兌換碼產生失敗。");
    } finally {
      setBusy(false);
    }
  };

  const counts = useMemo(() => ({
    issued: items.filter((item) => item.status === "issued").length,
    redeemed: items.filter((item) => item.status === "redeemed").length,
    revoked: items.filter((item) => item.status === "revoked").length,
  }), [items]);
  const visible = useMemo(() => items.filter((item) => {
    const matchesStatus = filter === "all" || item.status === filter;
    const term = query.trim().toLowerCase();
    return matchesStatus && (!term || `${item.note || ""} ${item.last4} ${item.id}`.toLowerCase().includes(term));
  }), [items, filter, query]);

  return (
    <div className="admin-dashboard">
      <section className="admin-dashboard-head"><div><span className="section-kicker">藏易閣內部管理</span><h1>兌換碼管理後台</h1><p>產生後直接複製給客戶；系統只長期保存末四碼、狀態、時間與備註。</p></div><div className="admin-head-actions"><button type="button" onClick={() => void load()}>重新整理</button><a href="/signout-with-chatgpt?return_to=%2Fadmin%2Fredemptions">登出管理帳號</a></div></section>
      <section className="admin-create-card"><div><h2>產生新的 NT$399 命書兌換碼</h2><p>可先填客戶稱呼或用途，方便日後查詢。</p></div><label>簡單備註（選填）<input maxLength={120} value={note} onChange={(event) => setNote(event.target.value)} placeholder="例如：王小姐／6 月命書" /></label><button className="primary-button" type="button" onClick={() => void create()} disabled={busy}>{busy ? "正在安全產生…" : "一鍵產生高強度兌換碼"}</button></section>
      {issued && <IssuedCodeCard issued={issued} onDismiss={() => setIssued(null)} />}
      {error && <p className="form-error admin-error" role="alert">{error}</p>}
      <section className="admin-stats" aria-label="兌換碼統計"><button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}><span>全部</span><strong>{items.length}</strong></button><button className={filter === "issued" ? "active" : ""} onClick={() => setFilter("issued")}><span>未使用</span><strong>{counts.issued}</strong></button><button className={filter === "redeemed" ? "active" : ""} onClick={() => setFilter("redeemed")}><span>已兌換</span><strong>{counts.redeemed}</strong></button><button className={filter === "revoked" ? "active" : ""} onClick={() => setFilter("revoked")}><span>已作廢</span><strong>{counts.revoked}</strong></button></section>
      <section className="admin-list-section"><div className="admin-list-heading"><div><h2>兌換碼紀錄</h2><p>完整舊碼不會再次顯示，請用末四碼與備註辨識。</p></div><label>搜尋<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="輸入備註或末四碼" /></label></div><div className="redemption-admin-list">{visible.map((item) => <RedemptionRow key={item.id} item={item} onChanged={load} onIssued={setIssued} />)}{!visible.length && <div className="admin-empty">目前沒有符合條件的兌換碼。</div>}</div></section>
    </div>
  );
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
        {session?.authorized && <AdminDashboard />}
      </div>
    </PageShell>
  );
}
