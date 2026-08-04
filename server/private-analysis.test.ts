import { describe, expect, it } from "vitest";
import { calculateBazi } from "../src/lib/bazi/engine";
// This server-only module intentionally has no browser-facing TypeScript declaration.
// @ts-expect-error server-private JavaScript module
import { analyzePrivateChart, __privateTestOnly } from "./private-analysis.mjs";

const chart = calculateBazi({
  birthDate: "1994-05-24",
  birthTime: "08:35",
  birthLocation: "台湾台南",
  latitude: 22.9999,
  longitude: 120.2056,
  timezone: "Asia/Taipei",
  gender: "male",
  useTrueSolarTime: true,
  targetYear: 2026,
});

describe("服务端私人规则分析", () => {
  const report = analyzePrivateChart(chart, 2026);

  it("先完成强弱、特殊格局与喜忌，再生成结果", () => {
    const structure = __privateTestOnly.calculateStructure(chart);
    expect(structure.strength).toBe("strong");
    expect(structure.isMetalKuiGang).toBe(true);
    expect(structure.thickResource).toBe(true);
    expect(structure.favorable).toEqual(expect.arrayContaining(["wood", "water"]));
  });

  it("只返回最终语言，不返回内部规则和判断术语", () => {
    const serialized = JSON.stringify(report);
    expect(serialized).not.toMatch(/Rule ID|R-[A-Z]|internalBasis|basis|用神|忌神|十神|劫财|七杀|正官|偏财|正财/);
    expect(report.features).toHaveLength(5);
    expect(report.features[0].title).toContain("主见很强");
  });

  it("过去五年每年只有一个明确主结论", () => {
    expect(report.pastReviews.map((item: { year: number }) => item.year)).toEqual([2021, 2022, 2023, 2024, 2025]);
    expect(report.pastReviews.every((item: { headline: string; summary: string }) => item.headline.length >= 4 && item.summary.length >= 15)).toBe(true);
    expect(report.pastReviews.find((item: { year: number }) => item.year === 2022)?.headline).toBe("财运明显回落，容易破财");
    expect(JSON.stringify(report.pastReviews)).not.toMatch(/先控制|相关领域|这一年的重点|整体趋势|需要留意/);
  });

  it("当前年份直接给机会、风险和注意领域", () => {
    expect(report.currentYear.pillar).toBe("丙午");
    expect(report.currentYear.opportunity).toBeTruthy();
    expect(report.currentYear.risk).toBeTruthy();
    expect(report.currentYear.attention).toBeTruthy();
  });
});
