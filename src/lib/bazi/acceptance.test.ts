import { describe, expect, it } from "vitest";
import { calculateBazi } from "./engine";
import { runEngineAcceptance } from "./acceptance";

describe("1994 臺南固定驗收命例", () => {
  const result = calculateBazi({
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

  it("得到正確真太陽時與四柱", () => {
    expect(result.trueSolarTime).toMatch(/^1994-05-24T08:39:/);
    expect([
      result.yearPillar,
      result.monthPillar,
      result.dayPillar,
      result.hourPillar,
    ]).toEqual(["甲戌", "己巳", "庚戌", "庚辰"]);
  });

  it("得到正確大運方向、起運和序列", () => {
    expect(result.luckDirection).toBe("forward");
    expect(result.luckStartAge.display).toBe("約4歲3個月17天");
    expect(result.luckStartDate).toBe("1998-09-10");
    expect(result.majorLuckCycles.slice(0, 8).map((cycle) => cycle.pillar)).toEqual([
      "庚午", "辛未", "壬申", "癸酉", "甲戌", "乙亥", "丙子", "丁丑",
    ]);
  });

  it("2026 年處於壬申大運、丙午流年", () => {
    expect(result.currentMajorLuck?.pillar).toBe("壬申");
    expect(result.currentAnnualCycle.pillar).toBe("丙午");
  });

  it("運行時安全閘門整體通過", () => {
    const acceptance = runEngineAcceptance();
    expect(acceptance.passed).toBe(true);
    expect(acceptance.checks.every((check) => check.passed)).toBe(true);
  });
});
