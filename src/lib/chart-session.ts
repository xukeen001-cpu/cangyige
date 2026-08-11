import type { BaziResult } from "./bazi/types";

const CHART_TOKEN_KEY = "zangyige-current-chart-token";

export interface SavedChartSummary {
  id: string;
  reference: string;
  birthDate: string;
  birthTime: string;
  birthLocation: string;
  gender: "male" | "female";
  timezone: string;
  useTrueSolarTime: boolean;
  trueSolarTime: string | null;
  yearPillar: string;
  monthPillar: string;
  dayPillar: string;
  hourPillar: string;
  dayMaster: string;
  currentMajorLuck: string | null;
  currentAnnualCycle: string;
  expiresAt: string;
}

interface SavedChartResponse {
  token: string;
  chart: SavedChartSummary;
}

function token() {
  return window.localStorage.getItem(CHART_TOKEN_KEY) || "";
}

export function currentChartToken() {
  return token();
}

export function clearCurrentChart() {
  window.localStorage.removeItem(CHART_TOKEN_KEY);
}

export async function saveCurrentChart(chart: BaziResult): Promise<SavedChartSummary> {
  const response = await fetch("/api/charts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chart }),
  });
  const payload = await response.json() as SavedChartResponse & { error?: string };
  if (!response.ok) throw new Error(payload.error || "命盤保存失敗，請稍後再試。");
  window.localStorage.setItem(CHART_TOKEN_KEY, payload.token);
  return payload.chart;
}

export async function loadCurrentChart(): Promise<SavedChartSummary | null> {
  const chartToken = token();
  if (!chartToken) return null;
  const response = await fetch("/api/chart-session", {
    headers: { Accept: "application/json", "X-Chart-Token": chartToken },
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 404) clearCurrentChart();
    return null;
  }
  const payload = await response.json() as { chart: SavedChartSummary };
  return payload.chart;
}
