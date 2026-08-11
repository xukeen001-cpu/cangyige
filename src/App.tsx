import { useEffect, useRef, useState } from "react";
import { CITY_LOCATIONS, COUNTRIES, citiesForCountry, type CityLocation } from "./data/cities";
import { calculateBazi } from "./lib/bazi/engine";
import { runEngineAcceptance } from "./lib/bazi/acceptance";
import type { BaziInput, BaziResult } from "./lib/bazi/types";
import { buildConsultationSummary } from "./lib/report/consultation";
import { requestPrivateReport } from "./lib/report/api";
import type { CurrentYearSummary, FeedbackValue, LuckOutlook, PrivateReport, PublicFeature, YearReview } from "./lib/report/types";
import InstallAppButton from "./components/InstallAppButton";
import { ConsultationLandingPage, ProductPage, RedeemPage } from "./pages/CommercePages";
import { AdminRedemptionsPage } from "./pages/AdminRedemptionsPage";

const CURRENT_YEAR = new Date().getFullYear();
const ENGINE_ACCEPTANCE = runEngineAcceptance();
const DEFAULT_COUNTRY = "臺灣";
const DEFAULT_CITY = "臺南市";

interface FormState {
  year: string;
  month: string;
  day: string;
  time: string;
  country: string;
  city: string;
  gender: "male" | "female";
  useTrueSolarTime: boolean;
}

const emptyForm: FormState = {
  year: "",
  month: "",
  day: "",
  time: "",
  country: DEFAULT_COUNTRY,
  city: DEFAULT_CITY,
  gender: "male",
  useTrueSolarTime: true,
};

const consultationTopics = [
  "今年會不會換工作",
  "今年財運最好的時間",
  "感情是否會發生變化",
  "未來三年哪一年機會最好",
  "適合創業還是繼續上班",
  "兩個選擇之間如何決定",
  "其他具體問題",
];

const serviceButtons = ["預約真人完整解盤", "諮詢今年運勢", "諮詢未來三年", "諮詢事業財運", "諮詢婚姻感情"];

const serviceTopicMap: Record<string, string> = {
  預約真人完整解盤: consultationTopics[0],
  諮詢今年運勢: consultationTopics[0],
  諮詢未來三年: consultationTopics[3],
  諮詢事業財運: consultationTopics[1],
  諮詢婚姻感情: consultationTopics[2],
};

function pad(value: string) {
  return value.padStart(2, "0");
}

function cityFor(form: FormState): CityLocation | undefined {
  return CITY_LOCATIONS.find((item) => item.country === form.country && item.city === form.city);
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
    <header className="site-header">
      <a className="brand" href="#top" aria-label="回到首頁">
        <span className="brand-mark">命</span>
        <span><strong>藏易閣</strong><small>免費排盤 · 真人解盤</small></span>
      </a>
      <nav aria-label="主要導航">
        <a href="/#birth-form">免費排盤</a>
        <a href="/product">399 命書</a>
        <a className="nav-cta" href="/consultation">真人解盤</a>
      </nav>
      <InstallAppButton />
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-copy">
        <span className="eyebrow"><i />準確排盤 · 近年回看 · 真人審核</span>
        <h1>免費查看你的八字、<br />大運與近年趨勢</h1>
        <p>結合出生地點與真太陽時準確排盤。深度事業、財運、婚姻與未來年份分析，由真人老師親自審核。</p>
        <div className="hero-actions">
          <button className="primary-button" onClick={() => scrollToId("birth-form")}>開始免費排盤 <span>→</span></button>
          <span className="privacy-inline">無需註冊 · 即時計算 · 不長期保存</span>
        </div>
      </div>
      <div className="hero-visual" aria-label="四柱命盤示意">
        <div className="orbit orbit-one" />
        <div className="orbit orbit-two" />
        <div className="hero-seal">命書</div>
        <div className="pillar-demo pillar-demo-one"><small>年柱</small><strong>甲</strong><strong>戌</strong></div>
        <div className="pillar-demo pillar-demo-two"><small>月柱</small><strong>己</strong><strong>巳</strong></div>
        <div className="pillar-demo pillar-demo-three"><small>日柱</small><strong>庚</strong><strong>戌</strong></div>
        <div className="pillar-demo pillar-demo-four"><small>時柱</small><strong>庚</strong><strong>辰</strong></div>
      </div>
    </section>
  );
}

function BirthForm({ onResult }: { onResult: (result: BaziResult) => void }) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState("");
  const location = cityFor(form);
  const countryCities = citiesForCountry(form.country);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const changeCountry = (country: string) => {
    const city = citiesForCountry(country)[0];
    setForm((current) => ({ ...current, country, city: city?.city ?? "" }));
    setError("");
  };

  const useDemo = () => {
    setForm({
      year: "1994", month: "5", day: "24", time: "08:35",
      country: "臺灣", city: "臺南市", gender: "male", useTrueSolarTime: true,
    });
    setError("");
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ENGINE_ACCEPTANCE.passed) {
      setError("排盤引擎未通過 1994 臺南固定命例驗收，系統已停止生成後續命書。請聯絡管理員檢查版本。");
      return;
    }
    if (!form.year || !form.month || !form.day || !form.time || !location) {
      setError("請完整填寫出生日期、時間和城市。");
      return;
    }
    const input: BaziInput = {
      birthDate: `${form.year}-${pad(form.month)}-${pad(form.day)}`,
      birthTime: form.time,
      birthLocation: `${form.country}${form.city}`,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone,
      gender: form.gender,
      useTrueSolarTime: form.useTrueSolarTime,
      targetYear: CURRENT_YEAR,
      coordinateSource: "city-center",
    };
    try {
      const result = calculateBazi(input);
      onResult(result);
      setTimeout(() => scrollToId("free-report"), 80);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "排盤失敗，請檢查輸入資料。");
    }
  };

  return (
    <section className="form-section" id="birth-form">
      <div className="section-heading centered">
        <span className="section-kicker">第一步</span>
        <h2>填寫出生資料</h2>
        <p>第一版僅接受國曆／公曆。時間越準確，節氣與時柱判斷越可靠。</p>
      </div>
      <form className="birth-card" onSubmit={submit} noValidate>
        <div className="form-card-topline">
          <span>國曆出生資料</span>
          <button type="button" className="text-button" onClick={useDemo}>填入臺南驗收示例</button>
        </div>
        <div className="form-grid date-grid">
          <label>出生年份<input inputMode="numeric" min="1901" max="2100" placeholder="例如 1994" value={form.year} onChange={(event) => update("year", event.target.value)} /></label>
          <label>出生月份<select value={form.month} onChange={(event) => update("month", event.target.value)}><option value="">月份</option>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} 月</option>)}</select></label>
          <label>出生日期<select value={form.day} onChange={(event) => update("day", event.target.value)}><option value="">日期</option>{Array.from({ length: 31 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} 日</option>)}</select></label>
          <label>出生時間<input type="time" value={form.time} onChange={(event) => update("time", event.target.value)} /></label>
        </div>
        <div className="form-grid location-grid">
          <label>出生國家或地區<select value={form.country} onChange={(event) => changeCountry(event.target.value)}>{COUNTRIES.map((country) => <option key={country}>{country}</option>)}</select></label>
          <label>出生城市<select value={form.city} onChange={(event) => update("city", event.target.value)}>{countryCities.map((city) => <option key={city.city}>{city.city}</option>)}</select></label>
        </div>
        {location && <div className="location-detected"><span>✓</span> 已自動採用 {location.city} 市中心座標 {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)} 與歷史時區 {location.timezone}</div>}
        <fieldset className="choice-field">
          <legend>性別</legend>
          <label className={form.gender === "male" ? "selected" : ""}><input type="radio" name="gender" checked={form.gender === "male"} onChange={() => update("gender", "male")} />男</label>
          <label className={form.gender === "female" ? "selected" : ""}><input type="radio" name="gender" checked={form.gender === "female"} onChange={() => update("gender", "female")} />女</label>
        </fieldset>
        <label className="solar-toggle">
          <input type="checkbox" checked={form.useTrueSolarTime} onChange={(event) => update("useTrueSolarTime", event.target.checked)} />
          <span className="toggle-track"><i /></span>
          <span><strong>採用真太陽時</strong><small>系統會根據出生地點修正當地實際太陽時間，使時柱計算更加準確。</small></span>
        </label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-button submit-button" type="submit">生成我的免費命書 <span>→</span></button>
        <p className="form-privacy">點擊生成後，資料會交給同站私人規則服務即時分析；服務不建立客戶檔案，也不長期保存出生資料。</p>
      </form>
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
          <div><small>當前大運</small><strong>{chart.currentMajorLuck?.pillar ?? "尚未起運"}</strong><span>{chart.currentMajorLuck ? `${chart.currentMajorLuck.startDate.slice(0, 4)}—${chart.currentMajorLuck.endDate.slice(0, 4)}` : ""}</span></div>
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
      <div className="section-heading"><span className="section-kicker">命盤特點</span><h2>先看最容易被你驗證的部分</h2><p>這裡直接說明你的表現和現實傾向，不展示規則名稱、十神標籤或內部推導過程。</p></div>
      <div className="feature-grid">{features.map((feature, index) => <article className="feature-card" key={`${feature.category}-${feature.title}`}><span className="feature-number">0{index + 1}</span><small>{feature.category}</small><h3>{feature.title}</h3><p>{feature.body}</p></article>)}</div>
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
      <div className="luck-scroll" role="list" aria-label="全部大運">{chart.majorLuckCycles.map((cycle) => <button type="button" key={cycle.index} className={`luck-node ${cycle.isCurrent ? "current" : ""} ${selected === cycle.index ? "selected" : ""}`} onClick={() => setSelected(cycle.index)}><small>{cycle.startDate.slice(0, 4)}—{cycle.endDate.slice(0, 4)}</small><strong>{cycle.pillar}</strong><span>{cycle.isCurrent ? "當前大運" : `${Math.floor(cycle.startAge)}歲起`}</span></button>)}</div>
      <div className="luck-brief"><span>{selectedCycle.pillar}</span><div><strong>{selectedCycle.startDate} 至 {selectedCycle.endDate}</strong><p>{selectedOutlook?.summary} 免費命書只顯示十年主軸，具體年份由真人老師繼續細看。</p></div></div>
    </section>
  );
}

function PastReviews({ reviews, feedback, onFeedback }: { reviews: YearReview[]; feedback: Record<number, FeedbackValue>; onFeedback: (year: number, value: FeedbackValue) => void }) {
  return (
    <section className="report-section dark-section" id="past-review">
      <div className="section-heading light"><span className="section-kicker">過去事件驗證</span><h2>回看最近五年，逐年核對實際結果</h2><p>每年只保留最明顯的結論，不顯示內部規則、十神名稱或推理依據。你的回饋只保存在目前的瀏覽器工作階段。</p></div>
      <div className="year-review-list">{reviews.map((review) => <article className="year-card" key={review.year}><div className="year-card-heading"><span><strong>{review.year}</strong><small>{review.pillar}年</small></span><em>{review.headline}</em></div><p className="year-direct">{review.summary}</p>{review.details.length > 0 && <ul>{review.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>}<div className="feedback-row"><small>你的實際感受</small>{(["很符合", "部分符合", "不太符合"] as FeedbackValue[]).map((value) => <button type="button" className={feedback[review.year] === value ? "active" : ""} key={value} onClick={() => onFeedback(review.year, value)}>{value}</button>)}</div></article>)}</div>
    </section>
  );
}

function CurrentYear({ summary, onService }: { summary: CurrentYearSummary; onService: (topic: string) => void }) {
  return (
    <section className="report-section current-year-section" id="current-year">
      <div className="section-heading centered"><span className="section-kicker">{CURRENT_YEAR} · {summary.pillar}流年</span><h2>今年最值得留意的方向</h2></div>
      <div className="year-summary-main"><div className="annual-orb"><small>{CURRENT_YEAR}</small><strong>{summary.pillar[0]}</strong><span>{summary.pillar[1]}</span></div><p>{summary.trend}</p></div>
      <div className="summary-cards"><article><small>今年會出現的機會</small><p>{summary.opportunity}</p></article><article><small>今年最容易出的問題</small><p>{summary.risk}</p></article><article><small>事情主要發生在</small><h3>{summary.attention}</h3></article></div>
      <div className="free-boundary"><span>免費內容到這裡</span><p>免費命書提供整體趨勢。具體事情何時發生、會影響事業還是感情，以及應當如何選擇，需要結合你的實際情況進一步判斷。</p></div>
      <div className="service-choices"><h3>你最想繼續了解什麼？</h3><div>{serviceButtons.map((label, index) => <button className={index === 0 ? "primary-button" : "outline-button"} type="button" key={label} onClick={() => onService(label)}>{label}{index === 0 && <span>→</span>}</button>)}</div></div>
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

function ConsultationSection({ chart, feedback, initialTopic, code }: { chart: BaziResult; feedback: Record<number, FeedbackValue>; initialTopic: string; code: string }) {
  const [topic, setTopic] = useState(initialTopic || consultationTopics[0]);
  const [question, setQuestion] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
  }, [initialTopic]);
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
        <label>選擇諮詢主題<select value={topic} onChange={(event) => setTopic(event.target.value)}>{consultationTopics.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>你的具體問題<textarea rows={4} placeholder="例如：我正在考慮換工作，想知道今年適合主動爭取，還是先穩定下來？" value={question} onChange={(event) => setQuestion(event.target.value)} /></label>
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
  return (
    <section className="how-section" id="how-it-works">
      <div className="section-heading centered"><span className="section-kicker">服務邊界</span><h2>免費排盤建立基礎，真人判斷解決具體問題</h2></div>
      <div className="how-grid"><article><span>01</span><h3>確定性排盤</h3><p>歷史時區、經度修正、均時差、節氣與大運都由程式計算，不靠模型猜測。</p></article><article><span>02</span><h3>免費驗證</h3><p>先看命盤明顯特點、全部大運和過去五年，判斷內容是否與你的經歷相符。</p></article><article><span>03</span><h3>真人深度判斷</h3><p>具體月份、關鍵選擇、事業財運與婚姻問題，由真人老師結合實際情況審核。</p></article></div>
    </section>
  );
}

function Footer() {
  return <footer><div className="brand footer-brand"><span className="brand-mark">藏</span><span><strong>藏易閣</strong><small>免費排盤與真人解盤</small></span></div><p>本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。</p><small>© {CURRENT_YEAR} 藏易閣 · 隱私優先的本地排盤</small></footer>;
}

function HomeApp() {
  const [chart, setChart] = useState<BaziResult | null>(null);
  const [report, setReport] = useState<PrivateReport | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [feedback, setFeedback] = useState<Record<number, FeedbackValue>>({});
  const [serviceTopic, setServiceTopic] = useState("");
  const codeRef = useRef(customerCode());

  const handleResult = async (result: BaziResult) => {
    setChart(result);
    setReport(null);
    setAnalysisError("");
    setAnalysisLoading(true);
    setFeedback({});
    setServiceTopic("");
    codeRef.current = customerCode();
    sessionStorage.removeItem("bazi-mingshu-feedback");
    try {
      setReport(await requestPrivateReport(result));
    } catch (cause) {
      setAnalysisError(cause instanceof Error ? cause.message : "私人規則分析服務暫時不可用。");
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleFeedback = (year: number, value: FeedbackValue) => {
    setFeedback((current) => {
      const next = { ...current, [year]: value };
      sessionStorage.setItem("bazi-mingshu-feedback", JSON.stringify(next));
      return next;
    });
  };

  const handleService = (topic: string) => {
    setServiceTopic(serviceTopicMap[topic] ?? consultationTopics[0]);
    setTimeout(() => scrollToId("consultation"), 60);
  };

  return (
    <div className="app-shell">
      <Header />
      <main>
        <Hero />
        <BirthForm onResult={handleResult} />
        {chart && <div className="report-wrap" id="free-report">
          <ChartOverview chart={chart} />
          {analysisLoading && <div className="analysis-state"><span className="analysis-spinner" /><div><strong>正在按老師規則逐層判斷</strong><small>先定原局強弱與喜忌，再核對大運和每一年，不使用通用文案套結果。</small></div></div>}
          {analysisError && <div className="analysis-state error"><span>!</span><div><strong>後續命書已停止</strong><small>{analysisError} 排盤結果仍可查看，但不會用簡化模板代替老師規則。</small></div></div>}
          {report && <>
            <FeatureSection features={report.features} />
            <LuckTimeline chart={chart} outlooks={report.luckOutlooks} />
            <PastReviews reviews={report.pastReviews} feedback={feedback} onFeedback={handleFeedback} />
            <CurrentYear summary={report.currentYear} onService={handleService} />
            <ConsultationSection chart={chart} feedback={feedback} initialTopic={serviceTopic} code={codeRef.current} />
          </>}
        </div>}
        {!chart && <HowItWorks />}
      </main>
      <Footer />
    </div>
  );
}

function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/product") return <ProductPage />;
  if (path === "/redeem") return <RedeemPage />;
  if (path === "/consultation") return <ConsultationLandingPage />;
  if (path === "/admin/redemptions") return <AdminRedemptionsPage />;
  return <HomeApp />;
}

export default App;
