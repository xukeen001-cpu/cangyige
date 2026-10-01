import { useEffect, useRef, useState } from "react";
import type { BaziResult } from "./lib/bazi/types";
import { BRANCH_ELEMENT, HIDDEN_STEMS, STEM_META } from "./lib/bazi/constants";
import { tenGod } from "./lib/bazi/engine";
import { analyzePillarRelations, elementLabel, presentPillars } from "./lib/bazi/presentation";
import { buildConsultationSummary } from "./lib/report/consultation";
import { requestPrivateReport, requestSavedPrivateReport } from "./lib/report/api";
import type { FeedbackValue, PrivateReport, ReportPoint, StandardizedFeature, YearReview } from "./lib/report/types";
import InstallAppButton from "./components/InstallAppButton";
import { InkAtmosphere } from "./components/InkAtmosphere";
import { trackEvent } from "./lib/analytics";
import { ElementEnergy } from "./components/ElementEnergy";
import { BirthChartForm } from "./components/BirthChartForm";
import { SiteFooter } from "./components/SiteFooter";
import { saveCurrentChart, setSavedChartDisplayName } from "./lib/chart-session";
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
    <section className="home-book-spotlight" id="book-intro" aria-labelledby="home-book-title">
      <div className="home-book-copy">
        <h2 id="home-book-title">八字命書</h2>
        <p className="home-book-value"><span>把你的命盤，</span><span>整理成一條真正看得懂的人生時間軸。</span></p>
        <p className="home-book-detail">從命局核心、事業財運、感情關係，到大運與流年，整理成一份專屬於你的書面八字分析。</p>
        <p className="home-book-scope">命局核心｜事業財運｜感情關係｜大運流年</p>
        <div className="product-price home-book-price"><span>完整命書</span><strong>NT$399</strong></div>
        <div className="home-book-actions">
          <a className="primary-button" href={PRODUCT_PATH}>解鎖我的八字命書 <span>→</span></a>
        </div>
      </div>
      <figure className="home-book-object">
        <img src="/visuals/zangyige-book-antique-v1.webp" width="1536" height="1024" alt="水墨山景前的藏易閣線裝八字命書" />
      </figure>
    </section>
  );
}

function Hero() {
  return (
    <section className="hero free-v2-hero" id="top" aria-labelledby="free-chart-title">
      <div className="hero-copy">
        <p className="free-v2-brand-line">藏易閣 · 個人八字排盤</p>
        <h1 id="free-chart-title">看懂自己的八字，<br />先從命盤開始</h1>
        <p className="free-chart-intro">免費排出四柱、十神、命局結構與目前運勢，先看看自己的八字到底是什麼樣子。</p>
        <div className="free-v2-actions">
          <a className="primary-button" href="#birth-form">立即免費排盤 <span>→</span></a>
          <a className="free-v2-secondary" href={PRODUCT_PATH}>了解基礎命書 NT$399</a>
        </div>
        <ul className="free-v2-proof" aria-label="免費排盤內容">
          <li>真太陽時校正</li>
          <li>完整四柱十神</li>
          <li>目前大運流年</li>
        </ul>
      </div>
    </section>
  );
}

function ProfessionalPillar({ pillar }: { pillar: ReturnType<typeof presentPillars>[number] }) {
  return (
    <article className={`professional-pillar ${pillar.isDayPillar ? "is-day-pillar" : ""}`}>
      <header><strong>{pillar.label}</strong>{pillar.isDayPillar && <span>日主</span>}</header>
      <div className="pillar-ten-god"><small>天干十神</small><b>{pillar.stemTenGod}</b></div>
      <div className={`pillar-character element-${pillar.stemElement}`}><small>天干</small><strong>{pillar.stem}</strong><em>{elementLabel(pillar.stemElement)}</em></div>
      <div className={`pillar-character element-${pillar.branchElement}`}><small>地支</small><strong>{pillar.branch}</strong><em>{elementLabel(pillar.branchElement)}</em></div>
      <div className="pillar-ten-god branch-ten-god"><small>地支十神</small><b>{pillar.branchTenGod}</b><i>主氣</i></div>
      <div className="hidden-stem-stack"><small>藏干 · 十神</small>{pillar.hidden.map((hidden) => <span className={`element-${hidden.element}`} key={`${pillar.key}-${hidden.stem}`}><b>{hidden.stem}</b><em>{hidden.tenGod}</em></span>)}</div>
    </article>
  );
}

function ElementPillar({ pillar }: { pillar: string }) {
  return <span className="element-pillar" aria-label={pillar}><i className={`element-${STEM_META[pillar[0]].element}`}>{pillar[0]}</i><i className={`element-${BRANCH_ELEMENT[pillar[1]]}`}>{pillar[1]}</i></span>;
}

function ChartOverview({ chart, chartName, onChartNameChange }: { chart: BaziResult; chartName: string; onChartNameChange: (value: string) => void }) {
  const pillars = presentPillars(chart);
  return (
    <>
      <div className="report-status"><span>✓</span><div><strong>命盤已完成校正與驗收</strong><small>出生地、歷史時區、節氣與真太陽時已納入排盤</small></div></div>
      <section className="chart-confirmation-panel" aria-labelledby="chart-confirmation-title">
        <div className="chart-header"><div><span className="section-kicker">排盤資料</span><h2 id="chart-confirmation-title">命盤確認</h2></div><span className="day-master-badge">日元 <strong>{chart.dayMaster}</strong></span></div>
        <label className="chart-name-editor">命盤名稱
          <input maxLength={24} value={chartName} onChange={(event) => onChartNameChange(event.target.value)} onBlur={() => !chartName.trim() && onChartNameChange("命盤 1")} />
          <small>僅供辨識命盤，不參與八字排盤與分析。</small>
        </label>
        <dl className="chart-confirmation-meta">
          <div><dt>出生日期</dt><dd>{chart.input.birthDate}</dd></div>
          <div><dt>出生時間</dt><dd>{chart.input.birthTime}</dd></div>
          <div><dt>出生地</dt><dd>{chart.input.birthLocation}</dd></div>
          <div><dt>時區</dt><dd>{chart.input.timezone}</dd></div>
          <div><dt>校正後時間</dt><dd>{chart.trueSolarTime?.slice(0, 16).replace("T", " ") ?? "未採用真太陽時"}</dd></div>
          <div><dt>目前大運</dt><dd>{chart.currentMajorLuck?.pillar ?? "尚未起運"}</dd></div>
        </dl>
      </section>
      <section className="chart-panel professional-chart-panel" aria-labelledby="professional-chart-title">
        <div className="professional-chart-heading"><div><span className="section-kicker">四柱原局</span><h2 id="professional-chart-title">專業四柱排盤</h2></div><p>十神均以日元 <strong>{chart.dayMaster}</strong> 為基準動態計算；地支十神以本氣藏干標示。</p></div>
        <div className="professional-pillars-grid">{pillars.map((pillar) => <ProfessionalPillar key={pillar.key} pillar={pillar} />)}</div>
        <div className="current-strip">
          <div><small>當前大運</small><strong>{chart.currentMajorLuck ? <ElementPillar pillar={chart.currentMajorLuck.pillar} /> : "尚未起運"}</strong><span>{chart.currentMajorLuck ? `${chart.currentMajorLuck.startDate.slice(0, 4)}-${chart.currentMajorLuck.endDate.slice(0, 4)}` : ""}</span></div>
          <div><small>{chart.currentAnnualCycle.year} 流年</small><strong><ElementPillar pillar={chart.currentAnnualCycle.pillar} /></strong><span>立春後進入</span></div>
          <div><small>起運</small><strong>{chart.luckStartAge.display.replace("約", "")}</strong><span>{chart.luckDirection === "forward" ? "順排" : "逆排"} · {chart.luckStartDate} 交運</span></div>
        </div>
        <details className="calculation-details">
          <summary>展開專業細盤與時間校正</summary>
          <div className="detail-grid">
            <p><small>當地標準時間</small>{chart.standardTime.replace("T", " ")}</p>
            <p><small>真太陽時</small>{chart.trueSolarTime?.replace("T", " ") ?? "未採用"}</p>
            <p><small>經度修正</small>{chart.longitudeCorrection >= 0 ? "+" : ""}{chart.longitudeCorrection.toFixed(2)} 分鐘</p>
            <p><small>均時差</small>{chart.equationOfTime >= 0 ? "+" : ""}{chart.equationOfTime.toFixed(2)} 分鐘</p>
            <p><small>前一個節氣</small>{chart.previousSolarTerm.name} · {chart.previousSolarTerm.localTime.slice(0, 16).replace("T", " ")}</p>
            <p><small>後一個節氣</small>{chart.nextSolarTerm.name} · {chart.nextSolarTerm.localTime.slice(0, 16).replace("T", " ")}</p>
          </div>
        </details>
      </section>
    </>
  );
}

function ChartRelations({ chart, report }: { chart: BaziResult; report: PrivateReport | null }) {
  const relations = analyzePillarRelations(chart);
  return (
    <details className="report-section chart-relations-section" aria-labelledby="chart-relations-title">
      <summary><strong id="chart-relations-title">進階命盤關係</strong><span>查看進階命盤關係</span></summary>
      <p>如果你想進一步了解八字中的合、沖、刑、害，可以展開查看專業命盤關係。</p>
      {relations.length > 0 ? <div className="relation-list">{relations.map((relation) => {
        const formalReading = relation.formalRuleId
          ? report?.allFeatures.find((feature) => feature.triggered_rule_ids.includes(relation.formalRuleId!))?.free_summary
          : "";
        return <details className={`relation-row relation-${relation.type}`} key={relation.id}><summary><span><small>{relation.label}</small><strong>{relation.positionLabel}</strong></span><b>{relation.pair}</b></summary><div><small>命盤事實</small><p>{relation.positionLabel}形成{relation.pair}。</p><small>藏易閣解讀</small><p>{formalReading || relation.explanation}</p></div></details>;
      })}</div> : <p className="relation-empty">目前四柱之間沒有成立本版正式支援的天干五合、地支六合、六沖或六害。未完整支援的關係不會自行補判。</p>}
    </details>
  );
}

function CoreSection({ report }: { report: PrivateReport }) {
  return (
    <section className="report-section free-core-section">
      <div className="section-heading"><span className="section-kicker">02</span><h2>你的命局核心</h2><p>從日元、月令與整體結構，先看懂這張命盤的核心狀態。</p></div>
      <article className="core-reading-card"><span>{report.core.structure_name}</span><h3>{report.core.title}</h3><p>{report.core.summary}</p><ul>{report.core.basis.map((item) => <li key={item}>{item}</li>)}</ul></article>
    </section>
  );
}

function FeatureSection({ features }: { features: StandardizedFeature[] }) {
  return (
    <section className="report-section free-feature-section">
      <div className="section-heading"><span className="section-kicker">03</span><h2>你的命局特色</h2></div>
      <div className="feature-grid">{features.map((feature) => <article className="feature-card" key={feature.feature_id}><span>{feature.feature_type}</span><h3>{feature.display_name}</h3><p>{feature.free_summary}</p></article>)}</div>
    </section>
  );
}

function PointSection({ index, title, points, tone }: { index: string; title: string; points: ReportPoint[]; tone: "strength" | "risk" }) {
  if (!points.length) return null;
  return <section className={`report-section free-point-section ${tone}`}><div className="section-heading"><span className="section-kicker">{index}</span><h2>{title}</h2></div><div className="free-point-list">{points.map((point) => <article key={point.feature_id}><h3>{point.title}</h3><p>{point.summary}</p></article>)}</div></section>;
}

function PastReviews({ reviews, feedback, onFeedback }: { reviews: YearReview[]; feedback: Record<number, FeedbackValue>; onFeedback: (year: number, value: FeedbackValue) => void }) {
  if (!reviews.length) return (
    <section className="report-section past-verification-section" id="past-review">
      <div className="section-heading"><span className="section-kicker">07</span><h2>過往年份驗證</h2><p>目前沒有出生後的完整年份可回看；系統不會把出生前的年份拿來套用。</p></div>
    </section>
  );
  return (
    <details className="report-section past-verification-section" id="past-review">
      <summary><span className="section-kicker">07</span><span><strong>過往年份驗證</strong><small>用已經發生的事情，看看命盤判斷是否有對應。</small></span><em>展開查看</em></summary>
      <div className="year-review-list">{reviews.map((review) => <article className="year-card" key={review.year}><div className="year-card-heading"><span><strong>{review.year}</strong><small>{review.pillar}年{typeof review.age === "number" ? ` · 滿 ${review.age} 歲` : ""}</small></span><em>{review.headline}</em></div>{review.lifeStage && <small className="year-life-stage">{review.lifeStage}</small>}<p className="year-direct">{review.summary}</p>{review.details.length > 0 && <ul>{review.details.slice(0, 1).map((detail) => <li key={detail}>{detail}</li>)}</ul>}<div className="feedback-row"><small>你的實際感受</small>{(["很符合", "部分符合", "不太符合"] as FeedbackValue[]).map((value) => <button type="button" className={feedback[review.year] === value ? "active" : ""} key={value} onClick={() => onFeedback(review.year, value)}>{value}</button>)}</div></article>)}</div>
    </details>
  );
}

function CurrentStage({ report, chart }: { report: PrivateReport; chart: BaziResult }) {
  const { currentStage, currentYear } = report;
  const currentLuck = chart.currentMajorLuck;
  const currentLuckStemGod = currentLuck ? tenGod(chart.dayMaster, currentLuck.pillar[0]) : "";
  const currentLuckBranchGod = currentLuck ? tenGod(chart.dayMaster, HIDDEN_STEMS[currentLuck.pillar[1]][0]) : "";
  const annualStemElement = STEM_META[currentStage.annual_cycle.pillar[0]].element;
  const annualBranchElement = STEM_META[HIDDEN_STEMS[currentStage.annual_cycle.pillar[1]][0]].element;
  return (
    <section className="report-section current-stage-section" id="current-year">
      <div className="section-heading"><span className="section-kicker">06</span><h2>你目前的運勢階段</h2>{currentYear.lifeStage && <p>{currentYear.lifeStage}，內容已依今年實際年齡調整。</p>}</div>
      <article className="current-luck-focus">
        <div><small>目前大運</small><strong>{currentStage.major_luck ? <ElementPillar pillar={currentStage.major_luck.pillar} /> : "尚未起運"}</strong></div>
        <dl>{currentStage.major_luck && <><div><dt>起訖</dt><dd>{currentStage.major_luck.start_date} 至 {currentStage.major_luck.end_date}</dd></div><div><dt>天干十神</dt><dd>{currentLuckStemGod}</dd></div><div><dt>地支十神</dt><dd>{currentLuckBranchGod}（主氣）</dd></div></>}</dl>
        <p>{currentStage.major_luck?.summary || "目前尚未進入第一步大運，先以原局與今年流年為主。"}</p>
      </article>
      <div className="major-luck-timeline" role="list" aria-label="全部大運時間軸">{chart.majorLuckCycles.map((luck) => <article className={luck.isCurrent ? "is-current" : ""} role="listitem" key={luck.index}><small>{luck.startDate.slice(0, 4)}-{luck.endDate.slice(0, 4)}</small><strong><ElementPillar pillar={luck.pillar} /></strong><span>{luck.isCurrent ? "目前" : `${Math.floor(luck.startAge)}歲起`}</span></article>)}</div>
      <details className="current-annual-details" open>
        <summary><span><small>{currentStage.annual_cycle.year} 流年</small><strong><i className={`element-${annualStemElement}`}>{currentStage.annual_cycle.pillar[0]}</i><i className={`element-${annualBranchElement}`}>{currentStage.annual_cycle.pillar[1]}</i></strong></span><em>展開今年解讀</em></summary>
        <p>{currentStage.overall}</p>
        <div className="current-themes"><h3>今年最值得注意</h3>{currentStage.themes.map((theme) => <article key={theme.id}><span>{theme.label}</span><h4>{theme.title}</h4><p>{theme.summary}</p></article>)}</div>
      </details>
    </section>
  );
}

function FollowUpSection({ report }: { report: PrivateReport }) {
  if (!report.followUp.paid_available) return null;
  return <section className="report-section follow-up-section"><div className="section-heading"><span className="section-kicker">08</span><h2>進一步看懂你的命盤</h2></div><blockquote>{report.followUp.question}</blockquote><p>{report.followUp.answer_promise}</p></section>;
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
        <span className="section-kicker">09</span>
        <h2 id="book-upgrade-title">基礎命書 <em>NT$399</em></h2>
        <h3>{minor ? "把命局、成長階段與目前大運整理成可保存的個人說明書" : "把命局、全部大運與目前人生階段整理成可保存的個人說明書"}</h3>
        <p>{ready
          ? "這份命盤已經準備完成。前往 NT$399 命書後會自動帶入，不需要再次填寫出生資料。"
          : "系統正在準備同一份命盤，完成後即可直接接續 NT$399 命書。"}</p>
        <ul className="book-upgrade-points">
          <li>{minor ? "按實際年齡分析學習、家庭與同儕" : "分析事業、財務與感情等成人生活領域"}</li>
          <li>全部大運總覽與目前大運逐年分析</li>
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
        <span className="section-kicker">10</span>
        <h2 id="consultation-bridge-title">真人完整解盤</h2>
        <p>{minor ? "真人解讀適合討論學習安排、家庭陪伴與具體選擇。" : "真人解盤適合處理工作、感情或兩個選擇之間的具體問題。"}</p>
      </div>
      <button className="outline-button" type="button" onClick={() => {trackEvent("click_human_consult");onOpen();}}>查看真人解盤</button>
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
      <InkAtmosphere next />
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
  const [chartName, setChartName] = useState("命盤 1");
  const [savedChartId, setSavedChartId] = useState("");
  const [chartSaved, setChartSaved] = useState(false);
  const [chartSaveError, setChartSaveError] = useState("");
  const [report, setReport] = useState<PrivateReport | null>(null);
  useEffect(() => { if(report) trackEvent("view_result"); },[report]);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [feedback, setFeedback] = useState<Record<number, FeedbackValue>>({});
  const [serviceTopic, setServiceTopic] = useState("");
  const [consultationOpen, setConsultationOpen] = useState(false);
  const codeRef = useRef(customerCode());

  const handleResult = async (result: BaziResult, metadata?: { chartName: string }) => {
    const nextChartName = metadata?.chartName.trim() || "命盤 1";
    setChart(result);
    setChartName(nextChartName);
    setSavedChartId("");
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
    const savedTask=saveCurrentChart(result,nextChartName);
    const [saved, analyzed] = await Promise.allSettled([
      savedTask,
      savedTask.then(()=>requestSavedPrivateReport(result),()=>requestPrivateReport(result)),
    ]);
    if (saved.status === "fulfilled") {
      setChartSaved(true);
      setSavedChartId(saved.value.id);
    }
    else setChartSaveError(saved.reason instanceof Error ? saved.reason.message : "命盤暫時無法保存，請稍後重新排盤。");
    if (analyzed.status === "fulfilled") setReport(analyzed.value);
    else setAnalysisError(analyzed.reason instanceof Error ? analyzed.reason.message : "私人規則分析服務暫時不可用。");
    setAnalysisLoading(false);
  };

  const updateChartName = (value: string) => {
    setChartName(value);
    if (savedChartId) setSavedChartDisplayName(savedChartId, value);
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
        <div className="home-free-stage">
          <InkAtmosphere />
          <Hero />
          <BirthChartForm
            onResult={handleResult}
            kicker="免費排盤"
            title="輸入出生資料，開始排盤"
            description="使用國曆出生資料；系統會依出生地、歷史時區與真太陽時完成校正。"
            submitLabel="立即免費排盤"
          />
        </div>
        {chart && <div className="report-wrap" id="free-report">
          <ChartOverview chart={chart} chartName={chartName} onChartNameChange={updateChartName} />
          {analysisLoading && <div className="analysis-state"><span className="analysis-spinner" /><div><strong>正在按老師規則逐層判斷</strong><small>先定原局強弱與喜忌，再核對大運和每一年，不使用通用文案套結果。</small></div></div>}
          {analysisError && <div className="analysis-state error"><span>!</span><div><strong>後續命書已停止</strong><small>{analysisError} 排盤結果仍可查看，但不會用簡化模板代替老師規則。</small></div></div>}
          {report && <>
            <ElementEnergy profile={report.elementProfile} />
            <CoreSection report={report} />
            <FeatureSection features={report.selectedFeatures} />
            {report.domainSummaries?.length ? <section className="report-section"><div className="feature-grid">{report.domainSummaries.map(item=><article className="feature-card" key={item.domain}><h3>{item.title}</h3><p>{item.summary}</p></article>)}</div>{report.action&&<p>{report.action}</p>}</section> : null}
            <PointSection index="04" title="你的發展優勢" points={report.advantages} tone="strength" />
            <PointSection index="05" title="你需要留意的地方" points={report.risks} tone="risk" />
            <CurrentStage report={report} chart={chart} />
            <PastReviews reviews={report.pastReviews} feedback={feedback} onFeedback={handleFeedback} />
            <FollowUpSection report={report} />
            <ChartRelations chart={chart} report={report} />
          </>}
          <BookUpgradeSection ready={chartSaved} error={chartSaveError} minor={Boolean(report?.lifeStage?.isMinor)} />
          {report && !consultationOpen && <ConsultationBridge minor={Boolean(report.lifeStage?.isMinor)} onOpen={() => handleService(topicsForAge(report.currentYear.age)[0])} />}
          {report && consultationOpen && <ConsultationSection chart={chart} feedback={feedback} initialTopic={serviceTopic} code={codeRef.current} />}
        </div>}
        {!chart && <><HowItWorks /><HomeBookSpotlight /></>}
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
  if (path === "/admin" || path.startsWith("/admin/")) return <AdminRedemptionsPage />;
  if (path === "/privacy") return <PolicyPage kind="privacy" />;
  if (path === "/terms") return <PolicyPage kind="terms" />;
  if (path === "/refund-policy") return <PolicyPage kind="refund" />;
  return <HomeApp />;
}

export default App;
