import type { BaziResult } from "./bazi/types";

const LEGACY_CHART_TOKEN_KEY = "zangyige-current-chart-token";
const CHART_LIBRARY_KEY = "zangyige-chart-library-v2";
const SELECTED_CHART_TOKEN_KEY = "zangyige-selected-chart-token-v2";
const CHART_LABELS_KEY = "zangyige-chart-labels-v1";
const MAX_SAVED_CHARTS = 12;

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
  displayName?: string;
}

export interface ChartEntitlement {
  status: "locked" | "unlocked";
  redeemedAt: string | null;
  reportExpiresAt: string | null;
}

export interface SavedChartEntry {
  token: string;
  chart: SavedChartSummary;
  entitlement: ChartEntitlement;
}

interface SavedChartResponse {
  token: string;
  chart: SavedChartSummary;
}

interface ChartSessionResponse {
  chart: SavedChartSummary;
  entitlement?: ChartEntitlement;
}

const lockedEntitlement = (): ChartEntitlement => ({
  status: "locked",
  redeemedAt: null,
  reportExpiresAt: null,
});

function parseTokens(value: string | null) {
  if (!value) return [] as string[];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.length >= 16).slice(0, MAX_SAVED_CHARTS);
  } catch {
    return [];
  }
}

function saveTokens(tokens: string[]) {
  const unique = Array.from(new Set(tokens.filter(Boolean))).slice(0, MAX_SAVED_CHARTS);
  window.localStorage.setItem(CHART_LIBRARY_KEY, JSON.stringify(unique));
  return unique;
}

function savedChartLabels() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(CHART_LABELS_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, string> : {};
  } catch {
    return {} as Record<string, string>;
  }
}

export function setSavedChartDisplayName(chartId: string, displayName: string) {
  const labels = savedChartLabels();
  const normalized = displayName.trim().slice(0, 24);
  if (normalized) labels[chartId] = normalized;
  else delete labels[chartId];
  window.localStorage.setItem(CHART_LABELS_KEY, JSON.stringify(labels));
  return normalized;
}

function withDisplayName(chart: SavedChartSummary, index = 0): SavedChartSummary {
  return { ...chart, displayName: savedChartLabels()[chart.id] || `命盤 ${index + 1}` };
}

export function savedChartTokens() {
  const stored = parseTokens(window.localStorage.getItem(CHART_LIBRARY_KEY));
  const legacy = window.localStorage.getItem(LEGACY_CHART_TOKEN_KEY) || "";
  if (!legacy || stored.includes(legacy)) return stored;
  return saveTokens([legacy, ...stored]);
}

export function currentChartToken() {
  const tokens = savedChartTokens();
  const selected = window.localStorage.getItem(SELECTED_CHART_TOKEN_KEY) || window.localStorage.getItem(LEGACY_CHART_TOKEN_KEY) || "";
  return tokens.includes(selected) ? selected : (tokens[0] || "");
}

export function selectChartToken(token: string) {
  const tokens = savedChartTokens();
  if (!tokens.includes(token)) throw new Error("找不到這份命盤，請重新選擇。");
  window.localStorage.setItem(SELECTED_CHART_TOKEN_KEY, token);
  window.localStorage.setItem(LEGACY_CHART_TOKEN_KEY, token);
}

export function clearCurrentChart() {
  window.localStorage.removeItem(SELECTED_CHART_TOKEN_KEY);
  window.localStorage.removeItem(LEGACY_CHART_TOKEN_KEY);
}

export function forgetChartToken(token: string) {
  const wasSelected = currentChartToken() === token;
  const next = saveTokens(savedChartTokens().filter((item) => item !== token));
  if (!wasSelected) return;
  const replacement = next[0] || "";
  if (replacement) selectChartToken(replacement);
  else clearCurrentChart();
}

export async function deleteSavedChart(token: string): Promise<{ retainedPurchase: boolean }> {
  const response = await fetch("/api/charts", {
    method: "DELETE",
    headers: { Accept: "application/json", "X-Chart-Token": token },
  });
  const payload = await response.json() as { retainedPurchase?: boolean; error?: string };
  if (!response.ok) throw new Error(payload.error || "命盤刪除失敗，請稍後再試。");
  forgetChartToken(token);
  return { retainedPurchase: Boolean(payload.retainedPurchase) };
}

async function fetchChartEntry(token: string): Promise<SavedChartEntry | null> {
  const response = await fetch("/api/chart-session", {
    headers: { Accept: "application/json", "X-Chart-Token": token },
  });
  if (!response.ok) return null;
  const payload = await response.json() as ChartSessionResponse;
  return {
    token,
    chart: payload.chart,
    entitlement: payload.entitlement || lockedEntitlement(),
  };
}

export async function loadChartLibrary(): Promise<SavedChartEntry[]> {
  const tokens = savedChartTokens();
  if (!tokens.length) return [];
  const results = await Promise.all(tokens.map((token) => fetchChartEntry(token)));
  const entries = results.filter((entry): entry is SavedChartEntry => Boolean(entry));
  const validTokens = saveTokens(entries.map((entry) => entry.token));
  if (!validTokens.length) clearCurrentChart();
  else if (!validTokens.includes(currentChartToken())) selectChartToken(validTokens[0]);
  return entries.map((entry, index) => ({ ...entry, chart: withDisplayName(entry.chart, index) }));
}

export async function saveCurrentChart(chart: BaziResult, displayName = ""): Promise<SavedChartSummary> {
  const response = await fetch("/api/charts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chart }),
  });
  const payload = await response.json() as SavedChartResponse & { error?: string };
  if (!response.ok) throw new Error(payload.error || "命盤保存失敗，請稍後再試。");
  const tokens = savedChartTokens().filter((token) => token !== payload.token);
  saveTokens([payload.token, ...tokens]);
  selectChartToken(payload.token);
  if (displayName.trim()) setSavedChartDisplayName(payload.chart.id, displayName);
  return withDisplayName(payload.chart);
}

export async function loadCurrentChart(): Promise<SavedChartSummary | null> {
  const chartToken = currentChartToken();
  if (!chartToken) return null;
  const entry = await fetchChartEntry(chartToken);
  if (!entry) {
    forgetChartToken(chartToken);
    return null;
  }
  return withDisplayName(entry.chart);
}
