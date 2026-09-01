import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { analyzePillarRelations, presentPillars } from "../src/lib/bazi/presentation";
// @ts-expect-error server-private JavaScript module
import { analyzePrivateChart, __privateTestOnly } from "./private-analysis.mjs";
import { FREE_REPORT_CASES, makeFreeReportChart } from "./free-report-v1-5.fixtures";

function list(items: string[]) {
  return items.length ? items.map((item) => `- ${item}`).join("\n") : "- 無正式輸出";
}

function strengthLabel(strength: string) {
  return ({ strong: "偏強", weak: "偏弱", balanced: "中和" } as Record<string, string>)[strength] || strength;
}

function makeSampleOutput() {
  const sections = FREE_REPORT_CASES.slice(0, 6).map((entry) => {
    const chart = makeFreeReportChart(entry);
    const structure = __privateTestOnly.calculateStructure(chart);
    const report = analyzePrivateChart(chart, 2026);
    const pillars = presentPillars(chart);
    const relations = analyzePillarRelations(chart);
    const ruleIds = new Set([
      ...report.core.triggered_rule_ids,
      ...report.selectedFeatures.flatMap((feature: { triggered_rule_ids: string[] }) => feature.triggered_rule_ids),
      ...report.pastReviews.flatMap((review: { triggered_rule_ids: string[] }) => review.triggered_rule_ids),
    ]);
    return `## ${entry[0]}｜${entry[0] === "F01" ? "臺南固定驗收案例" : report.lifeStage.label}

### 出生與排盤

- 國曆：${entry[1]} ${entry[2]}
- 出生地：${entry[3]}
- 性別：${entry[6] === "male" ? "男" : "女"}
- 真太陽時：${chart.trueSolarTime?.replace("T", " ")}
- 四柱：${chart.yearPillar}、${chart.monthPillar}、${chart.dayPillar}、${chart.hourPillar}
- 日元：${chart.dayMaster}
- 月令：${chart.monthPillar[1]}（主氣 ${structure.monthMainGod}）
- 身強弱：${strengthLabel(structure.strength)}
- 正式結構：${report.core.structure_name}
- 目前大運：${chart.currentMajorLuck?.pillar || "尚未起運"}
- 2026 流年：${chart.currentAnnualCycle.pillar}

### 專業四柱十神

${list(pillars.map((pillar) => `${pillar.label} ${pillar.pillar}｜天干十神：${pillar.stemTenGod}｜地支十神：${pillar.branchTenGod}（主氣）｜藏干：${pillar.hidden.map((hidden) => `${hidden.stem} ${hidden.tenGod}`).join("、")}`))}

### 命盤結構／干支作用

${list(relations.map((relation) => `${relation.positionLabel}｜${relation.pair}｜${relation.label}｜${relation.explanation}`))}

### 正式規則產出的所有主要 feature

${list(report.allFeatures.filter((feature: { level: string }) => feature.level !== "CURRENT_TRIGGER").map((feature: { display_name: string; feature_id: string; level: string; importance: string; triggered_rule_ids: string[] }) => `${feature.display_name}｜${feature.feature_id}｜${feature.level}｜${feature.importance}｜${feature.triggered_rule_ids.join("、")}`))}

### 免費版實際選中的 feature

${list(report.selectedFeatures.map((feature: { display_name: string; free_summary: string }) => `**${feature.display_name}**：${feature.free_summary}`))}

### 你的命局核心

**${report.core.title}**

${report.core.summary}

### 你的發展優勢

${list(report.advantages.map((point: { title: string; summary: string }) => `**${point.title}**：${point.summary}`))}

### 你需要留意的地方

${list(report.risks.map((point: { title: string; summary: string }) => `**${point.title}**：${point.summary}`))}

### 目前大運與當年度流年

${report.currentStage.major_luck ? `**${report.currentStage.major_luck.pillar}大運｜${report.currentStage.major_luck.start_date} 至 ${report.currentStage.major_luck.end_date}**\n\n${report.currentStage.major_luck.summary}` : "尚未起運。"}

**${report.currentYear.year} ${report.currentYear.pillar}**：${report.currentYear.overall}

${list(report.currentYear.themes.map((theme: { label: string; title: string; summary: string }) => `${theme.label}｜${theme.title}：${theme.summary}`))}

### 過往年份驗證

${list(report.pastReviews.map((review: { year: number; pillar: string; headline: string; summary: string }) => `${review.year} ${review.pillar}｜${review.headline}：${review.summary}`))}

### NT$399 CTA 與能力對應

- CTA 問題：${report.followUp.question}
- 承接內容：${report.followUp.answer_promise}
- paid_capability_id：${report.followUp.paid_capability_id}

### triggered_rule_ids

${list([...ruleIds])}

### 規則審計

- RULE_GAP：${report.interpretationAudit.ruleGaps.join("、")}
- RULE_CONFLICT：${report.interpretationAudit.ruleConflicts.join("、") || "無"}
`;
  });
  return `# 藏易閣免費排盤 V2｜臺南與另外五組實際輸出

本檔由現行確定性排盤引擎與伺服器端藏易閣正式規則自動生成。補充解讀層沒有覆蓋任何正式結論；資料不足的項目保留為 RULE_GAP。

生成基準年：2026。

${sections.join("\n---\n\n")}`;
}

describe("免費排盤 V2 人工審核樣本", () => {
  it("生成臺南案例與另外五組不同命局的完整免費輸出", () => {
    const markdown = makeSampleOutput();
    expect((markdown.match(/^## F\d{2}/gm) || [])).toHaveLength(6);
    expect(markdown).toContain("臺南固定驗收案例");
    expect(markdown).toContain("天干十神");
    expect(markdown).toContain("命盤結構／干支作用");
    expect(markdown).not.toMatch(/R-[A-Z]|internalBasis|supportRatio|score|threshold/);
    writeFileSync(resolve("docs/review/free-report-v2/FREE_REPORT_V2_SAMPLE_OUTPUTS.md"), markdown, "utf8");
  });
});
