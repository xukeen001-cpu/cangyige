import { describe, expect, it } from "vitest";
import { calculateBazi } from "./engine";
import { runEngineAcceptance } from "./acceptance";

describe("1994 台南固定验收命例", () => {
  const result = calculateBazi({
    birthDate: "1994-05-24",
    birthTime: "08:35",
    birthLocation: "台湾台南",
    latitude: 22.9999,
    longitude: 120.2056,
    timezone: "Asia/Taipei",
    gender: "male",
    useTrueSolarTime: true,
    targetYear: 2026,
    coordinateSource: "city-center",
  });

  it("得到正确真太阳时与四柱", () => {
    expect(result.trueSolarTime).toMatch(/^1994-05-24T08:39:/);
    expect([
      result.yearPillar,
      result.monthPillar,
      result.dayPillar,
      result.hourPillar,
    ]).toEqual(["甲戌", "己巳", "庚戌", "庚辰"]);
  });

  it("得到正确大运方向、起运和序列", () => {
    expect(result.luckDirection).toBe("forward");
    expect(result.luckStartAge.display).toBe("约4岁3个月17天");
    expect(result.luckStartDate).toBe("1998-09-10");
    expect(result.majorLuckCycles.slice(0, 8).map((cycle) => cycle.pillar)).toEqual([
      "庚午", "辛未", "壬申", "癸酉", "甲戌", "乙亥", "丙子", "丁丑",
    ]);
  });

  it("2026 年处于壬申大运、丙午流年", () => {
    expect(result.currentMajorLuck?.pillar).toBe("壬申");
    expect(result.currentAnnualCycle.pillar).toBe("丙午");
  });

  it("运行时安全闸门整体通过", () => {
    const acceptance = runEngineAcceptance();
    expect(acceptance.passed).toBe(true);
    expect(acceptance.checks.every((check) => check.passed)).toBe(true);
  });
});
