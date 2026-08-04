import { describe, expect, it } from "vitest";
import { calculateBazi } from "../src/lib/bazi/engine";
// This server-only module intentionally has no browser-facing TypeScript declaration.
// @ts-expect-error server-private JavaScript module
import { analyzePrivateChart, __privateTestOnly } from "./private-analysis.mjs";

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
});

describe("服務端私人規則分析", () => {
  const report = analyzePrivateChart(chart, 2026);

  it("先完成強弱、特殊格局與喜忌，再生成結果", () => {
    const structure = __privateTestOnly.calculateStructure(chart);
    expect(structure.strength).toBe("strong");
    expect(structure.isMetalKuiGang).toBe(true);
    expect(structure.thickResource).toBe(true);
    expect(structure.favorable).toEqual(expect.arrayContaining(["wood", "water"]));
  });

  it("只返回最終語言，不返回內部規則和判斷術語", () => {
    const serialized = JSON.stringify(report);
    expect(serialized).not.toMatch(/Rule ID|R-[A-Z]|internalBasis|basis|用神|忌神|十神|劫財|七殺|正官|偏財|正財/);
    expect(report.features).toHaveLength(5);
    expect(report.features[0].title).toContain("主見很強");
  });

  it("過去五年每年只有一個明確主結論", () => {
    expect(report.pastReviews.map((item: { year: number }) => item.year)).toEqual([2021, 2022, 2023, 2024, 2025]);
    expect(report.pastReviews.every((item: { headline: string; summary: string }) => item.headline.length >= 4 && item.summary.length >= 15)).toBe(true);
    expect(report.pastReviews.find((item: { year: number }) => item.year === 2022)?.headline).toBe("財運明顯回落，容易破財");
    expect(JSON.stringify(report.pastReviews)).not.toMatch(/先控制|相關領域|這一年的重點|整體趨勢|需要留意/);
  });

  it("當前年份直接給機會、風險和注意領域", () => {
    expect(report.currentYear.pillar).toBe("丙午");
    expect(report.currentYear.opportunity).toBeTruthy();
    expect(report.currentYear.risk).toBeTruthy();
    expect(report.currentYear.attention).toBeTruthy();
  });
});
