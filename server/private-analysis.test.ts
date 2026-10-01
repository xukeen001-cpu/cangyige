import { describe, expect, it } from "vitest";
import { calculateBazi } from "../src/lib/bazi/engine";
// This server-only module intentionally has no browser-facing TypeScript declaration.
// @ts-expect-error server-private JavaScript module
import { analyzePaidChart, analyzePrivateChart, __privateTestOnly } from "./private-analysis.mjs";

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

  it("內部 evidence 保留 V2 feature 與 rule IDs，不夾帶內部計算權重", () => {
    const serialized = JSON.stringify(report);
    // Evidence IDs belong in this server-only source. Public projection privacy
    // is checked by rule-fusion/checks.mjs and actual /api/chart-analysis E2E.
    expect(serialized).not.toMatch(/"(?:internalBasis|supportRatio|scores?|threshold)"\s*:/);
    expect(report.version).toBe("FREE_REPORT_V2");
    expect(report.selectedFeatures.length).toBeGreaterThanOrEqual(1);
    expect(report.selectedFeatures.length).toBeLessThanOrEqual(3);
    expect(report.selectedFeatures[0].display_name).toContain("主見很強");
    expect(report.allFeatures.every((item: { feature_id: string; level: string; importance: string; triggered_rule_ids: string[]; paid_capability_id: string | null }) => item.feature_id && item.level && item.importance && Array.isArray(item.triggered_rule_ids) && "paid_capability_id" in item)).toBe(true);
    expect(report.core.structure_name).toBe("魁罡日結構");
  });

  it("過去五年只挑二至三個最值得驗證的年份", () => {
    expect(report.pastReviews.length).toBeGreaterThanOrEqual(2);
    expect(report.pastReviews.length).toBeLessThanOrEqual(3);
    expect(report.pastReviews.every((item: { headline: string; summary: string }) => item.headline.length >= 4 && item.summary.length >= 15)).toBe(true);
    expect(report.pastReviews.find((item: { year: number }) => item.year === 2022)?.headline).toBe("財運明顯回落，容易破財");
    expect(new Set(report.pastReviews.map((item: { headline: string }) => item.headline)).size).toBe(report.pastReviews.length);
    expect(JSON.stringify(report.pastReviews)).not.toMatch(/先控制|相關領域|這一年的重點|整體趨勢|需要留意/);
  });

  it("免費驗證確實以大運為底盤，再由流年與原局互動決定結果", () => {
    const year2022 = __privateTestOnly.annualCandidates(chart, __privateTestOnly.calculateStructure(chart), 2022);
    const year2023 = __privateTestOnly.annualCandidates(chart, __privateTestOnly.calculateStructure(chart), 2023);
    expect(year2022.luck?.pillar).toBe("壬申");
    expect(year2022.tone).toBe("sharp-turn");
    expect(year2022.disrupted).toBe(true);
    expect(year2023.luck?.pillar).toBe("壬申");
    expect(year2023.reinforcesLuck).toBe(true);
    expect(year2023.tone).toBe("accelerating");
  });

  it("免費輸出只提供目前大運，不回傳全部大運文案", () => {
    expect(report.currentStage.major_luck.pillar).toBe("壬申");
    expect(report).not.toHaveProperty("luckOutlooks");
  });

  it("當前年份依正式排序只給一至二個主題", () => {
    expect(report.currentYear.pillar).toBe("丙午");
    expect(report.currentYear.overall).toBeTruthy();
    expect(report.currentYear.themes.length).toBeGreaterThanOrEqual(1);
    expect(report.currentYear.themes.length).toBeLessThanOrEqual(2);
    expect(report.currentYear.themes[0].title).toContain("高壓硬仗");
  });

  it("399 命書使用本次命盤與既有規則產生卷首及四大深度部分", () => {
    const paid = analyzePaidChart(chart, 2026);
    const serialized = JSON.stringify(paid);
    const timeline = paid.chapters.find((chapter: { number: string }) => chapter.number === "03");
    const annualSections = timeline.sections.filter((section: { heading: string }) => section.heading.includes("｜逐年詳批"));
    const luckSections = timeline.sections.filter((section: { heading: string }) => /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]大運｜/.test(section.heading));
    expect(paid.chapters).toHaveLength(5);
    expect(paid.formatVersion).toBe("399 高價值八字命書 V1.2");
    expect(paid.chapters.every((chapter: { lead: string; sections: unknown[] }) => chapter.lead.length >= 20 && chapter.sections.length >= 1)).toBe(true);
    expect(serialized).toContain("甲戌、己巳、庚戌、庚辰");
    expect(serialized).toContain("壬申大運");
    expect(serialized).toContain("魁罡結構");
    expect(serialized).toContain("第一用神：木");
    expect(serialized).toContain("第二喜神：水");
    expect(serialized).toContain("最需節制：火");
    expect(annualSections.map((section: { heading: string }) => section.heading)).toEqual([
      "2026 年 · 丙午｜逐年詳批",
      "2027 年 · 丁未｜逐年詳批",
      "2028 年 · 戊申｜逐年詳批 · 交運年",
    ]);
    expect(annualSections.every((section: { bullets: string[] }) => section.bullets.length === 4)).toBe(true);
    expect(annualSections[0].body).not.toBe(annualSections[1].body);
    expect(luckSections).toHaveLength(chart.majorLuckCycles.length);
    expect(luckSections.every((section: { bullets: string[] }) => section.bullets.some((item) => item.startsWith("能凸顯的優勢：")) && section.bullets.some((item) => item.startsWith("帶來的好處：")) && section.bullets.some((item) => item.startsWith("可能的壞處：")))).toBe(true);
    expect(serialized).not.toMatch(/歷史回溯|回溯驗證|過去三年|未來三年/);
    expect(serialized).toContain("3、8");
    expect(serialized).toContain("1、6");
    expect(serialized).not.toMatch(/R-[A-Z]|根據檔案|系統檢索|排盤計算中|正在讀取資料庫/);
    expect(serialized).not.toMatch(/必定死亡|一定得癌症|必定自傷|一定家暴/);
    expect(serialized).not.toMatch(/等待命盤|待補規則|假資料|placeholder/i);
  });

  it("不同命盤不會得到同一份固定文案", () => {
    const otherChart = calculateBazi({
      birthDate: "1990-01-01",
      birthTime: "12:00",
      birthLocation: "臺灣臺北",
      latitude: 25.033,
      longitude: 121.5654,
      timezone: "Asia/Taipei",
      gender: "female",
      useTrueSolarTime: true,
      targetYear: 2026,
      coordinateSource: "city-center",
    });
    const first = JSON.stringify(analyzePaidChart(chart, 2026));
    const second = JSON.stringify(analyzePaidChart(otherChart, 2026));
    expect(second).toContain(`${otherChart.yearPillar}、${otherChart.monthPillar}、${otherChart.dayPillar}、${otherChart.hourPillar}`);
    expect(second).not.toBe(first);
  });

  it("幼兒不分析個人財運、工作或婚姻，且不產生出生前年份", () => {
    const infantChart = calculateBazi({
      birthDate: "2025-03-18",
      birthTime: "10:20",
      birthLocation: "臺灣臺北市",
      latitude: 25.0375,
      longitude: 121.5637,
      timezone: "Asia/Taipei",
      gender: "female",
      useTrueSolarTime: true,
      targetYear: 2026,
      coordinateSource: "city-center",
    });
    const free = analyzePrivateChart(infantChart, 2026);
    const paid = analyzePaidChart(infantChart, 2026);
    const lifeChapter = paid.chapters.find((chapter: { number: string }) => chapter.number === "02");
    const timeline = paid.chapters.find((chapter: { number: string }) => chapter.number === "03");
    const annualSections = timeline.sections.filter((section: { heading: string }) => section.heading.includes("｜逐年詳批"));
    const firstLuck = timeline.sections.find((section: { heading: string }) => section.heading.startsWith(`${infantChart.majorLuckCycles[0].pillar}大運｜`));
    expect(free.lifeStage.label).toBe("幼兒成長期");
    expect(free.pastReviews.map((item: { year: number }) => item.year)).toEqual([2025]);
    expect(free.allFeatures.map((item: { feature_type: string }) => item.feature_type)).toEqual(expect.arrayContaining(["成長", "家庭", "同儕"]));
    expect(free.allFeatures.map((item: { feature_type: string }) => item.feature_type)).not.toEqual(expect.arrayContaining(["工作", "金錢", "感情"]));
    expect(JSON.stringify({ features: free.allFeatures, pastReviews: free.pastReviews, currentYear: free.currentYear })).not.toMatch(/個人財運|換工作|談婚論嫁|婚姻|職位|創業/);
    expect(JSON.stringify(lifeChapter)).not.toMatch(/事業定位|財富密碼|情感與婚姻|上班|創業|伴侶/);
    expect(JSON.stringify(lifeChapter)).toMatch(/成長|家庭|同儕|照顧/);
    expect(annualSections.every((section: { badge: string; bullets: string[] }) => /滿 \d+ 歲/.test(section.badge) && !JSON.stringify(section).match(/個人財運|換工作|談婚論嫁|婚姻/))).toBe(true);
    expect(JSON.stringify(firstLuck)).toMatch(/學習|家庭|同儕|成長/);
  });

  it("學齡與青少年分別聚焦課業、家庭、同儕及升學方向", () => {
    const makeChart = (birthDate: string) => calculateBazi({
      birthDate,
      birthTime: "14:10",
      birthLocation: "臺灣臺中市",
      latitude: 24.1477,
      longitude: 120.6736,
      timezone: "Asia/Taipei",
      gender: "male",
      useTrueSolarTime: true,
      targetYear: 2026,
      coordinateSource: "city-center",
    });
    const school = analyzePrivateChart(makeChart("2014-06-06"), 2026);
    const teen = analyzePrivateChart(makeChart("2009-06-06"), 2026);
    expect(school.currentYear.lifeStage).toBe("學齡成長期");
    expect(JSON.stringify(school.currentYear)).toMatch(/學習|課業|家庭|同儕/);
    expect(JSON.stringify(school.currentYear)).not.toMatch(/婚姻|換工作|創業/);
    expect(teen.currentYear.lifeStage).toBe("升學探索期");
    expect(JSON.stringify(teen.currentYear)).toMatch(/升學|課業|方向|同儕/);
    expect(JSON.stringify(teen.currentYear)).not.toMatch(/婚姻|換工作|創業/);
  });
});
