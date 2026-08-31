import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error server-private JavaScript module
import { analyzePrivateChart, __privateTestOnly } from "./private-analysis.mjs";
import { FREE_REPORT_CASES, makeFreeReportChart } from "./free-report-v1-5.fixtures";

function list(items: string[]) {
  return items.length ? items.map((item) => `- ${item}`).join("\n") : "- 無";
}

function strengthLabel(strength: string) {
  return {
    strong: "偏強",
    weak: "偏弱",
    balanced: "中和",
  }[strength] || strength;
}

function sampleMarkdown() {
  const sections = FREE_REPORT_CASES.map((entry) => {
    const chart = makeFreeReportChart(entry);
    const structure = __privateTestOnly.calculateStructure(chart);
    const report = analyzePrivateChart(chart, 2026);
    const natalFeatures = report.allFeatures.filter((feature: { level: string }) => feature.level !== "CURRENT_TRIGGER");
    const ruleIds = new Set([
      ...report.core.triggered_rule_ids,
      ...report.selectedFeatures.flatMap((feature: { triggered_rule_ids: string[] }) => feature.triggered_rule_ids),
      ...report.currentYear.themes.map((theme: { domain: string }) => `FORMAL:CURRENT_YEAR:${report.currentYear.pillar}:${theme.domain}`),
      ...report.pastReviews.flatMap((review: { triggered_rule_ids: string[] }) => review.triggered_rule_ids),
    ]);
    return `## ${entry[0]}｜${report.lifeStage.label}

### 1. 出生資料

- 國曆：${entry[1]} ${entry[2]}
- 出生地：${entry[3]}
- 性別：${entry[6] === "male" ? "男" : "女"}
- 四柱：${chart.yearPillar}、${chart.monthPillar}、${chart.dayPillar}、${chart.hourPillar}
- 日元：${chart.dayMaster}
- 月令：${chart.monthPillar[1]}（主氣 ${structure.monthMainGod}）
- 身強弱：${strengthLabel(structure.strength)}
- 目前大運：${chart.currentMajorLuck?.pillar || "尚未起運"}
- 2026 流年：${chart.currentAnnualCycle.pillar}

### 2. 正式規則產出的主要 feature

${list(natalFeatures.map((feature: { display_name: string; level: string; importance: string; feature_id: string; triggered_rule_ids: string[] }) => `${feature.display_name}｜${feature.level}｜${feature.importance}｜${feature.feature_id}｜triggered_rule_ids：${feature.triggered_rule_ids.join("、")}`))}

### 3. 免費版選中的 feature

${list(report.selectedFeatures.map((feature: { display_name: string; level: string }) => `${feature.display_name}｜${feature.level}`))}

### 4. 你的命局核心｜實際文案

**${report.core.title}**

${report.core.summary}

### 5. 你的命局特色｜實際文案

${list(report.selectedFeatures.map((feature: { display_name: string; free_summary: string }) => `**${feature.display_name}**：${feature.free_summary}`))}

### 6. 你的發展優勢｜實際文案

${list(report.advantages.map((point: { title: string; summary: string }) => `**${point.title}**：${point.summary}`))}

### 7. 你需要留意的地方｜實際文案

${list(report.risks.map((point: { title: string; summary: string }) => `**${point.title}**：${point.summary}`))}

### 8. 目前大運｜實際文案

${report.currentStage.major_luck ? `**${report.currentStage.major_luck.pillar}大運｜${report.currentStage.major_luck.start_date} 至 ${report.currentStage.major_luck.end_date}**\n\n${report.currentStage.major_luck.summary}` : "尚未起運，以原局與今年流年為主。"}

### 9. 今年流年｜實際文案

**今年整體**：${report.currentYear.overall}

${list(report.currentYear.themes.map((theme: { label: string; title: string; summary: string }) => `**${theme.label}｜${theme.title}**：${theme.summary}`))}

### 10. 過往年份驗證｜實際文案

${list(report.pastReviews.map((review: { year: number; pillar: string; headline: string; summary: string; details: string[] }) => `**${review.year} ${review.pillar}｜${review.headline}**：${review.summary}${review.details[0] ? ` ${review.details[0]}` : ""}`))}

### 11. NT$399 CTA 與能力對應

- 問題：${report.followUp.question}
- 承接內容：${report.followUp.answer_promise}
- paid_capability_id：\`${report.followUp.paid_capability_id}\`
- paid_available：\`${report.followUp.paid_available}\`

### 12. triggered_rule_ids

${list([...ruleIds].map((id) => `\`${id}\``))}
`;
  });
  return `# 藏易閣免費排盤 V1.5｜10 組虛構命盤實際輸出

本檔由現行排盤引擎與伺服器端正式規則輸出自動生成，目標是供人工逐盤審核「判得對不對、挑得對不對、說得對不對」。所列 \`FORMAL:\` 識別碼只標示已公開的規則結果類型，不包含私人規則庫原始編號、分數、閾值或完整條件表。

生成基準年：2026。

${sections.join("\n---\n\n")}`;
}

describe("V1.5 樣本文案文件", () => {
  it("能由同一組正式輸出重建十組人工審核樣本", () => {
    const markdown = sampleMarkdown();
    expect((markdown.match(/^## F\d{2}/gm) || [])).toHaveLength(10);
    expect(markdown).not.toMatch(/R-[A-Z]|internalBasis|supportRatio|score|threshold/);
    if (process.env.GENERATE_FREE_REPORT_V1_5 === "1") {
      writeFileSync(resolve("docs/review/free-report-v1.5/FREE_REPORT_V1_5_SAMPLE_OUTPUTS.md"), markdown, "utf8");
    }
  });
});
