import { describe, expect, it } from "vitest";
import { FREE_PAID_CAPABILITY_MAP, PAID_CAPABILITIES, isPaidCapabilityAvailable } from "./report-capabilities.js";

describe("免費／付費內容契約", () => {
  it("所有免費 CTA mapping 都指向現行 NT$399 已有能力", () => {
    const mapped = Object.values(FREE_PAID_CAPABILITY_MAP);
    expect(mapped.length).toBeGreaterThan(0);
    expect(mapped.every((id) => isPaidCapabilityAvailable(id))).toBe(true);
  });

  it("尚未完成的能力一律標示為不可承諾", () => {
    const unavailable = [
      "PAID_PUBLIC_EVIDENCE_CHAIN",
      "PAID_NEXT_LUCK_FIXED_PREVIEW",
      "PAID_VISUAL_LUCK_TIMELINE",
      "PAID_FIXED_HUMAN_QUESTIONS",
      "PAID_TEEN_EARLY_INCOME_BRANCH",
      "PAID_UNSUPPORTED_COMBINATIONS",
    ];
    expect(unavailable.every((id) => PAID_CAPABILITIES[id]?.paid_available === false)).toBe(true);
    expect(unavailable.every((id) => PAID_CAPABILITIES[id]?.promise === "")).toBe(true);
  });

  it("現行能力都具有可向客戶說明的繁體中文承諾", () => {
    const available = Object.values(PAID_CAPABILITIES).filter((item) => item.paid_available);
    expect(available.every((item) => item.promise.length >= 12)).toBe(true);
    expect(JSON.stringify(available)).not.toMatch(/[这说转应处还发学个与为后开关问时现进]/);
  });
});
