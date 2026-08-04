import { calculateBazi } from "./engine";

export interface AcceptanceCheck {
  label: string;
  passed: boolean;
  actual: string;
  expected: string;
}

export interface AcceptanceResult {
  passed: boolean;
  checks: AcceptanceCheck[];
}

/**
 * Runtime safety gate. The public report must not be generated if this fixed
 * chart stops matching the project standard after a future engine change.
 */
export function runEngineAcceptance(): AcceptanceResult {
  try {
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
    const checks: AcceptanceCheck[] = [
      {
        label: "真太阳时",
        passed: result.trueSolarTime?.startsWith("1994-05-24T08:39:") ?? false,
        actual: result.trueSolarTime ?? "无",
        expected: "1994-05-24 08:39 左右",
      },
      {
        label: "四柱",
        passed: [result.yearPillar, result.monthPillar, result.dayPillar, result.hourPillar].join("、") === "甲戌、己巳、庚戌、庚辰",
        actual: [result.yearPillar, result.monthPillar, result.dayPillar, result.hourPillar].join("、"),
        expected: "甲戌、己巳、庚戌、庚辰",
      },
      {
        label: "顺逆与起运",
        passed: result.luckDirection === "forward" && result.luckStartAge.display === "约4岁3个月17天" && result.luckStartDate === "1998-09-10",
        actual: `${result.luckDirection}/${result.luckStartAge.display}/${result.luckStartDate}`,
        expected: "forward/约4岁3个月17天/1998-09-10",
      },
      {
        label: "大运序列",
        passed: result.majorLuckCycles.slice(0, 8).map((cycle) => cycle.pillar).join("、") === "庚午、辛未、壬申、癸酉、甲戌、乙亥、丙子、丁丑",
        actual: result.majorLuckCycles.slice(0, 8).map((cycle) => cycle.pillar).join("、"),
        expected: "庚午、辛未、壬申、癸酉、甲戌、乙亥、丙子、丁丑",
      },
      {
        label: "2026 岁运",
        passed: result.currentMajorLuck?.pillar === "壬申" && result.currentAnnualCycle.pillar === "丙午",
        actual: `${result.currentMajorLuck?.pillar ?? "无"}/${result.currentAnnualCycle.pillar}`,
        expected: "壬申/丙午",
      },
    ];
    return { passed: checks.every((check) => check.passed), checks };
  } catch (cause) {
    return {
      passed: false,
      checks: [{
        label: "引擎执行",
        passed: false,
        actual: cause instanceof Error ? cause.message : "未知错误",
        expected: "固定命例可正常计算",
      }],
    };
  }
}
