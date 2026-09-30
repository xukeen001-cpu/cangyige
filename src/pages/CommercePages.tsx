import { useEffect, useRef, useState } from "react";
import { trackEvent } from "../lib/analytics";
import { BirthChartForm } from "../components/BirthChartForm";
import { SiteFooter } from "../components/SiteFooter";
import type { BaziResult } from "../lib/bazi/types";
import {
  currentChartToken,
  deleteSavedChart,
  loadChartLibrary,
  saveCurrentChart,
  selectChartToken,
  type SavedChartEntry,
  type SavedChartSummary,
} from "../lib/chart-session";
import { createReportPdfDownload } from "../lib/report-pdf";
import { ElementEnergy } from '../components/ElementEnergy';
import type { ElementProfile } from '../lib/report/types';

const LINE_CHAT_URL = "https://line.me/R/oaMessage/%40445vswqi/?";
const BOOK_PAYMENT_KEYWORD = "兌換碼／真人客服";
const LEGACY_REPORT_TOKEN_KEY = "zangyige-book-session";
const REPORT_TOKEN_LIBRARY_KEY = "zangyige-book-session-library-v2";
const PRODUCT_PATH = "/product?v=flow-20260811";
const REDEEM_PATH = "/redeem?v=flow-20260811";

const BOOK_CHAPTERS = [
  { number: "卷首", title: "溫度卷首語", detail: "把命理變成理解自己與順勢選擇的工具", coverage: "依目前命盤生成" },
  { number: "01", title: "核心命盤密碼", detail: "日元、月令格局、第一用神、第二喜神與命局高光", coverage: "依目前命盤生成" },
  { number: "02", title: "人生關鍵領域", detail: "事業財富、感情婚姻、伴侶類型與隱性天賦", coverage: "依目前命盤生成" },
  { number: "03", title: "歲運與流年導航", detail: "今年起逐年詳批至下一步大運，並整理全部大運的優勢、好處與風險", coverage: "依目前命盤生成" },
  { number: "04", title: "專屬開運方案", detail: "幸運數字、人脈互補、顏色方位與落地行動", coverage: "依喜忌用神生成" },
];

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

function lineMessageUrl(message: string) {
  return `${LINE_CHAT_URL}${encodeURIComponent(message)}`;
}

function openLine(message: string) {
  trackEvent("click_line");
  const lineWindow = window.open(lineMessageUrl(message), "_blank");
  if (lineWindow) lineWindow.opener = null;
  return { opened: Boolean(lineWindow), copyResult: copyText(message) };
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

export function PageShell({ children }: { children: React.ReactNode }) {
  return <div className="app-shell commerce-shell"><CommerceHeader /><main>{children}</main><SiteFooter /></div>;
}

function reportTokenLibrary() {
  try {
    const parsed = JSON.parse(localStorage.getItem(REPORT_TOKEN_LIBRARY_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, string> : {};
  } catch {
    return {} as Record<string, string>;
  }
}

function saveReportToken(chartId: string, token: string) {
  localStorage.setItem(REPORT_TOKEN_LIBRARY_KEY, JSON.stringify({ ...reportTokenLibrary(), [chartId]: token }));
}

function clearReportToken(chartId: string) {
  const tokens = reportTokenLibrary();
  delete tokens[chartId];
  localStorage.setItem(REPORT_TOKEN_LIBRARY_KEY, JSON.stringify(tokens));
}

function useChartLibrary() {
  const [entries, setEntries] = useState<SavedChartEntry[]>([]);
  const [selectedToken, setSelectedToken] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = async (preferredToken = "") => {
    const loaded = await loadChartLibrary();
    const nextToken = preferredToken || currentChartToken() || loaded[0]?.token || "";
    if (nextToken && loaded.some((entry) => entry.token === nextToken)) selectChartToken(nextToken);
    setEntries(loaded);
    setSelectedToken(nextToken);
    setAdding(loaded.length === 0);
    return loaded;
  };

  useEffect(() => {
    refresh()
      .catch((cause) => setError(cause instanceof Error ? cause.message : "無法讀取命盤清單。"))
      .finally(() => setLoading(false));
  }, []);

  const create = async (result: BaziResult, metadata?: { chartName: string }) => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      await saveCurrentChart(result, metadata?.chartName);
      await refresh(currentChartToken());
      setAdding(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "命盤保存失敗，請稍後再試。");
      throw cause;
    } finally {
      setLoading(false);
    }
  };

  const select = (token: string) => {
    selectChartToken(token);
    setSelectedToken(token);
    setAdding(false);
    setError("");
    setNotice("");
  };

  const add = () => {
    setAdding(true);
    setError("");
    setNotice("");
    window.setTimeout(() => document.getElementById("book-birth-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const remove = async (entry: SavedChartEntry) => {
    const unlocked = entry.entitlement.status === "unlocked";
    const confirmed = window.confirm(unlocked
      ? "這份命盤已有已購命書。刪除後會從這台裝置的清單移除，兌換紀錄仍會安全保留；日後如需找回，請聯絡真人客服。確定要移除嗎？"
      : `確定刪除 ${entry.chart.birthDate.replaceAll("-", "/")} 的命盤嗎？尚未兌換的命盤刪除後無法復原。`);
    if (!confirmed) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const result = await deleteSavedChart(entry.token);
      clearReportToken(entry.chart.id);
      await refresh();
      setNotice(result.retainedPurchase
        ? "已從這台裝置移除命盤；已購命書與兌換紀錄仍安全保留。"
        : "命盤已刪除，不會再出現在清單中。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "命盤刪除失敗，請稍後再試。");
    } finally {
      setLoading(false);
    }
  };

  const selected = entries.find((entry) => entry.token === selectedToken) || entries[0] || null;
  return { entries, selected, adding, loading, error, notice, create, select, add, remove, cancelAdd: () => setAdding(false), refresh };
}

function ChartLibrarySelector({ entries, selectedToken, onSelect, onAdd, onDelete }: { entries: SavedChartEntry[]; selectedToken: string; onSelect: (token: string) => void; onAdd: () => void; onDelete: (entry: SavedChartEntry) => void }) {
  const unlocked = entries.filter((entry) => entry.entitlement.status === "unlocked").length;
  return (
    <section className="chart-library-card" aria-label="我的命盤清單">
      <div className="chart-library-heading">
        <div><span className="section-kicker">我的命盤</span><h2>選擇要查看或兌換的命盤</h2></div>
        <div className="chart-library-count"><strong>{entries.length}</strong><span>份命盤</span><small>{unlocked} 已解鎖 · {entries.length - unlocked} 未解鎖</small></div>
      </div>
      <div className="chart-library-list" role="tablist" aria-label="切換命盤">
        {entries.map((entry, index) => {
          const selected = entry.token === selectedToken;
          const unlockedEntry = entry.entitlement.status === "unlocked";
          return <div key={entry.chart.id} className={`chart-library-item${selected ? " is-selected" : ""}`}>
            <button className="chart-library-select" type="button" role="tab" aria-selected={selected} onClick={() => onSelect(entry.token)}>
              <span className={`chart-status ${unlockedEntry ? "is-unlocked" : "is-locked"}`}>{unlockedEntry ? "已解鎖命書" : "尚未解鎖"}</span>
              <strong>{entry.chart.displayName || `命盤 ${index + 1}`} · {entry.chart.birthDate.replaceAll("-", "/")}</strong>
              <span>{entry.chart.gender === "male" ? "男" : "女"} · {entry.chart.birthLocation} · {entry.chart.birthTime}</span>
              <small>{entry.chart.yearPillar}　{entry.chart.monthPillar}　{entry.chart.dayPillar}　{entry.chart.hourPillar}</small>
            </button>
            <button className="chart-library-delete" type="button" aria-label={`刪除 ${entry.chart.birthDate} 命盤`} onClick={() => onDelete(entry)}>刪除</button>
          </div>;
        })}
        <button className="chart-library-add" type="button" onClick={onAdd}><span>＋</span><strong>新增另一份命盤</strong><small>家人、伴侶或朋友可分開建立與兌換</small></button>
      </div>
    </section>
  );
}

function ChartConfirmation({ chart, status, onAdd, onDelete, children }: { chart: SavedChartSummary; status: "locked" | "unlocked"; onAdd: () => void; onDelete: () => void; children?: React.ReactNode }) {
  return (
    <div className="chart-confirmation-card">
      <div className="chart-ready-heading"><span>✓</span><div><strong>目前選擇的命盤</strong><small>{status === "unlocked" ? "這份命盤已完成兌換，可以隨時回來查看命書。" : "兌換碼只會綁定這一份命盤，送出前請再次確認。"}</small></div></div>
      {chart.displayName && <h3 className="chart-confirmation-name">{chart.displayName}</h3>}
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
        <button className="outline-button" type="button" onClick={onAdd}>新增另一份命盤</button>
        <button className="chart-delete-action" type="button" onClick={onDelete}>刪除此命盤</button>
      </div>
    </div>
  );
}

function RedeemChartPicker({ entries, selectedToken, onSelect, onAdd, onDelete }: { entries: SavedChartEntry[]; selectedToken: string; onSelect: (token: string) => void; onAdd: () => void; onDelete: (entry: SavedChartEntry) => void }) {
  const selected = entries.find((entry) => entry.token === selectedToken) || entries[0];
  if (!selected) return null;
  const unlockedCount = entries.filter((entry) => entry.entitlement.status === "unlocked").length;
  return (
    <section className="redeem-chart-picker" aria-labelledby="redeem-chart-picker-title">
      <div className="redeem-block-heading">
        <span>步驟 1</span>
        <div><h2 id="redeem-chart-picker-title">選擇這次要使用的命盤</h2><p>{entries.length} 份命盤 · {unlockedCount} 份已解鎖</p></div>
      </div>
      <label className="redeem-chart-select">目前命盤
        <select value={selected.token} onChange={(event) => onSelect(event.target.value)}>
          {entries.map((entry, index) => <option key={entry.chart.id} value={entry.token}>
            {entry.chart.displayName || `命盤 ${index + 1}`} · {entry.chart.birthDate.replaceAll("-", "/")} · {entry.entitlement.status === "unlocked" ? "已解鎖" : "待兌換"}
          </option>)}
        </select>
      </label>
      <div className="redeem-chart-summary">
        <span className={`chart-status ${selected.entitlement.status === "unlocked" ? "is-unlocked" : "is-locked"}`}>{selected.entitlement.status === "unlocked" ? "已解鎖命書" : "尚未解鎖"}</span>
        <strong>{selected.chart.birthDate.replaceAll("-", "/")} · {selected.chart.birthTime} · {selected.chart.gender === "male" ? "男" : "女"}</strong>
        <small>{selected.chart.birthLocation} · {selected.chart.yearPillar}　{selected.chart.monthPillar}　{selected.chart.dayPillar}　{selected.chart.hourPillar}</small>
      </div>
      <div className="redeem-chart-actions">
        <button className="outline-button" type="button" onClick={onAdd}>新增另一份命盤</button>
        <button className="chart-delete-action" type="button" onClick={() => onDelete(selected)}>刪除此命盤</button>
      </div>
    </section>
  );
}

function ProductProof({ chart }: { chart: SavedChartSummary | null }) {
  const pillars = chart
    ? `${chart.yearPillar}　${chart.monthPillar}　${chart.dayPillar}　${chart.hourPillar}`
    : "完成排盤後帶入你的四柱";
  return (
    <section className="product-proof commerce-section" aria-labelledby="product-proof-title">
      <div className="product-proof-copy">
        <h2 id="product-proof-title">先看清楚會拿到什麼，再決定是否購買</h2>
        <p>完整命書會使用你選中的命盤，從命局核心、事業財運、感情關係到未來年份，整理成可閱讀、可再次開啟的專屬內容。</p>
        <dl className="product-trust-facts">
          <div><dt>價格</dt><dd>NT$399 一次購買</dd></div>
          <div><dt>對帳</dt><dd>每日 12:00、20:00</dd></div>
          <div><dt>交付</dt><dd>一次性兌換碼解鎖</dd></div>
          <div><dt>保存</dt><dd>網頁閱讀與 PDF</dd></div>
        </dl>
      </div>
      <figure className="report-preview">
        <div className="report-preview-spread">
          <article className="report-preview-page">
            <header><span>你的專屬命盤</span><strong>{pillars}</strong></header>
            <h3>核心命盤密碼</h3>
            <p>從日元、月令、格局與喜忌，說清楚你做事的底層方式，以及命盤真正有優勢的位置。</p>
            <div className="report-preview-index"><span>事業與財富</span><span>感情與婚姻</span></div>
          </article>
          <article className="report-preview-page is-dark">
            <header><span>歲運導航</span><strong>今年至下一步大運</strong></header>
            <h3>未來年份逐年詳批</h3>
            <ul><li>每一年最重要的機會與風險</li><li>全部大運的優點、好處與限制</li><li>依實際年齡調整人生主題</li></ul>
          </article>
        </div>
        <figcaption>命書版式預覽。實際文字依選中的命盤與專案既有規則庫生成。</figcaption>
      </figure>
    </section>
  );
}

export function ProductPage() {
  const saved = useChartLibrary();
  const [linePurchaseStatus, setLinePurchaseStatus] = useState("");
  const selectedChart = saved.selected?.chart || null;
  const purchaseLineUrl = lineMessageUrl(BOOK_PAYMENT_KEYWORD);
  const startLinePurchase = () => {
    const { opened, copyResult } = openLine(BOOK_PAYMENT_KEYWORD);
    setLinePurchaseStatus(opened
      ? `LINE 已開啟。請送出「${BOOK_PAYMENT_KEYWORD}」，官方帳號就會回覆 QR Code、銀行帳號與匯款說明。`
      : `瀏覽器沒有自動開啟 LINE。請使用下方按鈕，並送出「${BOOK_PAYMENT_KEYWORD}」。`);
    void copyResult.then((copied) => setLinePurchaseStatus(copied
      ? `${opened ? "LINE 已開啟，" : "自動開啟被攔截，"}關鍵字「${BOOK_PAYMENT_KEYWORD}」也已複製；若訊息沒有自動帶入，直接貼上並送出即可。`
      : `${opened ? `LINE 已開啟，請送出「${BOOK_PAYMENT_KEYWORD}」。` : "請點下方備援按鈕，關鍵字會由 LINE 連結帶入。"}`));
  };
  const reviewPurchase = () => {
    if (!selectedChart) saved.add();
    setTimeout(() => document.getElementById("current-chart")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  return (
    <PageShell>
      <section className="commerce-hero product-hero">
        <div className="commerce-hero-copy">
          <span className="commerce-seal-label">藏易閣 · 個人命書</span>
          <h1>八字命書</h1>
          <p className="product-hero-value">把你的命盤，整理成一條真正看得懂的人生時間軸。</p>
          <p className="product-hero-detail">從命局核心、事業財運、感情關係，到大運與流年，整理成一份專屬於你的書面八字分析。</p>
          <div className="product-price"><span>完整命書</span><strong>NT$399</strong></div>
          <div className="commerce-actions">
            <button className="primary-button" type="button" onClick={reviewPurchase}>{selectedChart ? "查看內容並確認命盤" : "查看內容並準備命盤"} <span>→</span></button>
            <a className="outline-link" href={REDEEM_PATH}>我已有兌換碼</a>
          </div>
          <small className="commerce-note">付款採人工銀行匯款，每日 12:00 與 20:00 統一對帳發碼。銀行帳號只由 LINE 官方帳號提供。</small>
        </div>
        <figure className="commerce-book-object">
          <img src="/visuals/zangyige-book-antique-v1.webp" width="1536" height="1024" alt="水墨山景前的藏易閣線裝八字命書" />
        </figure>
      </section>

      <ProductProof chart={selectedChart} />

      <section className="commerce-section chart-gate-section" id="current-chart">
        <div className="chart-gate-intro"><h2>確認這次要解鎖的命盤</h2><p>從免費排盤前來會自動帶入同一份資料。若要替家人或朋友購買，也可以新增另一份命盤。</p></div>
        {saved.loading && <div className="chart-gate-loading"><span className="analysis-spinner" /><strong>正在讀取命盤清單…</strong></div>}
        {!saved.loading && saved.entries.length > 0 && <ChartLibrarySelector entries={saved.entries} selectedToken={saved.selected?.token || ""} onSelect={saved.select} onAdd={saved.add} onDelete={saved.remove} />}
        {!saved.loading && selectedChart && saved.selected && !saved.adding && <ChartConfirmation chart={selectedChart} status={saved.selected.entitlement.status} onAdd={saved.add} onDelete={() => saved.remove(saved.selected!)}>
          <div className="line-purchase-handoff">
            <button className="primary-button" type="button" onClick={startLinePurchase}>開啟 LINE 取得匯款資料 <span>→</span></button>
            <a className="line-fallback-link" href={purchaseLineUrl} target="_blank" rel="noopener noreferrer" onClick={() => void copyText(BOOK_PAYMENT_KEYWORD)}>手動開啟 LINE</a>
            <small role="status" aria-live="polite">{linePurchaseStatus || `進入 LINE 後送出「${BOOK_PAYMENT_KEYWORD}」，即可收到 QR Code、銀行帳號與匯款說明。`}</small>
          </div>
        </ChartConfirmation>}
        {!saved.loading && saved.adding && <div className="chart-add-panel"><BirthChartForm
          compact
          sectionId="book-birth-form"
          resultScrollId="current-chart"
          kicker={saved.entries.length ? "新增命盤" : "準備命盤"}
          title={saved.entries.length ? "建立另一份命盤" : "只需輸入一次出生資料"}
          description="每一份命盤會分開保存與顯示兌換狀態，不會覆蓋原本的命盤或命書。"
          submitLabel="排盤並加入我的命盤"
          onResult={saved.create}
        />{saved.entries.length > 0 && <button className="support-link" type="button" onClick={saved.cancelAdd}>取消新增，回到目前命盤</button>}</div>}
        {saved.error && <p className="form-error chart-gate-error" role="alert">{saved.error}</p>}
        {saved.notice && <p className="chart-delete-notice" role="status">{saved.notice}</p>}
      </section>

      <section className="commerce-section">
        <div className="section-heading centered"><span className="section-kicker">完整內容</span><h2>每一部分都使用你的命盤</h2><p>免費版已完成過去驗證；解鎖版集中分析今年至下一步大運的每一年，以及全部大運的優勢、好處與風險。</p></div>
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
        <button className="primary-button" type="button" onClick={reviewPurchase}>{selectedChart ? "回到上方確認命盤" : "先完成出生資料"} <span>→</span></button>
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
    formatVersion?: string;
    readingEdition?: boolean;
    generatedAt: string;
    ruleVersion: string;
    chapters: Array<{
      number: string;
      title: string;
      lead: string;
      elementProfile?: ElementProfile;
      sections: Array<{ heading: string; body: string; badge?: string; bullets?: string[]; layout?: "wide" }>;
    }>;
  };
}

function BookWorkspace({ session, onClose }: { session: ReportSession; onClose: () => void }) {
  const [pdfState, setPdfState] = useState<"idle" | "building" | "ready" | "error">("idle");
  const [pdfMessage, setPdfMessage] = useState("");
  const [pdfDownload, setPdfDownload] = useState<{ url: string; filename: string } | null>(null);
  const preface = session.report.chapters.find((chapter) => chapter.number === "卷首");
  const chapters = session.report.chapters.filter((chapter) => chapter.number !== "卷首");
  useEffect(() => () => {
    if (pdfDownload) URL.revokeObjectURL(pdfDownload.url);
  }, [pdfDownload]);

  const downloadPdf = async () => {
    setPdfState("building");
    setPdfMessage("正在整理完整命書，第一次產生約需數秒，請不要關閉頁面。");
    try {
      const prepared = await createReportPdfDownload(session);
      setPdfDownload(prepared);
      const link = document.createElement("a");
      link.href = prepared.url;
      link.download = prepared.filename;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setPdfState("ready");
      setPdfMessage("PDF 已產生。若手機沒有自動下載，請點下方的「開啟 PDF」。");
    } catch (cause) {
      setPdfState("error");
      setPdfMessage(cause instanceof Error ? cause.message : "PDF 暫時無法產生，請稍後再試。");
    }
  };

  const printReport = () => {
    setPdfMessage("已送出列印指令；若沒有出現列印視窗，代表目前的內建瀏覽器不支援，請改用「下載 PDF」。");
    window.setTimeout(() => window.print(), 50);
  };
  const renderSections = (chapter: ReportSession["report"]["chapters"][number]) => (
    <div className="paid-chapter-sections">{chapter.elementProfile&&<ElementEnergy profile={chapter.elementProfile} showCta={false}/>} {chapter.sections.map((section) => <section className={section.layout === "wide" ? "paid-section-wide" : undefined} key={section.heading}>{section.badge && <span className="paid-section-badge">{section.badge}</span>}<h3>{section.heading}</h3>{section.body && <p>{section.body}</p>}{section.bullets?.length ? <ul>{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul> : null}</section>)}</div>
  );
  return (
    <section className="book-workspace">
      <div className="workspace-heading"><div><span className="status-pill">已解鎖命書</span><h1>《藏易閣 八字命書》</h1><p>命書資格已解鎖，有效至 {session.expiresAt.slice(0, 10)}。</p></div><div className="workspace-action-panel"><div className="workspace-actions"><button type="button" className="outline-button" onClick={onClose}>返回我的命盤</button><button type="button" className="primary-button pdf-download-button" disabled={pdfState === "building"} onClick={downloadPdf}>{pdfState === "building" ? "正在產生 PDF…" : "下載 PDF"}</button><button type="button" className="outline-button" onClick={printReport}>列印</button></div>{pdfMessage && <div className={`pdf-status is-${pdfState}`} role="status"><span>{pdfMessage}</span>{pdfDownload && <a href={pdfDownload.url} download={pdfDownload.filename} target="_blank" rel="noopener noreferrer">開啟 PDF</a>}</div>}</div></div>
      <div className="report-framework-note"><strong>你的專屬命盤</strong><p>{session.chart.birthDate} {session.chart.birthTime}，{session.chart.birthLocation}，四柱為 {session.chart.yearPillar}、{session.chart.monthPillar}、{session.chart.dayPillar}、{session.chart.hourPillar}。</p></div>
      {preface && <article className="book-preface"><header><span>{preface.number}</span><h2>{preface.title}</h2></header><p className="paid-chapter-lead">{preface.lead}</p>{renderSections(preface)}</article>}
      <div className="book-report-pages">{chapters.map((chapter) => <article data-chapter={chapter.number} key={chapter.number}><header><span>{chapter.number}</span><h2>{chapter.title}</h2></header><p className="paid-chapter-lead">{chapter.lead}</p>{renderSections(chapter)}</article>)}</div>
    </section>
  );
}

export function RedeemPage() {
  const saved = useChartLibrary();
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [message, setMessage] = useState("");
  const [session, setSession] = useState<ReportSession | null>(null);
  const [advanceToCode, setAdvanceToCode] = useState(false);
  const [nextStepNotice, setNextStepNotice] = useState("");
  const redeemPanelRef = useRef<HTMLFormElement>(null);
  const redeemInputRef = useRef<HTMLInputElement>(null);
  const selected = saved.selected;
  const unlocked = selected?.entitlement.status === "unlocked";

  useEffect(() => {
    if (!advanceToCode || saved.loading || saved.adding || !selected || unlocked) return;
    const scrollTimer = window.setTimeout(() => {
      redeemPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(() => redeemInputRef.current?.focus({ preventScroll: true }), 260);
      setNextStepNotice("步驟 1 已完成，請輸入兌換碼。");
      setAdvanceToCode(false);
    }, 100);
    return () => window.clearTimeout(scrollTimer);
  }, [advanceToCode, saved.loading, saved.adding, selected?.token, unlocked]);

  useEffect(() => {
    const legacyToken = localStorage.getItem(LEGACY_REPORT_TOKEN_KEY);
    if (!legacyToken) return;
    fetch("/api/report-session", { headers: { Accept: "application/json", "X-Report-Token": legacyToken } })
      .then(async (response) => response.ok ? response.json() : Promise.reject())
      .then((result: ReportSession) => {
        saveReportToken(result.chart.id, legacyToken);
        localStorage.removeItem(LEGACY_REPORT_TOKEN_KEY);
      })
      .catch(() => localStorage.removeItem(LEGACY_REPORT_TOKEN_KEY));
  }, []);

  const openReport = async (entry: SavedChartEntry) => {
    setStatus("loading");
    setMessage("");
    try {
      const storedToken = reportTokenLibrary()[entry.chart.id];
      if (storedToken) {
        const response = await fetch("/api/report-session", { headers: { Accept: "application/json", "X-Report-Token": storedToken } });
        if (response.ok) {
          setSession({ ...await response.json(), token: storedToken });
          window.scrollTo({ top: 0, behavior: "smooth" });
          setStatus("idle");
          return;
        }
        clearReportToken(entry.chart.id);
      }
      const response = await fetch("/api/report-session/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chartToken: entry.token }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "命書暫時無法開啟，請聯絡客服。");
      saveReportToken(entry.chart.id, payload.token);
      setSession(payload);
      window.scrollTo({ top: 0, behavior: "smooth" });
      setStatus("idle");
    } catch (cause) {
      setStatus("error");
      setMessage(cause instanceof Error ? cause.message : "命書暫時無法開啟，請聯絡客服。");
    }
  };

  const redeem = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const chartToken = saved.selected?.token;
      if (!chartToken || !saved.selected) throw new Error("請先選擇要兌換的命盤，再輸入兌換碼。");
      if (saved.selected.entitlement.status === "unlocked") throw new Error("這份命盤已經解鎖，請直接開啟命書或選擇另一份命盤。");
      const response = await fetch("/api/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, chartToken }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "兌換失敗，請聯絡客服。");
      saveReportToken(payload.chart.id, payload.token);
      setSession(payload);
      setCode("");
      await saved.refresh(chartToken);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      setStatus("error");
      setMessage(cause instanceof Error ? cause.message : "兌換失敗，請聯絡客服。");
      return;
    }
    setStatus("idle");
  };

  const selectForRedeem = (token: string) => {
    const entry = saved.entries.find((item) => item.token === token);
    saved.select(token);
    setCode("");
    setMessage("");
    setNextStepNotice("");
    setAdvanceToCode(entry?.entitlement.status === "locked");
  };

  const createForRedeem = async (result: BaziResult, metadata?: { chartName: string }) => {
    setMessage("");
    setNextStepNotice("");
    await saved.create(result, metadata);
    setAdvanceToCode(true);
  };

  if (session) return <PageShell><BookWorkspace session={session} onClose={() => { setSession(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} /></PageShell>;

  return (
    <PageShell>
      <section className="redeem-simple-layout">
        <div className="redeem-flow-column">
          <header className="redeem-flow-heading"><span>我的 NT$399 八字命書</span><h1>選好命盤，輸入兌換碼</h1><p>已有命盤時，不必重填出生資料。選一份命盤並輸入兌換碼，就能直接解鎖。</p></header>
          {saved.loading && <div className="chart-gate-loading"><span className="analysis-spinner" /><strong>正在讀取命盤與兌換狀態…</strong></div>}
          {!saved.loading && saved.entries.length > 0 && !saved.adding && <RedeemChartPicker entries={saved.entries} selectedToken={selected?.token || ""} onSelect={selectForRedeem} onAdd={saved.add} onDelete={saved.remove} />}
          {!saved.loading && saved.adding && <div className="chart-add-panel"><BirthChartForm
            compact
            sectionId="book-birth-form"
            resultScrollId=""
            kicker={saved.entries.length ? "新增命盤" : "尚未找到命盤"}
            title={saved.entries.length ? "建立另一份命盤" : "請先輸入出生資料"}
            description="輸入一次出生資料，完成後會自動進入兌換碼欄位。"
            submitLabel="建立命盤並繼續兌換"
            onResult={createForRedeem}
          />{saved.entries.length > 0 && <button className="support-link" type="button" onClick={saved.cancelAdd}>取消新增，回到命盤清單</button>}</div>}
          {saved.error && <p className="form-error" role="alert">{saved.error}</p>}
          {saved.notice && <p className="chart-delete-notice" role="status">{saved.notice}</p>}
          {nextStepNotice && <p className="redeem-next-notice" role="status" aria-live="polite">{nextStepNotice}</p>}
          {selected && !saved.adding && !unlocked && <form className="redeem-card" id="redeem-code-panel" ref={redeemPanelRef} onSubmit={redeem}>
            <div className="redeem-block-heading"><span>步驟 2</span><div><h2>輸入兌換碼</h2><p>兌換後會綁定上方選中的命盤。</p></div></div>
            <label>兌換碼<input ref={redeemInputRef} autoCapitalize="characters" autoComplete="off" enterKeyHint="done" placeholder="ZY-XXXX-XXXX-XXXX-XXXX" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} /></label>
            {message && <p className="form-error" role="alert">{message}</p>}
            <button className="primary-button full-button" disabled={status === "loading" || !code.trim()}>{status === "loading" ? "正在驗證並產生命書…" : "立即兌換並開啟命書"}</button>
          </form>}
          {selected && !saved.adding && unlocked && <div className="unlocked-summary"><span>✓</span><div><strong>這份命盤已完成兌換</strong><p>兌換時間：{selected.entitlement.redeemedAt?.slice(0, 10) || "已記錄"}。可以直接開啟，不需要再次輸入兌換碼。</p><button className="primary-button" type="button" disabled={status === "loading"} onClick={() => openReport(selected)}>{status === "loading" ? "正在開啟命書…" : "開啟完整命書"} <span>→</span></button></div></div>}
          {message && unlocked && <p className="form-error" role="alert">{message}</p>}
          <section className="redeem-line-help" aria-label="取得兌換碼或真人協助">
            <div><span>還沒有兌換碼或需要協助？</span><strong>直接聯絡 LINE 真人客服</strong><p>按下按鈕後，LINE 會帶入圖文選單使用的相同關鍵字；進入 LINE 後請按送出。</p></div>
            <a className="primary-button" href={lineMessageUrl(BOOK_PAYMENT_KEYWORD)} target="_blank" rel="noopener noreferrer" onClick={() => void copyText(BOOK_PAYMENT_KEYWORD)}>開啟 LINE「{BOOK_PAYMENT_KEYWORD}」 <span>→</span></a>
          </section>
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
      const summary = `【藏易閣真人解盤／真人客服】\n預約代號：${payload.id}\n諮詢主題：${topic}\n問題：${questions}\n希望時段：${preferredSlots}\n\n請真人客服接續確認服務內容、費用與可預約時段。`;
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
        <div className="consultation-intro"><span className="commerce-seal-label">藏易閣 · 真人服務</span><h1>真人完整解盤</h1><div className="service-metric"><strong>45 分鐘</strong><strong>NT$3,600</strong></div><p>真人老師結合你的命盤與實際問題，聚焦事業、財運、感情、婚姻、特定年份、大運與重要選擇，陪你把真正需要決定的事情說清楚。</p><a href="/#birth-form">還沒有命盤？先免費排盤 →</a></div>
        <form className="appointment-card" onSubmit={submit}>
          <h2>先整理你最想問的事</h2>
          <label>諮詢主題<select value={topic} onChange={(event) => setTopic(event.target.value)}><option>事業與財運</option><option>感情與婚姻</option><option>流年與重要年份</option><option>大運與人生方向</option><option>其他具體問題</option></select></label>
          <label>最想詢問的 1～3 個問題<textarea rows={5} maxLength={1200} value={questions} onChange={(event) => setQuestions(event.target.value)} placeholder="例如：我正在考慮換工作，想知道今年適合主動爭取，還是先穩定下來？" /></label>
          <label>希望預約日期／時段<textarea rows={3} maxLength={500} value={preferredSlots} onChange={(event) => setPreferredSlots(event.target.value)} placeholder="例如：平日晚上 19:00 後，可提供兩至三個時段" /></label>
          <label className="consent-row"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>我同意送出上述最少必要資料，供藏易閣確認付款與預約。</span></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {!result && <button className="primary-button full-button" disabled={submitting || !questions.trim() || !preferredSlots.trim()}>{submitting ? "正在建立預約資料…" : "整理預約資料"}</button>}
          {result && <div className="appointment-success"><strong>預約資料已建立：{result.id}</strong><p>下一步請把整理好的預約內容傳給藏易閣 LINE。系統會回覆真人解盤專用匯款資料；款項核對完成後，老師會再與你確認預約時間。</p><button type="button" className="primary-button full-button" onClick={() => openLine(result.summary)}>傳送預約資料並取得匯款說明 <span>→</span></button></div>}
          <small>不會保存完整命盤或聊天內容；只有你主動送出後才保存本次主題、問題與希望時段。</small>
        </form>
      </section>
    </PageShell>
  );
}
