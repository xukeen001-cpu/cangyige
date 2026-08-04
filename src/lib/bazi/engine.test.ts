import { describe, expect, it } from "vitest";
import { calculateBazi, equationOfTimeMinutes, tenGod } from "./engine";
import { Temporal } from "@js-temporal/polyfill";

describe("排盤基礎算法", () => {
  it("十神映射符合對照表", () => {
    expect(tenGod("庚", "甲")).toBe("偏財");
    expect(tenGod("庚", "乙")).toBe("正財");
    expect(tenGod("庚", "丙")).toBe("七殺");
    expect(tenGod("庚", "己")).toBe("正印");
  });

  it("均時差近似式在驗收日期約為 3.3 分鐘", () => {
    expect(equationOfTimeMinutes(Temporal.PlainDate.from("1994-05-24"))).toBeCloseTo(3.28, 1);
  });

  it("超出節氣資料範圍時拒絕計算", () => {
    expect(() => calculateBazi({
      birthDate: "1800-01-01",
      birthTime: "12:00",
      birthLocation: "測試地點",
      latitude: 0,
      longitude: 0,
      timezone: "UTC",
      gender: "female",
      useTrueSolarTime: true,
    })).toThrow(/1901/);
  });
});
