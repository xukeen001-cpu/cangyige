import { useEffect, useState } from "react";
import { BirthChartForm } from "../components/BirthChartForm";
import type { BaziResult } from "../lib/bazi/types";
import {
  clearCurrentChart,
  currentChartToken,
  loadCurrentChart,
  saveCurrentChart,
  type SavedChartSummary,
} from "../lib/chart-session";

const LINE_CHAT_URL = "https://line.me/R/oaMessage/%40445vswqi/?";
const REPORT_TOKEN_KEY = "zangyige-book-session";
const PRODUCT_PATH = "/product?v=flow-20260811";
const REDEEM_PATH = "/redeem?v=flow-20260811";

const BOOK_CHAPTERS = [
  { number: "卷首", title: "溫度卷首語", detail: "把命理變成理解自己與順勢選擇的工具", coverage: "依目前命盤生成" },
  { number: "01", title: "核心命盤密碼", detail: "日元、月令格局、第一用神、第二喜神與命局高光", coverage: "依目前命盤生成" },
  { number: "02", title: "人生關鍵領域", detail: "事業財富、感情婚姻、伴侶類型與隱性天賦", coverage: "依目前命盤生成" },
  { number: "03", title: "歲運與流年導航", detail: "過去三年驗證、當前大運與未來三年逐年精批", coverage: "依目前命盤生成" },
  { number: "04", title: "專屬開運方案", detail: "幸運數字、人脈互補、顏色方位與落地行動", coverage: "依喜忌用神生成" },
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
  void copyText(message).finally(() => window.open(`${LINE_CHAT_URL}${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer"));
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
        <a href={PRODUCT_PATH}>399 命書</a>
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

function useSavedChart() {
  const [chart, setChart] = useState<SavedChartSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadCurrentChart()
      .then(setChart)
      .catch((cause) => setError(cause instanceof Error ? cause.message : "無法讀取目前命盤。"))
      .finally(() => setLoading(false));
  }, []);

  const create = async (result: BaziResult) => {
    setLoading(true);
    setError("");
    try {
      setChart(await saveCurrentChart(result));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "命盤保存失敗，請稍後再試。");
      throw cause;
    } finally {
      setLoading(false);
    }
  };

  const change = () => {
    clearCurrentChart();
    setChart(null);
    setError("");
    window.setTimeout(() => document.getElementById("book-birth-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  return { chart, loading, error, create, change };
}

function ChartConfirmation({ chart, onChange, children }: { chart: SavedChartSummary; onChange: () => void; children?: React.ReactNode }) {
  return (
    <div className="chart-confirmation-card">
      <div className="chart-ready-heading"><span>✓</span><div><strong>您的命盤資料已準備完成</strong><small>後續會使用這一份命盤，不需要再次輸入出生資料。</small></div></div>
      <dl>
        <div><dt>出生日期</dt><dd>{chart.birthDate}</dd></div>
        <div><dt>出生時間</dt><dd>{chart.birthTime}</dd></div>
        <div><dt>性別</dt><dd>{chart.gender === "male" ? "男" : "女"}</dd></div>
        <div><dt>出生地</dt><dd>{chart.birthLocation}</dd></div>
        <div><dt>真太陽時</dt><dd>{chart.trueSolarTime ? chart.trueSolarTime.slice(11, 16) : "未採用"}</dd></div>
        <div><dt>四柱</dt><dd>{chart.yearPillar}　{chart.monthPillar}　{chart.dayPillar}　{chart.hourPillar}</dd></div>
      </dl>
      <small className="chart-reference">命盤資料代號：{chart.reference}</small>
      <div className="chart-confirmation-actions">
        {children}
        <button className="outline-button" type="button" onClick={onChange}>更換命盤</button>
      </div>
    </div>
  );
}

export function ProductPage() {
  const saved = useSavedChart();
  const purchaseMessage = `我要購買《藏易閣 八字命書》NT$399，請提供人工匯款說明。${saved.chart ? `\n命盤資料代號：${saved.chart.reference}` : ""}`;
  const beginPurchase = () => {
    if (saved.chart) openLine(purchaseMessage);
    else document.getElementById("book-birth-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <PageShell>
      <section className="commerce-hero product-hero">
        <div>
          <span className="eyebrow"><i />專屬命盤 · 四大深度部分 · 未來三年精批</span>
          <h1>《藏易閣<br />八字命書》</h1>
          <p>不是把免費內容拉長，而是把命盤、大運、流年與人生時間軸整理成可閱讀、可保存的完整命書。</p>
          <div className="product-price"><strong>NT$399</strong><span>一次購買 · 網頁命書 · PDF 版型</span></div>
          <div className="commerce-actions">
            <button className="primary-button" type="button" onClick={beginPurchase}>{saved.chart ? "到 LINE 取得付款說明" : "先準備我的命盤"} <span>→</span></button>
            <a className="outline-link" href={REDEEM_PATH}>我已有兌換碼</a>
          </div>
          <small className="commerce-note">付款採人工銀行匯款。銀行帳號只由 LINE 官方帳號提供，不寫在公開網站中。</small>
        </div>
        <div className="book-cover" aria-label="藏易閣八字命書封面示意"><span>藏易閣</span><strong>八字<br />命書</strong><small>命盤 · 大運 · 流年 · 人生時間軸</small></div>
      </section>

      <section className="commerce-section chart-gate-section" id="current-chart">
        {saved.loading && <div className="chart-gate-loading"><span className="analysis-spinner" /><strong>正在讀取目前命盤…</strong></div>}
        {!saved.loading && saved.chart && <ChartConfirmation chart={saved.chart} onChange={saved.change}>
          <button className="primary-button" type="button" onClick={() => openLine(purchaseMessage)}>確認使用此命盤 <span>→</span></button>
        </ChartConfirmation>}
        {!saved.loading && !saved.chart && <BirthChartForm
          compact
          sectionId="book-birth-form"
          resultScrollId="current-chart"
          kicker="準備命盤"
          title="只需輸入一次出生資料"
          description="若你是從 LINE 直接進入，請在這裡完成排盤；之後付款與兌換都會沿用同一份命盤。"
          submitLabel="排盤並使用這份資料"
          onResult={saved.create}
        />}
        {saved.error && <p className="form-error chart-gate-error" role="alert">{saved.error}</p>}
      </section>

      <section className="commerce-section">
        <div className="section-heading centered"><span className="section-kicker">完整內容</span><h2>每一部分都使用你的命盤</h2><p>從用神、事業財富與感情，到過去驗證、未來三年及開運方案，全部依同一份命盤逐層整理。</p></div>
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
        <button className="primary-button" type="button" onClick={beginPurchase}>{saved.chart ? "複製購買訊息並加入 LINE" : "先完成出生資料"} <span>→</span></button>
      </section>
    </PageShell>
  );
}

interface ReportSession {
  token?: string;
  expiresAt: string;
  product: string;
  chapters: string[];
  chart: SavedChartSummary;
  report: {
    generatedAt: string;
    ruleVersion: string;
    chapters: Array<{
      number: string;
      title: string;
      lead: string;
      sections: Array<{ heading: string; body: string; badge?: string; bullets?: string[] }>;
    }>;
  };
}

function BookWorkspace({ session }: { session: ReportSession }) {
  return (
    <section className="book-workspace">
      <div className="workspace-heading"><div><span className="status-pill">兌換成功</span><h1>《藏易閣 八字命書》</h1><p>命書資格已解鎖，有效至 {session.expiresAt.slice(0, 10)}。</p></div><button type="button" className="outline-button" onClick={() => window.print()}>列印／另存 PDF</button></div>
      <div className="report-framework-note"><strong>你的專屬命盤</strong><p>{session.chart.birthDate} {session.chart.birthTime}，{session.chart.birthLocation}，四柱為 {session.chart.yearPillar}、{session.chart.monthPillar}、{session.chart.dayPillar}、{session.chart.hourPillar}。</p></div>
      <div className="book-report-pages">{session.report.chapters.map((chapter) => <article key={chapter.number}><header><span>{chapter.number}</span><h2>{chapter.title}</h2></header><p className="paid-chapter-lead">{chapter.lead}</p><div className="paid-chapter-sections">{chapter.sections.map((section) => <section key={section.heading}>{section.badge && <span className="paid-section-badge">{section.badge}</span>}<h3>{section.heading}</h3>{section.body && <p>{section.body}</p>}{section.bullets?.length ? <ul>{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul> : null}</section>)}</div></article>)}</div>
    </section>
  );
}

export function RedeemPage() {
  const saved = useSavedChart();
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [message, setMessage] = useState("");
  const [session, setSession] = useState<ReportSession | null>(null);

  useEffect(() => {
    const token = localStorage.getItem(REPORT_TOKEN_KEY);
    if (!token) return;
    fetch("/api/report-session", { headers: { Accept: "application/json", "X-Report-Token": token } })
      .then(async (response) => response.ok ? response.json() : Promise.reject())
      .then((result) => setSession({ ...result, token }))
      .catch(() => localStorage.removeItem(REPORT_TOKEN_KEY));
  }, []);

  const redeem = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const chartToken = currentChartToken();
      if (!chartToken || !saved.chart) throw new Error("請先確認出生資料並完成排盤，再輸入兌換碼。");
      const response = await fetch("/api/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, chartToken }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "兌換失敗，請聯絡客服。");
      localStorage.setItem(REPORT_TOKEN_KEY, payload.token);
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
        <div className="redeem-copy"><span className="section-kicker">一次性兌換</span><h1>{saved.chart ? <>確認命盤<br />輸入兌換碼</> : <>先準備命盤<br />再輸入兌換碼</>}</h1><p>付款經人工確認後，客服會從藏易閣官方 LINE 發送兌換碼。一筆訂單一碼，只能綁定一份命盤並生成一次完整命書。</p><ul><li>不用複製或貼上命盤文字</li><li>兌換碼與這份命盤一對一綁定</li><li>兌換後建立 30 天命書工作階段</li></ul></div>
        <div className="redeem-flow-column">
          {saved.loading && <div className="chart-gate-loading"><span className="analysis-spinner" /><strong>正在讀取目前命盤…</strong></div>}
          {!saved.loading && !saved.chart && <BirthChartForm
            compact
            sectionId="book-birth-form"
            resultScrollId=""
            kicker="尚未找到命盤"
            title="請先輸入出生資料"
            description="系統會自動排盤並保存；下一步只需輸入客服提供的兌換碼。"
            submitLabel="排盤並繼續兌換"
            onResult={saved.create}
          />}
          {!saved.loading && saved.chart && <ChartConfirmation chart={saved.chart} onChange={saved.change} />}
          {saved.error && <p className="form-error" role="alert">{saved.error}</p>}
          {saved.chart && <form className="redeem-card" onSubmit={redeem}>
            <label>兌換碼<input autoCapitalize="characters" autoComplete="off" placeholder="ZY-XXXX-XXXX-XXXX-XXXX" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} /></label>
            {message && <p className="form-error" role="alert">{message}</p>}
            <button className="primary-button full-button" disabled={status === "loading" || !code.trim()}>{status === "loading" ? "正在驗證並產生命書…" : "兌換並產生完整命書"}</button>
            <button className="support-link" type="button" onClick={() => openLine("兌換碼／真人客服：我的《藏易閣 八字命書》兌換碼需要協助。")}>兌換碼有問題？開啟 LINE 真人客服</button>
          </form>}
        </div>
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
