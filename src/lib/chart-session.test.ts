import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateBazi } from "./bazi/engine";
import { currentChartToken, deleteSavedChart, loadChartLibrary, loadCurrentChart, saveCurrentChart, savedChartTokens, selectChartToken } from "./chart-session";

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
    expect(await saveCurrentChart(chart)).toEqual({ ...summary, displayName: "命盤 1" });
    expect(currentChartToken()).toBe("opaque-chart-token");
    expect(savedChartTokens()).toEqual(["opaque-chart-token"]);
    expect(JSON.stringify(localStorage)).not.toContain("1994-05-24");
    expect(JSON.stringify(localStorage)).not.toContain("庚戌");
  });

  it("重新整理後會把舊版目前命盤遷移到多命盤清單", async () => {
    localStorage.setItem("zangyige-current-chart-token", "opaque-chart-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ chart: summary, entitlement: { status: "locked", redeemedAt: null, reportExpiresAt: null } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadCurrentChart()).toEqual({ ...summary, displayName: "命盤 1" });
    expect(fetchMock).toHaveBeenCalledWith("/api/chart-session", expect.objectContaining({
      headers: expect.objectContaining({ "X-Chart-Token": "opaque-chart-token" }),
    }));
    expect(savedChartTokens()).toEqual(["opaque-chart-token"]);
  });

  it("可以保存、切換並查詢多份命盤的獨立解鎖狀態", async () => {
    localStorage.setItem("zangyige-chart-library-v2", JSON.stringify(["opaque-token-a-1234567890", "opaque-token-b-1234567890"]));
    localStorage.setItem("zangyige-selected-chart-token-v2", "opaque-token-a-1234567890");
    const secondSummary = { ...summary, id: "ZY-C-SECOND", reference: "ZY-C-SECOND", birthDate: "1990-01-01" };
    vi.stubGlobal("fetch", vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      const token = (init.headers as Record<string, string>)["X-Chart-Token"];
      const unlocked = token.includes("token-a");
      return Promise.resolve(new Response(JSON.stringify({
        chart: unlocked ? summary : secondSummary,
        entitlement: unlocked
          ? { status: "unlocked", redeemedAt: "2026-08-14T12:00:00.000Z", reportExpiresAt: "2026-09-13T12:00:00.000Z" }
          : { status: "locked", redeemedAt: null, reportExpiresAt: null },
      }), { status: 200, headers: { "Content-Type": "application/json" } }));
    }));

    const library = await loadChartLibrary();
    expect(library).toHaveLength(2);
    expect(library[0].entitlement.status).toBe("unlocked");
    expect(library[1].entitlement.status).toBe("locked");
    selectChartToken("opaque-token-b-1234567890");
    expect(currentChartToken()).toBe("opaque-token-b-1234567890");
    expect(JSON.stringify(localStorage)).not.toContain("1990-01-01");
  });

  it("刪除命盤後會從裝置清單移除並自動選擇下一份", async () => {
    localStorage.setItem("zangyige-chart-library-v2", JSON.stringify(["opaque-token-a-1234567890", "opaque-token-b-1234567890"]));
    localStorage.setItem("zangyige-selected-chart-token-v2", "opaque-token-a-1234567890");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ removed: true, retainedPurchase: false }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })));

    expect(await deleteSavedChart("opaque-token-a-1234567890")).toEqual({ retainedPurchase: false });
    expect(savedChartTokens()).toEqual(["opaque-token-b-1234567890"]);
    expect(currentChartToken()).toBe("opaque-token-b-1234567890");
  });
});
