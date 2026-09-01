// @ts-expect-error server-private JavaScript module
import { analyzePrivateChart, __privateTestOnly } from "./private-analysis.mjs";
import { FREE_REPORT_CASES, makeFreeReportChart } from "./free-report-v1-5.fixtures";

describe("免費排盤 V1.5 十組虛構命盤", () => {
  const samples = FREE_REPORT_CASES.map((entry) => {
    const chart = makeFreeReportChart(entry);
    return { id: entry[0], chart, structure: __privateTestOnly.calculateStructure(chart), report: analyzePrivateChart(chart, 2026) };
  });

  it("A｜排盤、正式結構、大運與流年保持一致", () => {
    for (const { chart, structure, report } of samples) {
      expect(chart.calculationStatus).toBe("verified");
      expect(chart.dayMaster).toBe(chart.dayPillar[0]);
      expect(report.core.title).toContain(`${chart.dayMaster}日元`);
      expect(report.core.title).toContain(`月令主氣為${structure.monthMainGod}`);
      expect(report.currentStage.annual_cycle).toEqual({ year: 2026, pillar: chart.currentAnnualCycle.pillar });
      expect(report.currentStage.major_luck?.pillar || null).toBe(chart.currentMajorLuck?.pillar || null);
      expect(report.allFeatures.every((feature: { triggered_rule_ids: string[] }) => feature.triggered_rule_ids.every((id) => id.startsWith("FORMAL:")))).toBe(true);
      if (structure.monthMainGod === "七殺") expect(report.core.structure_name).not.toBe("七殺格");
    }
    expect(new Set(samples.map(({ chart }) => chart.dayMaster)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(samples.map(({ chart }) => chart.monthPillar[1])).size).toBeGreaterThanOrEqual(6);
    expect(new Set(samples.map(({ report }) => report.lifeStage.kind)).size).toBeGreaterThanOrEqual(5);
  });

  it("B｜免費 selector 只選一至三個高優先 feature", () => {
    for (const { structure, report } of samples) {
      expect(report.selectedFeatures.length).toBeGreaterThanOrEqual(1);
      expect(report.selectedFeatures.length).toBeLessThanOrEqual(3);
      expect(report.selectedFeatures.every((feature: { free_eligible: boolean; level: string }) => feature.free_eligible && feature.level !== "CURRENT_TRIGGER")).toBe(true);
      expect(report.currentYear.themes.length).toBeGreaterThanOrEqual(1);
      expect(report.currentYear.themes.length).toBeLessThanOrEqual(2);
      expect(report.pastReviews.length).toBeLessThanOrEqual(3);
      if (structure.isKuiGang) expect(report.selectedFeatures.some((feature: { triggered_rule_ids: string[] }) => feature.triggered_rule_ids.includes("FORMAL:STRUCTURE:KUI_GANG"))).toBe(true);
      if (structure.isJianLu) expect(report.selectedFeatures.some((feature: { triggered_rule_ids: string[] }) => feature.triggered_rule_ids.includes("FORMAL:STRUCTURE:JIAN_LU"))).toBe(true);
    }
    const levels = new Set(samples.flatMap(({ report }) => report.allFeatures.map((feature: { level: string }) => feature.level)));
    expect(levels.has("CURRENT_TRIGGER")).toBe(true);
    expect(levels.has("DISTINCTIVE")).toBe(true);
  });

  it("B2｜特色、優勢與留意事項不重複使用同一個 feature", () => {
    for (const { id, report } of samples) {
      const featureIds = report.selectedFeatures.map((feature: { feature_id: string }) => feature.feature_id);
      const advantageIds = report.advantages.map((point: { feature_id: string }) => point.feature_id);
      const riskIds = report.risks.map((point: { feature_id: string }) => point.feature_id);
      const allIds = [...featureIds, ...advantageIds, ...riskIds];
      expect(new Set(allIds).size).toBe(allIds.length);
      expect(report.version).toBe("FREE_REPORT_V2");
      if (id === "F01") expect(report.risks.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("B3｜補充解讀只保留審計欄位，沒有正式規則時記錄 RULE_GAP", () => {
    for (const { report } of samples) {
      expect(report.interpretationAudit.sourcePriority[0]).toBe("CANGYIGE_FORMAL");
      expect(report.interpretationAudit.supplementaryApplied).toEqual([]);
      expect(report.interpretationAudit.ruleConflicts).toEqual([]);
      expect(report.interpretationAudit.ruleGaps).toEqual(expect.arrayContaining([
        "RULE_GAP:BRANCH:TRINE",
        "RULE_GAP:BRANCH:MEETING",
        "RULE_GAP:BRANCH:PUNISHMENT",
        "RULE_GAP:BRANCH:SELF_PUNISHMENT",
        "RULE_GAP:BRANCH:DESTRUCTION",
      ]));
    }
  });

  it("C｜白話具體、無顧問腔，也不亂猜現實身份", () => {
    const vague = /外部要求集中|職涯結構變化|財務流動性提高|關係界線調整|發展節奏變化|資源整合提升|保持平衡|適時調整|做好規劃|避免壓力過大|你很有責任感/;
    for (const { report } of samples) {
      const visibleCopy = JSON.stringify({
        core: report.core,
        features: report.selectedFeatures,
        advantages: report.advantages,
        risks: report.risks,
        currentStage: report.currentStage,
        pastReviews: report.pastReviews,
        followUp: report.followUp,
      });
      expect(visibleCopy).not.toMatch(vague);
      expect(visibleCopy).not.toMatch(/底子|吃虧|厲害在哪裡|辨識度|賽道|抓手|落地|賦能|財富密碼|人生開掛|逆天改命|藏藝閣|藏易阁/);
      expect(visibleCopy).not.toMatch(/R-[A-Z]|internalBasis|supportRatio|score|threshold/);
      expect(report.followUp.paid_available).toBe(true);
      expect(report.followUp.paid_capability_id).toMatch(/^PAID_/);
      if (report.lifeStage.isMinor) {
        expect(visibleCopy).not.toMatch(/個人財運|換工作|創業|談婚論嫁|婚姻|投資報酬|職位升遷/);
      }
    }
  });
});
