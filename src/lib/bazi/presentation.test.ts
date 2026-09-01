import { describe, expect, it } from "vitest";
import { calculateBazi } from "./engine";
import { analyzePillarRelations, branchTenGod, presentPillars, RELATION_RULE_GAPS } from "./presentation";

const tainanChart = calculateBazi({
  birthDate: "1994-05-24",
  birthTime: "08:35",
  birthLocation: "臺灣臺南市",
  latitude: 22.9999,
  longitude: 120.2269,
  timezone: "Asia/Taipei",
  gender: "male",
  useTrueSolarTime: true,
  targetYear: 2026,
  coordinateSource: "city-center",
});

describe("免費排盤 V2 專業四柱展示適配", () => {
  it("四柱各自提供天干十神、地支主氣十神與藏干十神", () => {
    const pillars = presentPillars(tainanChart);
    expect(pillars).toHaveLength(4);
    expect(pillars.map((item) => item.stemTenGod)).toEqual(["偏財", "正印", "日主", "比肩"]);
    expect(pillars.map((item) => item.branchTenGod)).toEqual(["偏印", "七殺", "偏印", "偏印"]);
    expect(pillars.every((item) => item.hidden.length > 0 && item.hidden.every((hidden) => hidden.tenGod))).toBe(true);
    expect(branchTenGod(tainanChart, "month")).toBe("七殺");
  });

  it("五行顏色只依干支本身的五行映射", () => {
    const pillars = presentPillars(tainanChart);
    expect(pillars.map((item) => [item.stemElement, item.branchElement])).toEqual([
      ["wood", "earth"],
      ["earth", "fire"],
      ["metal", "earth"],
      ["metal", "earth"],
    ]);
  });

  it("臺南驗收命盤列出明確位置的干合與支沖", () => {
    const relations = analyzePillarRelations(tainanChart);
    expect(relations).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "stem-combine", pair: "甲己合", positionLabel: "年柱與月柱" }),
      expect.objectContaining({ type: "branch-clash", pair: "辰戌沖", positionLabel: "年柱與時柱" }),
      expect.objectContaining({ type: "branch-clash", pair: "辰戌沖", positionLabel: "日柱與時柱", formalRuleId: "FORMAL:BRANCH:DAY_CLASH" }),
    ]));
  });

  it("未完整支援的關係只進入 RULE_GAP，不偽造判斷", () => {
    expect(RELATION_RULE_GAPS.map((item) => item.id)).toEqual([
      "RULE_GAP:BRANCH:TRINE",
      "RULE_GAP:BRANCH:MEETING",
      "RULE_GAP:BRANCH:PUNISHMENT",
      "RULE_GAP:BRANCH:SELF_PUNISHMENT",
      "RULE_GAP:BRANCH:DESTRUCTION",
    ]);
  });
});
