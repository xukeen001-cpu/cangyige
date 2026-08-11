import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateBazi } from "./bazi/engine";
import { clearCurrentChart, currentChartToken, loadCurrentChart, saveCurrentChart } from "./chart-session";

const chart = calculateBazi({
  birthDate: "1994-05-24",
  birthTime: "08:35",
  birthLocation: "臺灣臺南",
  latitude: 22.9999,
  longitude: 120.2056,
  timezone: "Asia/Taipei",
  gender: "male",
  useTrueSolarTime: true,
  targetYear: 2026,
  coordinateSource: "city-center",
});

const summary = {
  id: "ZY-C-TEST",
  reference: "ZY-C-TEST",
  birthDate: "1994-05-24",
  birthTime: "08:35",
  birthLocation: "臺灣臺南",
  gender: "male" as const,
  timezone: "Asia/Taipei",
  useTrueSolarTime: true,
  trueSolarTime: chart.trueSolarTime,
  yearPillar: chart.yearPillar,
  monthPillar: chart.monthPillar,
  dayPillar: chart.dayPillar,
  hourPillar: chart.hourPillar,
  dayMaster: chart.dayMaster,
  currentMajorLuck: chart.currentMajorLuck?.pillar || null,
  currentAnnualCycle: chart.currentAnnualCycle.pillar,
  expiresAt: "2026-09-10T00:00:00.000Z",
};

describe("免費排盤命盤工作階段", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("瀏覽器只保存不透明代碼，不保存出生資料或完整命盤", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ token: "opaque-chart-token", chart: summary }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    })));
    expect(await saveCurrentChart(chart)).toEqual(summary);
    expect(currentChartToken()).toBe("opaque-chart-token");
    expect(JSON.stringify(localStorage)).not.toContain("1994-05-24");
    expect(JSON.stringify(localStorage)).not.toContain("庚戌");
  });

  it("重新整理後以代碼取回同一份命盤，也可以主動更換", async () => {
    localStorage.setItem("zangyige-current-chart-token", "opaque-chart-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ chart: summary }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadCurrentChart()).toEqual(summary);
    expect(fetchMock).toHaveBeenCalledWith("/api/chart-session", expect.objectContaining({
      headers: expect.objectContaining({ "X-Chart-Token": "opaque-chart-token" }),
    }));
    clearCurrentChart();
    expect(currentChartToken()).toBe("");
  });
});
