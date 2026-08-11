import { useEffect, useState } from "react";

const LINE_URL = "https://line.me/R/ti/p/@445vswqi";

const BOOK_CHAPTERS = [
  { number: "01", title: "命盤總覽", detail: "四柱、五行、十神、日主與命局重點", coverage: "現有規則可支援" },
  { number: "02", title: "核心性格與命格特質", detail: "性格、優勢、盲點、行為模式與人生傾向", coverage: "現有規則可支援" },
  { number: "03", title: "事業與發展方向", detail: "工作模式、職涯傾向、發展方向與轉折", coverage: "部分細節待補規則" },
  { number: "04", title: "財運與財富模式", detail: "財富來源、賺錢模式、守財能力、風險與機會", coverage: "部分細節待補規則" },
  { number: "05", title: "感情、婚姻與伴侶", detail: "感情模式、夫妻宮、伴侶特質與重要階段", coverage: "敏感斷語待補規則" },
  { number: "06", title: "大運人生走勢", detail: "各步大運的事業、財運、感情、機會與風險", coverage: "現有規則可支援" },
  { number: "07", title: "關鍵流年與近期機會", detail: "重要年份、近期流年、機會與需要注意的風險", coverage: "現有規則可支援" },
  { number: "08", title: "人生重點總結", detail: "主要優勢、人生課題、重要機會與方向", coverage: "依前七章整合" },
];

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const area = document.createElement("textarea");
    area.value = value;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

function openLine(message: string) {
  void copyText(message).finally(() => window.open(LINE_URL, "_blank", "noopener,noreferrer"));
}

function CommerceHeader() {
  return (
    <header className="site-header commerce-header">
      <a className="brand" href="/" aria-label="回到藏易閣首頁">
        <span className="brand-mark">藏</span>
        <span><strong>藏易閣</strong><small>免費排盤 · 完整命書 · 真人解盤</small></span>
      </a>
      <nav aria-label="服務導航">
        <a href="/#birth-form">免費排盤</a>
        <a href="/product">399 命書</a>
        <a href="/consultation">真人解盤</a>
      </nav>
    </header>
  );
}

function CommerceFooter() {
  return (
    <footer className="commerce-footer">
      <div className="brand footer-brand"><span className="brand-mark">藏</span><span><strong>藏易閣</strong><small>傳統命理文化服務</small></span></div>
      <p>本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。</p>
      <small>© {new Date().getFullYear()} 藏易閣</small>
    </footer>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return <div className="app-shell commerce-shell"><CommerceHeader /><main>{children}</main><CommerceFooter /></div>;
}

export function ProductPage() {
  const purchaseMessage = "我要購買《藏易閣 八字命書》NT$399，請提供人工匯款說明。";
  return (
    <PageShell>
      <section className="commerce-hero product-hero">
        <div>
          <span className="eyebrow"><i />同一套規則庫 · 八章完整命書</span>
          <h1>《藏易閣<br />八字命書》</h1>
          <p>不是把免費內容拉長，而是把命盤、大運、流年與人生時間軸整理成可閱讀、可保存的完整命書。</p>
          <div className="product-price"><strong>NT$399</strong><span>一次購買 · 網頁命書 · PDF 版型</span></div>
          <div className="commerce-actions">
            <button className="primary-button" type="button" onClick={() => openLine(purchaseMessage)}>到 LINE 取得付款說明 <span>→</span></button>
            <a className="outline-link" href="/redeem">我已有兌換碼</a>
          </div>
          <small className="commerce-note">付款採人工銀行匯款。銀行帳號只由 LINE 官方帳號提供，不寫在公開網站中。</small>
        </div>
        <div className="book-cover" aria-label="藏易閣八字命書封面示意"><span>藏易閣</span><strong>八字<br />命書</strong><small>命盤 · 大運 · 流年 · 人生時間軸</small></div>
      </section>

      <section className="commerce-section">
        <div className="section-heading centered"><span className="section-kicker">八大章節</span><h2>有規則、有判斷才寫</h2><p>規則庫不足的地方會標示待補充，不以通用文案或虛構事件湊字數。</p></div>
        <div className="chapter-grid">{BOOK_CHAPTERS.map((chapter) => <article key={chapter.number}><span>{chapter.number}</span><h3>{chapter.title}</h3><p>{chapter.detail}</p><small>{chapter.coverage}</small></article>)}</div>
      </section>

      <section className="purchase-flow commerce-section">
        <div className="section-heading"><span className="section-kicker">購買與交付</span><h2>人工確認，兌換碼解鎖</h2></div>
        <ol>
          <li><strong>01</strong><span>加入藏易閣 LINE，取得可修改的人工匯款說明。</span></li>
          <li><strong>02</strong><span>完成匯款後回傳末五碼，由客服人工核對。</span></li>
          <li><strong>03</strong><span>確認後取得一筆訂單專用、一次性兌換碼。</span></li>
          <li><strong>04</strong><span>回網站輸入兌換碼，進入網頁命書與 PDF 版型。</span></li>
        </ol>
        <button className="primary-button" type="button" onClick={() => openLine(purchaseMessage)}>複製購買訊息並加入 LINE <span>→</span></button>
      </section>
    </PageShell>
  );
}

interface ReportSession {
  token?: string;
  expiresAt: string;
  product: string;
  chapters: string[];
}

function BookWorkspace({ session }: { session: ReportSession }) {
  return (
    <section className="book-workspace">
      <div className="workspace-heading"><div><span className="status-pill">兌換成功</span><h1>《藏易閣 八字命書》</h1><p>命書資格已解鎖，有效至 {session.expiresAt.slice(0, 10)}。</p></div><button type="button" className="outline-button" onClick={() => window.print()}>列印／另存 PDF</button></div>
      <div className="report-framework-note"><strong>命書生成框架已就緒</strong><p>請先完成免費排盤並將命盤資料交給藏易閣。系統只會依既有規則產生章節；規則不足的部分會標示「待補充規則」，不自行編造結論。</p><a href="/#birth-form">前往免費排盤 →</a></div>
      <div className="book-report-pages">{BOOK_CHAPTERS.map((chapter) => <article key={chapter.number}><header><span>{chapter.number}</span><h2>{chapter.title}</h2></header><p>{chapter.detail}</p><div className="report-placeholder">等待命盤資料與對應規則生成</div></article>)}</div>
    </section>
  );
}

export function RedeemPage() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [message, setMessage] = useState("");
  const [session, setSession] = useState<ReportSession | null>(null);

  useEffect(() => {
    const token = sessionStorage.getItem("zangyige-book-session");
    if (!token) return;
    fetch(`/api/report-session?token=${encodeURIComponent(token)}`, { headers: { Accept: "application/json" } })
      .then(async (response) => response.ok ? response.json() : Promise.reject())
      .then((result) => setSession({ ...result, token }))
      .catch(() => sessionStorage.removeItem("zangyige-book-session"));
  }, []);

  const redeem = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const response = await fetch("/api/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "兌換失敗，請聯絡客服。");
      sessionStorage.setItem("zangyige-book-session", payload.token);
      setSession(payload);
      setCode("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      setStatus("error");
      setMessage(cause instanceof Error ? cause.message : "兌換失敗，請聯絡客服。");
      return;
    }
    setStatus("idle");
  };

  if (session) return <PageShell><BookWorkspace session={session} /></PageShell>;

  return (
    <PageShell>
      <section className="redeem-layout">
        <div className="redeem-copy"><span className="section-kicker">一次性兌換</span><h1>輸入你的<br />命書兌換碼</h1><p>付款經人工確認後，客服會從藏易閣官方 LINE 發送兌換碼。一筆訂單一碼，成功兌換後不能再次使用。</p><ul><li>完整代碼不會公開顯示</li><li>資料庫只保存不可逆雜湊</li><li>兌換後建立 30 天命書工作階段</li></ul></div>
        <form className="redeem-card" onSubmit={redeem}>
          <label>兌換碼<input autoCapitalize="characters" autoComplete="off" placeholder="ZY-XXXX-XXXX-XXXX-XXXX" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} /></label>
          {message && <p className="form-error" role="alert">{message}</p>}
          <button className="primary-button full-button" disabled={status === "loading" || !code.trim()}>{status === "loading" ? "正在驗證…" : "兌換完整命書"}</button>
          <button className="support-link" type="button" onClick={() => openLine("我的《藏易閣 八字命書》兌換碼需要客服協助。")}>兌換碼有問題？聯絡真人客服</button>
        </form>
      </section>
    </PageShell>
  );
}

export function ConsultationLandingPage() {
  const [topic, setTopic] = useState("事業與財運");
  const [questions, setQuestions] = useState("");
  const [preferredSlots, setPreferredSlots] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ id: string; summary: string } | null>(null);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!consent) return setError("請先確認同意送出最少必要的預約資料。");
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/appointments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, questions, preferredSlots }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "預約資料建立失敗。");
      const summary = `【藏易閣真人完整解盤】\n預約代號：${payload.id}\n服務：45 分鐘／NT$3,600\n主題：${topic}\n問題：${questions}\n希望時段：${preferredSlots}\n\n請客服協助確認付款與可預約時間。`;
      setResult({ id: payload.id, summary });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "預約資料建立失敗。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell>
      <section className="consultation-landing">
        <div className="consultation-intro"><span className="eyebrow"><i />真人老師親自處理</span><h1>真人完整解盤</h1><div className="service-metric"><strong>45 分鐘</strong><strong>NT$3,600</strong></div><p>聚焦你的實際問題，不是再生成一份更長的 AI 報告。可處理事業、財運、感情、婚姻、特定年份、大運與重要選擇。</p><a href="/#birth-form">還沒有命盤？先免費排盤 →</a></div>
        <form className="appointment-card" onSubmit={submit}>
          <h2>先整理你最想問的事</h2>
          <label>諮詢主題<select value={topic} onChange={(event) => setTopic(event.target.value)}><option>事業與財運</option><option>感情與婚姻</option><option>流年與重要年份</option><option>大運與人生方向</option><option>其他具體問題</option></select></label>
          <label>最想詢問的 1～3 個問題<textarea rows={5} maxLength={1200} value={questions} onChange={(event) => setQuestions(event.target.value)} placeholder="例如：我正在考慮換工作，想知道今年適合主動爭取，還是先穩定下來？" /></label>
          <label>希望預約日期／時段<textarea rows={3} maxLength={500} value={preferredSlots} onChange={(event) => setPreferredSlots(event.target.value)} placeholder="例如：平日晚上 19:00 後，可提供兩至三個時段" /></label>
          <label className="consent-row"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>我同意送出上述最少必要資料，供藏易閣確認付款與預約。</span></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {!result && <button className="primary-button full-button" disabled={submitting || !questions.trim() || !preferredSlots.trim()}>{submitting ? "正在建立預約資料…" : "整理預約資料"}</button>}
          {result && <div className="appointment-success"><strong>預約資料已建立：{result.id}</strong><p>下一步請把整理好的內容傳給藏易閣 LINE，由客服確認付款與時段。</p><button type="button" className="primary-button full-button" onClick={() => openLine(result.summary)}>複製資料並前往 LINE <span>→</span></button></div>}
          <small>不會保存完整命盤或聊天內容；只有你主動送出後才保存本次主題、問題與希望時段。</small>
        </form>
      </section>
    </PageShell>
  );
}
