import { useEffect, useRef, useState } from "react";
import { CITY_LOCATIONS, COUNTRIES, citiesForCountry, type CityLocation } from "./data/cities";
import { calculateBazi } from "./lib/bazi/engine";
import { runEngineAcceptance } from "./lib/bazi/acceptance";
import type { BaziInput, BaziResult } from "./lib/bazi/types";
import { buildConsultationSummary } from "./lib/report/consultation";
import { requestPrivateReport } from "./lib/report/api";
import type { CurrentYearSummary, FeedbackValue, LuckOutlook, PrivateReport, PublicFeature, YearReview } from "./lib/report/types";
import InstallAppButton from "./components/InstallAppButton";

const CURRENT_YEAR = new Date().getFullYear();
const ENGINE_ACCEPTANCE = runEngineAcceptance();
const DEFAULT_COUNTRY = "台湾";
const DEFAULT_CITY = "台南市";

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
  "今年会不会换工作",
  "今年财运最好的时间",
  "感情是否会发生变化",
  "未来三年哪一年机会最好",
  "适合创业还是继续上班",
  "两个选择之间如何决定",
  "其他具体问题",
];

const serviceButtons = ["预约真人完整解盘", "咨询今年运势", "咨询未来三年", "咨询事业财运", "咨询婚姻感情"];

const serviceTopicMap: Record<string, string> = {
  预约真人完整解盘: consultationTopics[0],
  咨询今年运势: consultationTopics[0],
  咨询未来三年: consultationTopics[3],
  咨询事业财运: consultationTopics[1],
  咨询婚姻感情: consultationTopics[2],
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
      <a className="brand" href="#top" aria-label="回到首页">
        <span className="brand-mark">命</span>
        <span><strong>八字命书</strong><small>免费排盘 · 真人解盘</small></span>
      </a>
      <nav aria-label="主要导航">
        <a href="#birth-form">免费排盘</a>
        <a href="#how-it-works">服务说明</a>
        <a className="nav-cta" href="#birth-form">开始排盘</a>
      </nav>
      <InstallAppButton />
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-copy">
        <span className="eyebrow"><i />准确排盘 · 近年回看 · 真人审核</span>
        <h1>免费查看你的八字、<br />大运与近年趋势</h1>
        <p>结合出生地点与真太阳时准确排盘。深度事业、财运、婚姻与未来年份分析，由真人老师亲自审核。</p>
        <div className="hero-actions">
          <button className="primary-button" onClick={() => scrollToId("birth-form")}>开始免费排盘 <span>→</span></button>
          <span className="privacy-inline">无需注册 · 即时计算 · 不长期保存</span>
        </div>
      </div>
      <div className="hero-visual" aria-label="四柱命盘示意">
        <div className="orbit orbit-one" />
        <div className="orbit orbit-two" />
        <div className="hero-seal">命书</div>
        <div className="pillar-demo pillar-demo-one"><small>年柱</small><strong>甲</strong><strong>戌</strong></div>
        <div className="pillar-demo pillar-demo-two"><small>月柱</small><strong>己</strong><strong>巳</strong></div>
        <div className="pillar-demo pillar-demo-three"><small>日柱</small><strong>庚</strong><strong>戌</strong></div>
        <div className="pillar-demo pillar-demo-four"><small>时柱</small><strong>庚</strong><strong>辰</strong></div>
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
      country: "台湾", city: "台南市", gender: "male", useTrueSolarTime: true,
    });
    setError("");
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ENGINE_ACCEPTANCE.passed) {
      setError("排盘引擎未通过 1994 台南固定命例验收，系统已停止生成后续命书。请联系管理员检查版本。");
      return;
    }
    if (!form.year || !form.month || !form.day || !form.time || !location) {
      setError("请完整填写出生日期、时间和城市。");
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
      setError(cause instanceof Error ? cause.message : "排盘失败，请检查输入资料。");
    }
  };

  return (
    <section className="form-section" id="birth-form">
      <div className="section-heading centered">
        <span className="section-kicker">第一步</span>
        <h2>填写出生资料</h2>
        <p>第一版仅接受国历／公历。时间越准确，节气与时柱判断越可靠。</p>
      </div>
      <form className="birth-card" onSubmit={submit} noValidate>
        <div className="form-card-topline">
          <span>国历出生资料</span>
          <button type="button" className="text-button" onClick={useDemo}>填入台南验收示例</button>
        </div>
        <div className="form-grid date-grid">
          <label>出生年份<input inputMode="numeric" min="1901" max="2100" placeholder="例如 1994" value={form.year} onChange={(event) => update("year", event.target.value)} /></label>
          <label>出生月份<select value={form.month} onChange={(event) => update("month", event.target.value)}><option value="">月份</option>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} 月</option>)}</select></label>
          <label>出生日期<select value={form.day} onChange={(event) => update("day", event.target.value)}><option value="">日期</option>{Array.from({ length: 31 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} 日</option>)}</select></label>
          <label>出生时间<input type="time" value={form.time} onChange={(event) => update("time", event.target.value)} /></label>
        </div>
        <div className="form-grid location-grid">
          <label>出生国家或地区<select value={form.country} onChange={(event) => changeCountry(event.target.value)}>{COUNTRIES.map((country) => <option key={country}>{country}</option>)}</select></label>
          <label>出生城市<select value={form.city} onChange={(event) => update("city", event.target.value)}>{countryCities.map((city) => <option key={city.city}>{city.city}</option>)}</select></label>
        </div>
        {location && <div className="location-detected"><span>✓</span> 已自动采用 {location.city} 市中心坐标 {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)} 与历史时区 {location.timezone}</div>}
        <fieldset className="choice-field">
          <legend>性别</legend>
          <label className={form.gender === "male" ? "selected" : ""}><input type="radio" name="gender" checked={form.gender === "male"} onChange={() => update("gender", "male")} />男</label>
          <label className={form.gender === "female" ? "selected" : ""}><input type="radio" name="gender" checked={form.gender === "female"} onChange={() => update("gender", "female")} />女</label>
        </fieldset>
        <label className="solar-toggle">
          <input type="checkbox" checked={form.useTrueSolarTime} onChange={(event) => update("useTrueSolarTime", event.target.checked)} />
          <span className="toggle-track"><i /></span>
          <span><strong>采用真太阳时</strong><small>系统会根据出生地点修正当地实际太阳时间，使时柱计算更加准确。</small></span>
        </label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-button submit-button" type="submit">生成我的免费命书 <span>→</span></button>
        <p className="form-privacy">点击生成后，资料会交给同站私人规则服务即时分析；服务不建立客户档案，也不长期保存出生资料。</p>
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
      <div className="report-status"><span>✓</span><div><strong>排盘计算已通过验收标准</strong><small>1994 台南固定命例与本次历史时区、节气时刻、真太阳时计算均已通过</small></div></div>
      <div className="chart-panel">
        <div className="chart-header"><div><span className="section-kicker">你的命盘</span><h2>{chart.yearPillar} · {chart.monthPillar} · {chart.dayPillar} · {chart.hourPillar}</h2></div><span className="day-master-badge">日主 <strong>{chart.dayMaster}</strong></span></div>
        <div className="pillars-grid">
          <PillarCard label="年柱" pillar={chart.yearPillar} />
          <PillarCard label="月柱" pillar={chart.monthPillar} />
          <PillarCard label="日柱" pillar={chart.dayPillar} emphasis />
          <PillarCard label="时柱" pillar={chart.hourPillar} />
        </div>
        <div className="current-strip">
          <div><small>当前大运</small><strong>{chart.currentMajorLuck?.pillar ?? "尚未起运"}</strong><span>{chart.currentMajorLuck ? `${chart.currentMajorLuck.startDate.slice(0, 4)}—${chart.currentMajorLuck.endDate.slice(0, 4)}` : ""}</span></div>
          <div><small>{chart.currentAnnualCycle.year} 流年</small><strong>{chart.currentAnnualCycle.pillar}</strong><span>立春后进入</span></div>
          <div><small>起运</small><strong>{chart.luckStartAge.display.replace("约", "")}</strong><span>{chart.luckDirection === "forward" ? "顺排" : "逆排"} · {chart.luckStartDate} 交运</span></div>
        </div>
        <details className="calculation-details">
          <summary>查看时间换算与节气</summary>
          <div className="detail-grid">
            <p><small>当地标准时间</small>{chart.standardTime.replace("T", " ")}</p>
            <p><small>真太阳时</small>{chart.trueSolarTime?.replace("T", " ") ?? "未采用"}</p>
            <p><small>经度修正</small>{chart.longitudeCorrection >= 0 ? "+" : ""}{chart.longitudeCorrection.toFixed(2)} 分钟</p>
            <p><small>均时差</small>{chart.equationOfTime >= 0 ? "+" : ""}{chart.equationOfTime.toFixed(2)} 分钟</p>
            <p><small>前一个节气</small>{chart.previousSolarTerm.name} · {chart.previousSolarTerm.localTime.slice(0, 16).replace("T", " ")}</p>
            <p><small>后一个节气</small>{chart.nextSolarTerm.name} · {chart.nextSolarTerm.localTime.slice(0, 16).replace("T", " ")}</p>
          </div>
        </details>
        {chart.boundaryWarnings.length > 0 && <div className="boundary-warning"><strong>计算说明</strong>{chart.boundaryWarnings.map((warning) => <p key={warning}>{warning}</p>)}</div>}
      </div>
    </>
  );
}

function FeatureSection({ features }: { features: PublicFeature[] }) {
  return (
    <section className="report-section">
      <div className="section-heading"><span className="section-kicker">命盘特点</span><h2>先看最容易被你验证的部分</h2><p>这里直接说明你的表现和现实倾向，不展示规则名称、十神标签或内部推导过程。</p></div>
      <div className="feature-grid">{features.map((feature, index) => <article className="feature-card" key={`${feature.category}-${feature.title}`}><span className="feature-number">0{index + 1}</span><small>{feature.category}</small><h3>{feature.title}</h3><p>{feature.body}</p></article>)}</div>
    </section>
  );
}

function distanceToNextLuck(chart: BaziResult) {
  const current = chart.currentMajorLuck;
  if (!current) return "尚未进入第一步大运";
  const next = chart.majorLuckCycles[current.index];
  if (!next) return "已进入命书所列最后一步大运";
  const months = Math.max(0, Math.round((new Date(`${next.startDate}T00:00:00`).getTime() - Date.now()) / 2_629_746_000));
  return `距离下一步 ${next.pillar} 大运约 ${Math.floor(months / 12)} 年 ${months % 12} 个月`;
}

function LuckTimeline({ chart, outlooks }: { chart: BaziResult; outlooks: LuckOutlook[] }) {
  const [selected, setSelected] = useState(chart.currentMajorLuck?.index ?? 1);
  const selectedCycle = chart.majorLuckCycles.find((cycle) => cycle.index === selected)!;
  const selectedOutlook = outlooks.find((outlook) => outlook.index === selected);
  return (
    <section className="report-section" id="luck-timeline">
      <div className="section-heading split-heading"><div><span className="section-kicker">十年大运</span><h2>你的人生大环境时间轴</h2></div><div className="next-luck"><small>下一步变化</small><strong>{distanceToNextLuck(chart)}</strong></div></div>
      <div className="luck-scroll" role="list" aria-label="全部大运">{chart.majorLuckCycles.map((cycle) => <button type="button" key={cycle.index} className={`luck-node ${cycle.isCurrent ? "current" : ""} ${selected === cycle.index ? "selected" : ""}`} onClick={() => setSelected(cycle.index)}><small>{cycle.startDate.slice(0, 4)}—{cycle.endDate.slice(0, 4)}</small><strong>{cycle.pillar}</strong><span>{cycle.isCurrent ? "当前大运" : `${Math.floor(cycle.startAge)}岁起`}</span></button>)}</div>
      <div className="luck-brief"><span>{selectedCycle.pillar}</span><div><strong>{selectedCycle.startDate} 至 {selectedCycle.endDate}</strong><p>{selectedOutlook?.summary} 免费命书只显示十年主轴，具体年份由真人老师继续细看。</p></div></div>
    </section>
  );
}

function PastReviews({ reviews, feedback, onFeedback }: { reviews: YearReview[]; feedback: Record<number, FeedbackValue>; onFeedback: (year: number, value: FeedbackValue) => void }) {
  return (
    <section className="report-section dark-section" id="past-review">
      <div className="section-heading light"><span className="section-kicker">过去事件验证</span><h2>回看最近五年，逐年核对实际结果</h2><p>每年只保留最明显的结论，不显示内部规则、十神名称或推理依据。你的反馈只保存在当前浏览器工作阶段。</p></div>
      <div className="year-review-list">{reviews.map((review) => <article className="year-card" key={review.year}><div className="year-card-heading"><span><strong>{review.year}</strong><small>{review.pillar}年</small></span><em>{review.headline}</em></div><p className="year-direct">{review.summary}</p>{review.details.length > 0 && <ul>{review.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>}<div className="feedback-row"><small>你的实际感受</small>{(["很符合", "部分符合", "不太符合"] as FeedbackValue[]).map((value) => <button type="button" className={feedback[review.year] === value ? "active" : ""} key={value} onClick={() => onFeedback(review.year, value)}>{value}</button>)}</div></article>)}</div>
    </section>
  );
}

function CurrentYear({ summary, onService }: { summary: CurrentYearSummary; onService: (topic: string) => void }) {
  return (
    <section className="report-section current-year-section" id="current-year">
      <div className="section-heading centered"><span className="section-kicker">{CURRENT_YEAR} · {summary.pillar}流年</span><h2>今年最值得留意的方向</h2></div>
      <div className="year-summary-main"><div className="annual-orb"><small>{CURRENT_YEAR}</small><strong>{summary.pillar[0]}</strong><span>{summary.pillar[1]}</span></div><p>{summary.trend}</p></div>
      <div className="summary-cards"><article><small>今年会出现的机会</small><p>{summary.opportunity}</p></article><article><small>今年最容易出的问题</small><p>{summary.risk}</p></article><article><small>事情主要发生在</small><h3>{summary.attention}</h3></article></div>
      <div className="free-boundary"><span>免费内容到这里</span><p>免费命书提供整体趋势。具体事情何时发生、会影响事业还是感情，以及应当如何选择，需要结合你的实际情况进一步判断。</p></div>
      <div className="service-choices"><h3>你最想继续了解什么？</h3><div>{serviceButtons.map((label, index) => <button className={index === 0 ? "primary-button" : "outline-button"} type="button" key={label} onClick={() => onService(label)}>{label}{index === 0 && <span>→</span>}</button>)}</div></div>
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
    { label: "官方 LINE", action: "复制资料并加入官方 LINE", url: (import.meta.env.VITE_CONTACT_LINE_URL as string | undefined) || "https://line.me/R/ti/p/@445vswqi" },
    { label: "WhatsApp", action: "复制并打开 WhatsApp", url: import.meta.env.VITE_CONTACT_WHATSAPP_URL as string | undefined },
    { label: "Instagram", action: "复制并打开 Instagram", url: import.meta.env.VITE_CONTACT_INSTAGRAM_URL as string | undefined },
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
      <div className="consultation-copy"><span className="section-kicker">真人完整解盘</span><h2>把免费命书变成与你有关的具体判断</h2><p>老师会收到你的命盘、近年反馈和问题重点，不需要你重新说明一遍。提交前你可以先检查并修改问题。</p><div className="teacher-note"><span>师</span><div><strong>{import.meta.env.VITE_TEACHER_NAME || "真人八字老师"}</strong><small>人工审核命盘 · 聚焦实际问题 · 不提供无限 AI 聊天</small></div></div></div>
      <div className="consultation-card">
        <label>选择咨询主题<select value={topic} onChange={(event) => setTopic(event.target.value)}>{consultationTopics.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>你的具体问题<textarea rows={4} placeholder="例如：我正在考虑换工作，想知道今年适合主动争取，还是先稳定下来？" value={question} onChange={(event) => setQuestion(event.target.value)} /></label>
        <details className="summary-preview"><summary>预览将交给老师的资料</summary><pre>{summary}</pre></details>
        <button type="button" className="primary-button full-button" onClick={copy}>{copied ? "已复制咨询资料 ✓" : "复制咨询资料"}</button>
        {contacts.length > 0 && <div className="contact-buttons">{contacts.map((contact) => <a key={contact.label} href={contactTarget(contact.label, contact.url!)} target="_blank" rel="noopener noreferrer" onClick={() => void copy()}>{contact.action}</a>)}</div>}
        {email && <a className="email-button" href={`mailto:${email}?subject=${encodeURIComponent("八字命书真人解盘咨询")}&body=${encodeURIComponent(summary)}`}>使用电子邮件发送</a>}
        {wechat && <p className="wechat-id">微信：<strong>{wechat}</strong>（请先复制上方咨询资料）</p>}
        {!contacts.length && !email && !wechat && <p className="contact-placeholder">管理员尚未配置联系方式。你仍可先复制咨询资料，再发送给老师。</p>}
        <small className="submit-notice">只有你主动复制或打开联系方式时，咨询内容才会离开本页面。</small>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="how-section" id="how-it-works">
      <div className="section-heading centered"><span className="section-kicker">服务边界</span><h2>免费排盘建立基础，真人判断解决具体问题</h2></div>
      <div className="how-grid"><article><span>01</span><h3>确定性排盘</h3><p>历史时区、经度修正、均时差、节气与大运都由程序计算，不靠模型猜测。</p></article><article><span>02</span><h3>免费验证</h3><p>先看命盘明显特点、全部大运和过去五年，判断内容是否与你的经历相符。</p></article><article><span>03</span><h3>真人深度判断</h3><p>具体月份、关键选择、事业财运与婚姻问题，由真人老师结合实际情况审核。</p></article></div>
    </section>
  );
}

function Footer() {
  return <footer><div className="brand footer-brand"><span className="brand-mark">命</span><span><strong>八字命书</strong><small>免费排盘与真人解盘</small></span></div><p>本服务提供传统命理文化分析与娱乐参考，不应作为医疗、法律、投资或其他重大决定的唯一依据。</p><small>© {CURRENT_YEAR} 八字命书 · 隐私优先的本地排盘</small></footer>;
}

function App() {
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
      setAnalysisError(cause instanceof Error ? cause.message : "私人规则分析服务暂时不可用。");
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
          {analysisLoading && <div className="analysis-state"><span className="analysis-spinner" /><div><strong>正在按老师规则逐层判断</strong><small>先定原局强弱与喜忌，再核对大运和每一年，不使用通用文案套结果。</small></div></div>}
          {analysisError && <div className="analysis-state error"><span>!</span><div><strong>后续命书已停止</strong><small>{analysisError} 排盘结果仍可查看，但不会用简化模板代替老师规则。</small></div></div>}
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

export default App;
