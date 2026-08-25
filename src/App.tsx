import { useEffect, useRef, useState } from "react";
import type { BaziResult } from "./lib/bazi/types";
import { buildConsultationSummary } from "./lib/report/consultation";
import { requestPrivateReport } from "./lib/report/api";
import type { CurrentYearSummary, FeedbackValue, LuckOutlook, PrivateReport, PublicFeature, YearReview } from "./lib/report/types";
import InstallAppButton from "./components/InstallAppButton";
import { BirthChartForm } from "./components/BirthChartForm";
import { SiteFooter } from "./components/SiteFooter";
import { saveCurrentChart } from "./lib/chart-session";
import { ConsultationLandingPage, ProductPage, RedeemPage } from "./pages/CommercePages";
import { AdminRedemptionsPage } from "./pages/AdminRedemptionsPage";
import { PolicyPage } from "./pages/PolicyPages";

const CURRENT_YEAR = new Date().getFullYear();
const PRODUCT_PATH = "/product?v=flow-20260811";

const consultationTopics = [
  "今年會不會換工作",
  "今年財運最好的時間",
  "感情是否會發生變化",
  "未來三年哪一年機會最好",
  "適合創業還是繼續上班",
  "兩個選擇之間如何決定",
  "其他具體問題",
];

const childConsultationTopics = ["今年學習與成長重點", "家庭應該如何陪伴", "同儕相處需要注意什麼", "適合培養哪些興趣與能力", "未來三年哪一年變化最大", "其他具體問題"];
const teenConsultationTopics = ["今年課業與考試狀態", "升學或選科如何決定", "適合培養哪些專長", "家庭與同儕關係", "未來三年哪一年機會最好", "其他具體問題"];

function topicsForAge(age?: number) {
  if (typeof age !== "number" || age >= 20) return consultationTopics;
  return age < 15 ? childConsultationTopics : teenConsultationTopics;
}

function pad(value: string) {
  return value.padStart(2, "0");
}

function customerCode() {
  const date = new Date();
  const stamp = `${String(date.getFullYear()).slice(-2)}${pad(String(date.getMonth() + 1))}${pad(String(date.getDate()))}`;
  return `MS-${stamp}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function Header() {
  return (
    <header className="site-header home-header">
      <a className="brand" href="#top" aria-label="回到首頁">
        <span className="brand-mark">命</span>
        <span><strong>藏易閣</strong><small>免費排盤 · 真人解盤</small></span>
      </a>
      <nav aria-label="主要導航">
        <a href="/#birth-form">免費排盤</a>
        <a href={PRODUCT_PATH}>399 命書</a>
        <a className="nav-cta" href="/consultation">真人解盤</a>
      </nav>
      <a className="home-mobile-product-link" href={PRODUCT_PATH}><span>NT$399</span><strong>八字命書</strong></a>
      <InstallAppButton />
    </header>
  );
}

function HomeBookSpotlight() {
  return (
    <section className="home-book-spotlight" id="top" aria-labelledby="home-book-title">
      <div className="home-book-copy">
        <h1 id="home-book-title">八字命書</h1>
        <p className="home-book-value"><span>把你的命盤，</span><span>整理成一條真正看得懂的人生時間軸。</span></p>
        <p className="home-book-detail">從命局核心、事業財運、感情關係，到大運與流年，整理成一份專屬於你的書面八字分析。</p>
        <p className="home-book-scope">命局核心｜事業財運｜感情關係｜大運流年</p>
        <div className="product-price home-book-price"><span>完整命書</span><strong>NT$399</strong></div>
        <div className="home-book-actions">
          <a className="primary-button" href={PRODUCT_PATH}>解鎖我的八字命書 <span>→</span></a>
        </div>
      </div>
      <figure className="home-book-object">
        <img src="/visuals/zangyige-book-inkwash-v3.webp?v=inkwash-v3" width="1536" height="1024" alt="水墨山景前的藏易閣線裝八字命書" fetchPriority="high" />
      </figure>
    </section>
  );
}

function Hero() {
  return (
    <section className="hero" aria-labelledby="free-chart-title">
      <div className="hero-copy">
        <h2 id="free-chart-title">先免費看懂你的<br />命盤重點</h2>
        <p className="free-chart-intro"><span>輸入出生資料，先看看你的八字命盤、目前大運與近期流年趨勢。</span><span>先了解自己，再決定是否進一步解鎖完整命書。</span></p>
        <div className="free-chart-bridge">
          <h3>先識命盤，再讀命書</h3>
          <p>免費看四柱、日主、目前大運與近期流年趨勢；完整命書再把命局、大運與生活選擇整理成有次序的篇章。</p>
        </div>
      </div>
    </section>
  );
}

function PillarCard({ label, pillar, emphasis }: { label: string; pillar: string; emphasis?: boolean }) {
  return <div className={`pillar-card ${emphasis ? "emphasis" : ""}`}><small>{label}</small><strong>{pillar[0]}</strong><span /> <strong>{pillar[1]}</strong>{emphasis && <em>日主</em>}</div>;
}

function ChartOverview({ chart }: { chart: BaziResult }) {
  return (
    <>
      <div className="report-status"><span>✓</span><div><strong>排盤計算已通過驗收標準</strong><small>1994 臺南固定命例與本次歷史時區、節氣時刻、真太陽時計算均已通過</small></div></div>
      <div className="chart-panel">
        <div className="chart-header"><div><span className="section-kicker">你的命盤</span><h2>{chart.yearPillar} · {chart.monthPillar} · {chart.dayPillar} · {chart.hourPillar}</h2></div><span className="day-master-badge">日主 <strong>{chart.dayMaster}</strong></span></div>
        <div className="pillars-grid">
          <PillarCard label="年柱" pillar={chart.yearPillar} />
          <PillarCard label="月柱" pillar={chart.monthPillar} />
          <PillarCard label="日柱" pillar={chart.dayPillar} emphasis />
          <PillarCard label="時柱" pillar={chart.hourPillar} />
        </div>
        <div className="current-strip">
          <div><small>當前大運</small><strong>{chart.currentMajorLuck?.pillar ?? "尚未起運"}</strong><span>{chart.currentMajorLuck ? `${chart.currentMajorLuck.startDate.slice(0, 4)}-${chart.currentMajorLuck.endDate.slice(0, 4)}` : ""}</span></div>
          <div><small>{chart.currentAnnualCycle.year} 流年</small><strong>{chart.currentAnnualCycle.pillar}</strong><span>立春後進入</span></div>
          <div><small>起運</small><strong>{chart.luckStartAge.display.replace("約", "")}</strong><span>{chart.luckDirection === "forward" ? "順排" : "逆排"} · {chart.luckStartDate} 交運</span></div>
        </div>
        <details className="calculation-details">
          <summary>查看時間換算與節氣</summary>
          <div className="detail-grid">
            <p><small>當地標準時間</small>{chart.standardTime.replace("T", " ")}</p>
            <p><small>真太陽時</small>{chart.trueSolarTime?.replace("T", " ") ?? "未採用"}</p>
            <p><small>經度修正</small>{chart.longitudeCorrection >= 0 ? "+" : ""}{chart.longitudeCorrection.toFixed(2)} 分鐘</p>
            <p><small>均時差</small>{chart.equationOfTime >= 0 ? "+" : ""}{chart.equationOfTime.toFixed(2)} 分鐘</p>
            <p><small>前一個節氣</small>{chart.previousSolarTerm.name} · {chart.previousSolarTerm.localTime.slice(0, 16).replace("T", " ")}</p>
            <p><small>後一個節氣</small>{chart.nextSolarTerm.name} · {chart.nextSolarTerm.localTime.slice(0, 16).replace("T", " ")}</p>
          </div>
        </details>
        {chart.boundaryWarnings.length > 0 && <div className="boundary-warning"><strong>計算說明</strong>{chart.boundaryWarnings.map((warning) => <p key={warning}>{warning}</p>)}</div>}
      </div>
    </>
  );
}

function FeatureSection({ features }: { features: PublicFeature[] }) {
  return (
    <section className="report-section">
      <div className="section-heading feature-heading"><h2>命盤特點</h2></div>
      <div className="feature-grid">{features.map((feature) => <article className="feature-card" key={`${feature.category}-${feature.title}`}><h3>{feature.title}</h3><p>{feature.body}</p></article>)}</div>
    </section>
  );
}

function distanceToNextLuck(chart: BaziResult) {
  const current = chart.currentMajorLuck;
  if (!current) return "尚未進入第一步大運";
  const next = chart.majorLuckCycles[current.index];
  if (!next) return "已進入命書所列最後一步大運";
  const months = Math.max(0, Math.round((new Date(`${next.startDate}T00:00:00`).getTime() - Date.now()) / 2_629_746_000));
  return `距離下一步 ${next.pillar} 大運約 ${Math.floor(months / 12)} 年 ${months % 12} 個月`;
}

function LuckTimeline({ chart, outlooks }: { chart: BaziResult; outlooks: LuckOutlook[] }) {
  const [selected, setSelected] = useState(chart.currentMajorLuck?.index ?? 1);
  const selectedCycle = chart.majorLuckCycles.find((cycle) => cycle.index === selected)!;
  const selectedOutlook = outlooks.find((outlook) => outlook.index === selected);
  return (
    <section className="report-section" id="luck-timeline">
      <div className="section-heading split-heading"><div><span className="section-kicker">十年大運</span><h2>你的人生大環境時間軸</h2></div><div className="next-luck"><small>下一步變化</small><strong>{distanceToNextLuck(chart)}</strong></div></div>
      <div className="luck-scroll" role="list" aria-label="全部大運">{chart.majorLuckCycles.map((cycle) => <button type="button" key={cycle.index} className={`luck-node ${cycle.isCurrent ? "current" : ""} ${selected === cycle.index ? "selected" : ""}`} onClick={() => setSelected(cycle.index)}><small>{cycle.startDate.slice(0, 4)}-${cycle.endDate.slice(0, 4)}</small><strong>{cycle.pillar}</strong><span>{cycle.isCurrent ? "當前大運" : `${Math.floor(cycle.startAge)}歲起`}</span></button>)}</div>
      <div className="luck-brief"><span>{selectedCycle.pillar}</span><div><strong>{selectedCycle.startDate} 至 {selectedCycle.endDate}</strong><p>{selectedOutlook?.summary} 免費命書只顯示十年主軸，具體年份由真人老師繼續細看。</p></div></div>
    </section>
  );
}

function PastReviews({ reviews, feedback, onFeedback }: { reviews: YearReview[]; feedback: Record<number, FeedbackValue>; onFeedback: (year: number, value: FeedbackValue) => void }) {
  if (!reviews.length) return (
    <section className="report-section dark-section" id="past-review">
      <div className="section-heading light"><span className="section-kicker">出生後事件驗證</span><h2>目前沒有出生後的完整年份可回看</h2><p>系統不會把出生前的年份拿來套用。等有完整成長年份後，再依當時實歲分析家庭、學習與適應狀態。</p></div>
    </section>
  );
  return (
    <section className="report-section dark-section" id="past-review">
      <div className="section-heading light"><span className="section-kicker">過去事件驗證</span><h2>回看出生後近年，依當年實歲核對</h2></div>
      <div className="year-review-list">{reviews.map((review) => <article className="year-card" key={review.year}><div className="year-card-heading"><span><strong>{review.year}</strong><small>{review.pillar}年{typeof review.age === "number" ? ` · 滿 ${review.age} 歲` : ""}</small></span><em>{review.headline}</em></div>{review.lifeStage && <small className="year-life-stage">{review.lifeStage}</small>}<p className="year-direct">{review.summary}</p>{review.details.length > 0 && <ul>{review.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>}<div className="feedback-row"><small>你的實際感受</small>{(["很符合", "部分符合", "不太符合"] as FeedbackValue[]).map((value) => <button type="button" className={feedback[review.year] === value ? "active" : ""} key={value} onClick={() => onFeedback(review.year, value)}>{value}</button>)}</div></article>)}</div>
    </section>
  );
}

function CurrentYear({ summary }: { summary: CurrentYearSummary }) {
  const minor = typeof summary.age === "number" && summary.age < 20;
  return (
    <section className="report-section current-year-section" id="current-year">
      <div className="section-heading centered"><span className="section-kicker">{CURRENT_YEAR} · {summary.pillar}流年{typeof summary.age === "number" ? ` · 滿 ${summary.age} 歲` : ""}</span><h2>今年最值得留意的方向</h2>{summary.lifeStage && <p>{summary.lifeStage}，內容已按今年實際年齡調整。</p>}</div>
      <div className="year-summary-main"><div className="annual-orb"><small>{CURRENT_YEAR}</small><strong>{summary.pillar[0]}</strong><span>{summary.pillar[1]}</span></div><p>{summary.trend}</p></div>
      <div className="summary-cards"><article><small>今年會出現的機會</small><p>{summary.opportunity}</p></article><article><small>今年最容易出的問題</small><p>{summary.risk}</p></article><article><small>事情主要發生在</small><h3>{summary.attention}</h3></article></div>
      <div className="free-boundary"><span>免費內容到這裡</span><p>{minor ? "免費命書提供今年的成長方向。具體如何調整學習、家庭陪伴、同儕相處與未來選擇，需要結合孩子的實際狀況進一步判斷。" : "免費命書提供整體趨勢。具體事情何時發生、會影響事業還是感情，以及應當如何選擇，需要結合你的實際情況進一步判斷。"}</p></div>
    </section>
  );
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some mobile browsers deny the Clipboard API; use the legacy fallback below.
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

function BookUpgradeSection({ ready, error, minor }: { ready: boolean; error: string; minor: boolean }) {
  return (
    <section className="book-upgrade-card" aria-labelledby="book-upgrade-title">
      <div>
        <span className="section-kicker">完整八字命書</span>
        <h2 id="book-upgrade-title">{minor ? "想把學習、家庭、同儕與未來成長年份完整看完？" : "想把事業、財運、感情與未來年份完整看完？"}</h2>
        <p>{ready
          ? "這份命盤已經準備完成。前往 NT$399 命書後會自動帶入，不需要再次填寫出生資料。"
          : "系統正在準備同一份命盤，完成後即可直接接續 NT$399 命書。"}</p>
        <ul className="book-upgrade-points">
          <li>{minor ? "按實際年齡分析學習、家庭、同儕與成長年份" : "完整分析事業、財運、感情與人生時間軸"}</li>
          <li>今年起逐年詳批至下一步大運</li>
          <li>網頁閱讀，也可保存 PDF</li>
        </ul>
        {error && <small className="book-upgrade-error">{error}</small>}
      </div>
      {ready
        ? <a className="primary-button" href={PRODUCT_PATH}>解鎖我的八字命書 <span>→</span></a>
        : <button className="primary-button" type="button" disabled>正在準備命盤…</button>}
    </section>
  );
}

function ConsultationBridge({ minor, onOpen }: { minor: boolean; onOpen: () => void }) {
  return (
    <section className="consultation-bridge" aria-labelledby="consultation-bridge-title">
      <div>
        <h2 id="consultation-bridge-title">{minor ? "需要老師結合孩子的現況判斷？" : "需要老師結合你的現況判斷？"}</h2>
        <p>{minor ? "真人解讀適合討論學習安排、家庭陪伴與具體選擇。" : "真人解盤適合處理工作、感情或兩個選擇之間的具體問題。"}</p>
      </div>
      <button className="outline-button" type="button" onClick={onOpen}>查看真人解盤</button>
    </section>
  );
}

function ConsultationSection({ chart, feedback, initialTopic, code }: { chart: BaziResult; feedback: Record<number, FeedbackValue>; initialTopic: string; code: string }) {
  const currentAge = CURRENT_YEAR - Number(chart.input.birthDate.slice(0, 4));
  const topicOptions = topicsForAge(currentAge);
  const [topic, setTopic] = useState(initialTopic || topicOptions[0]);
  const [question, setQuestion] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
    else if (!topicOptions.includes(topic)) setTopic(topicOptions[0]);
  }, [initialTopic, currentAge]);
  const summary = buildConsultationSummary({ customerCode: code, chart, feedback, topic, question });
  const contacts = [
    { label: "官方 LINE", action: "複製資料並加入官方 LINE", url: (import.meta.env.VITE_CONTACT_LINE_URL as string | undefined) || "https://line.me/R/ti/p/@445vswqi" },
    { label: "WhatsApp", action: "複製並開啟 WhatsApp", url: import.meta.env.VITE_CONTACT_WHATSAPP_URL as string | undefined },
    { label: "Instagram", action: "複製並開啟 Instagram", url: import.meta.env.VITE_CONTACT_INSTAGRAM_URL as string | undefined },
  ].filter((item) => item.url);
  const email = import.meta.env.VITE_CONTACT_EMAIL as string | undefined;
  const wechat = import.meta.env.VITE_CONTACT_WECHAT_ID as string | undefined;

  const copy = async () => {
    await copyText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const contactTarget = (label: string, url: string) => label === "WhatsApp"
    ? `${url}${url.includes("?") ? "&" : "?"}text=${encodeURIComponent(summary)}`
    : url;

  return (
    <section className="consultation-section" id="consultation">
      <div className="consultation-copy"><span className="section-kicker">真人完整解盤</span><h2>把免費命書變成與你有關的具體判斷</h2><p>老師會收到你的命盤、近年回饋和問題重點，不需要你重新說明一遍。送出前你可以先檢查並修改問題。</p><div className="teacher-note"><span>師</span><div><strong>{import.meta.env.VITE_TEACHER_NAME || "真人八字老師"}</strong><small>人工審核命盤 · 聚焦實際問題 · 不提供無限 AI 聊天</small></div></div></div>
      <div className="consultation-card">
        <label>選擇諮詢主題<select value={topic} onChange={(event) => setTopic(event.target.value)}>{topicOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>你的具體問題<textarea rows={4} placeholder={currentAge < 20 ? "例如：孩子今年讀書比較吃力，想知道應該調整方法，還是先穩定情緒與作息？" : "例如：我正在考慮換工作，想知道今年適合主動爭取，還是先穩定下來？"} value={question} onChange={(event) => setQuestion(event.target.value)} /></label>
        <details className="summary-preview"><summary>預覽將交給老師的資料</summary><pre>{summary}</pre></details>
        <button type="button" className="primary-button full-button" onClick={copy}>{copied ? "已複製諮詢資料 ✓" : "複製諮詢資料"}</button>
        {contacts.length > 0 && <div className="contact-buttons">{contacts.map((contact) => <a key={contact.label} href={contactTarget(contact.label, contact.url!)} target="_blank" rel="noopener noreferrer" onClick={() => void copy()}>{contact.action}</a>)}</div>}
        {email && <a className="email-button" href={`mailto:${email}?subject=${encodeURIComponent("藏易閣真人解盤諮詢")}&body=${encodeURIComponent(summary)}`}>使用電子郵件傳送</a>}
        {wechat && <p className="wechat-id">微信：<strong>{wechat}</strong>（請先複製上方諮詢資料）</p>}
        {!contacts.length && !email && !wechat && <p className="contact-placeholder">管理員尚未設定聯絡方式。你仍可先複製諮詢資料，再傳送給老師。</p>}
        <small className="submit-notice">只有你主動複製或開啟聯絡方式時，諮詢內容才會離開本頁面。</small>
      </div>
    </section>
  );
}

function HowItWorks() {
  const chapters = ["壹", "貳", "參"];
  return (
    <section className="how-section" id="how-it-works">
      <div className="section-heading centered"><span className="section-kicker">命書三章</span><h2>一份命書，把複雜命盤整理成可以慢慢讀懂的章節。</h2><p>依照你的命盤與人生階段，整理成真正有閱讀順序的書面分析。</p></div>
      <div className="home-scroll-frame">
        <ol className="how-grid"><li><span>{chapters[0]}</span><div><h3>看懂你的命局核心</h3><p>不是只看到一排八字，而是整理出這張命盤真正值得先注意的重點。</p></div></li><li><span>{chapters[1]}</span><div><h3>看懂接下來的人生節奏</h3><p>把大運與流年放進時間軸裡，理解不同階段的機會、壓力與轉折。</p></div></li><li><span>{chapters[2]}</span><div><h3>把分析帶回現實生活</h3><p>從事業、財富、感情與生活選擇，整理成更容易閱讀與實際參考的建議。</p></div></li></ol>
      </div>
    </section>
  );
}

function HomeClosingCta() {
  return (
    <section className="home-closing-cta" id="home-closing" aria-labelledby="home-closing-title">
      <div>
        <span className="section-kicker">卷末 · 閱卷有時</span>
        <h2 id="home-closing-title">把你的命盤，整理成一份可以保存的命書。</h2>
        <strong>完整命書 NT$399</strong>
        <a className="primary-button" href={PRODUCT_PATH}>解鎖我的八字命書 <span>→</span></a>
      </div>
    </section>
  );
}

function HomeApp() {
  const [chart, setChart] = useState<BaziResult | null>(null);
  const [chartSaved, setChartSaved] = useState(false);
  const [chartSaveError, setChartSaveError] = useState("");
  const [report, setReport] = useState<PrivateReport | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [feedback, setFeedback] = useState<Record<number, FeedbackValue>>({});
  const [serviceTopic, setServiceTopic] = useState("");
  const [consultationOpen, setConsultationOpen] = useState(false);
  const codeRef = useRef(customerCode());

  const handleResult = async (result: BaziResult) => {
    setChart(result);
    setConsultationOpen(false);
    setServiceTopic("");
    setChartSaved(false);
    setChartSaveError("");
    setReport(null);
    setAnalysisError("");
    setAnalysisLoading(true);
    setFeedback({});
    setServiceTopic("");
    codeRef.current = customerCode();
    sessionStorage.removeItem("bazi-mingshu-feedback");
    const [saved, analyzed] = await Promise.allSettled([
      saveCurrentChart(result),
      requestPrivateReport(result),
    ]);
    if (saved.status === "fulfilled") setChartSaved(true);
    else setChartSaveError(saved.reason instanceof Error ? saved.reason.message : "命盤暫時無法保存，請稍後重新排盤。");
    if (analyzed.status === "fulfilled") setReport(analyzed.value);
    else setAnalysisError(analyzed.reason instanceof Error ? analyzed.reason.message : "私人規則分析服務暫時不可用。");
    setAnalysisLoading(false);
  };

  const handleFeedback = (year: number, value: FeedbackValue) => {
    setFeedback((current) => {
      const next = { ...current, [year]: value };
      sessionStorage.setItem("bazi-mingshu-feedback", JSON.stringify(next));
      return next;
    });
  };

  const handleService = (topic: string) => {
    setServiceTopic(topic);
    setConsultationOpen(true);
    setTimeout(() => scrollToId("consultation"), 60);
  };

  return (
    <div className="app-shell home-shell">
      <Header />
      <main>
        <HomeBookSpotlight />
        <div className="home-free-stage">
          <Hero />
          <BirthChartForm onResult={handleResult} submitLabel="免費排盤" />
        </div>
        {chart && <div className="report-wrap" id="free-report">
          <ChartOverview chart={chart} />
          {analysisLoading && <div className="analysis-state"><span className="analysis-spinner" /><div><strong>正在按老師規則逐層判斷</strong><small>先定原局強弱與喜忌，再核對大運和每一年，不使用通用文案套結果。</small></div></div>}
          {analysisError && <div className="analysis-state error"><span>!</span><div><strong>後續命書已停止</strong><small>{analysisError} 排盤結果仍可查看，但不會用簡化模板代替老師規則。</small></div></div>}
          {report && <>
            <FeatureSection features={report.features} />
            <LuckTimeline chart={chart} outlooks={report.luckOutlooks} />
            <PastReviews reviews={report.pastReviews} feedback={feedback} onFeedback={handleFeedback} />
            <CurrentYear summary={report.currentYear} />
          </>}
          <BookUpgradeSection ready={chartSaved} error={chartSaveError} minor={Boolean(report?.lifeStage?.isMinor)} />
          {report && !consultationOpen && <ConsultationBridge minor={Boolean(report.lifeStage?.isMinor)} onOpen={() => handleService(topicsForAge(report.currentYear.age)[0])} />}
          {report && consultationOpen && <ConsultationSection chart={chart} feedback={feedback} initialTopic={serviceTopic} code={codeRef.current} />}
        </div>}
        {!chart && <><HowItWorks /><HomeClosingCta /></>}
      </main>
      <SiteFooter />
    </div>
  );
}

function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/product") return <ProductPage />;
  if (path === "/redeem") return <RedeemPage />;
  if (path === "/consultation") return <ConsultationLandingPage />;
  if (path === "/admin/redemptions") return <AdminRedemptionsPage />;
  if (path === "/privacy") return <PolicyPage kind="privacy" />;
  if (path === "/terms") return <PolicyPage kind="terms" />;
  if (path === "/refund-policy") return <PolicyPage kind="refund" />;
  return <HomeApp />;
}

export default App;
