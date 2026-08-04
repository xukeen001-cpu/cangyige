import { describe, expect, it } from "vitest";
import { calculateBazi, equationOfTimeMinutes, tenGod } from "./engine";
import { Temporal } from "@js-temporal/polyfill";

describe("排盘基础算法", () => {
  it("十神映射符合对照表", () => {
    expect(tenGod("庚", "甲")).toBe("偏财");
    expect(tenGod("庚", "乙")).toBe("正财");
    expect(tenGod("庚", "丙")).toBe("七杀");
    expect(tenGod("庚", "己")).toBe("正印");
  });

  it("均时差近似式在验收日期约为 3.3 分钟", () => {
    expect(equationOfTimeMinutes(Temporal.PlainDate.from("1994-05-24"))).toBeCloseTo(3.28, 1);
  });

  it("超出节气资料范围时拒绝计算", () => {
    expect(() => calculateBazi({
      birthDate: "1800-01-01",
      birthTime: "12:00",
      birthLocation: "测试地点",
      latitude: 0,
      longitude: 0,
      timezone: "UTC",
      gender: "female",
      useTrueSolarTime: true,
    })).toThrow(/1901/);
  });
});
