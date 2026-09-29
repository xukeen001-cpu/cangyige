import { useState } from "react";
import { trackEvent } from "../lib/analytics";
import { CITY_LOCATIONS, COUNTRIES, citiesForCountry, type CityLocation } from "../data/cities";
import { runEngineAcceptance } from "../lib/bazi/acceptance";
import { calculateBazi } from "../lib/bazi/engine";
import type { BaziInput, BaziResult } from "../lib/bazi/types";

const CURRENT_YEAR = new Date().getFullYear();
const ENGINE_ACCEPTANCE = runEngineAcceptance();
const DEFAULT_COUNTRY = "臺灣";
const DEFAULT_CITY = "臺南市";

interface FormState {
  chartName: string;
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
  chartName: "",
  year: "",
  month: "",
  day: "",
  time: "",
  country: DEFAULT_COUNTRY,
  city: DEFAULT_CITY,
  gender: "male",
  useTrueSolarTime: true,
};

function pad(value: string) {
  return value.padStart(2, "0");
}

function cityFor(form: FormState): CityLocation | undefined {
  return CITY_LOCATIONS.find((item) => item.country === form.country && item.city === form.city);
}

export interface BirthChartFormProps {
  onResult: (result: BaziResult, metadata?: { chartName: string }) => void | Promise<void>;
  sectionId?: string;
  resultScrollId?: string;
  kicker?: string;
  title?: string;
  description?: string;
  submitLabel?: string;
  compact?: boolean;
  privacyNotice?: string;
}

export function BirthChartForm({
  onResult,
  sectionId = "birth-form",
  resultScrollId = "free-report",
  kicker = "第一步",
  title = "填寫出生資料",
  description = "第一版僅接受國曆／公曆。時間越準確，節氣與時柱判斷越可靠。",
  submitLabel = "生成我的免費命書",
  compact = false,
  privacyNotice = "命盤會在同站安全保存最多 30 天，供免費排盤與 399 命書接續使用；公開網址不含出生資料，瀏覽器只保存一組隨機存取憑證。",
}: BirthChartFormProps) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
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
      chartName: "臺南驗收命盤",
      year: "1994",
      month: "5",
      day: "24",
      time: "08:35",
      country: "臺灣",
      city: "臺南市",
      gender: "male",
      useTrueSolarTime: true,
    });
    setError("");
  };

  const submit = async (event: React.FormEvent) => {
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
    setSubmitting(true);
    setError("");
    try {
      const result = calculateBazi(input);
      trackEvent("complete_bazi");
      await onResult(result, { chartName: form.chartName.trim() });
      if (resultScrollId) {
        window.setTimeout(() => document.getElementById(resultScrollId)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "排盤失敗，請檢查輸入資料。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className={`form-section ${compact ? "compact-birth-form" : ""}`} id={sectionId}>
      <div className="section-heading centered">
        <span className="section-kicker">{kicker}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <form className="birth-card" onFocusCapture={() => trackEvent("start_bazi")} onSubmit={submit} noValidate>
        <div className="form-card-topline">
          <span>國曆出生資料</span>
          <button type="button" className="text-button" onClick={useDemo}>填入臺南驗收示例</button>
        </div>
        <label className="chart-name-field">命盤名稱（選填）
          <input maxLength={24} placeholder="例如：自己、媽媽、小明" value={form.chartName} onChange={(event) => update("chartName", event.target.value)} />
          <small>僅供辨識命盤，不參與八字排盤與分析。</small>
        </label>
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
          <label className={form.gender === "male" ? "selected" : ""}><input type="radio" name={`gender-${sectionId}`} checked={form.gender === "male"} onChange={() => update("gender", "male")} />男</label>
          <label className={form.gender === "female" ? "selected" : ""}><input type="radio" name={`gender-${sectionId}`} checked={form.gender === "female"} onChange={() => update("gender", "female")} />女</label>
        </fieldset>
        <label className="solar-toggle">
          <input type="checkbox" checked={form.useTrueSolarTime} onChange={(event) => update("useTrueSolarTime", event.target.checked)} />
          <span className="toggle-track"><i /></span>
          <span><strong>採用真太陽時</strong><small>系統會根據出生地點修正當地實際太陽時間，使時柱計算更加準確。</small></span>
        </label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-button submit-button" type="submit" disabled={submitting}>{submitting ? "正在準備命盤…" : submitLabel} <span>→</span></button>
        <p className="form-privacy">{privacyNotice}</p>
      </form>
    </section>
  );
}
