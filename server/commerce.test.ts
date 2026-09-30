import { beforeEach, describe, expect, it } from "vitest";
import { calculateBazi } from "../src/lib/bazi/engine";
// @ts-expect-error JavaScript worker module
import { __commerceMemoryForTests, handleCommerceApi } from "./commerce.mjs";

const env = {
  PAID_REPORT_EDITION: "V1", // Preserve the existing V1 compatibility suite; V2.1 release has its own persistent-flow test.
  REDEMPTION_PEPPER: "test-pepper",
  REDEMPTION_ADMIN_SECRET: "test-admin-secret",
};

const acceptanceChart = calculateBazi({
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

const alternateChart = calculateBazi({
  birthDate: "1990-01-01",
  birthTime: "12:00",
  birthLocation: "臺灣臺北",
  latitude: 25.033,
  longitude: 121.5654,
  timezone: "Asia/Taipei",
  gender: "female",
  useTrueSolarTime: true,
  targetYear: 2026,
  coordinateSource: "city-center",
});

function request(path: string, method = "GET", body?: unknown, admin = false, userId = "") {
  return new Request(`https://example.test${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(admin ? { Authorization: `Bearer ${env.REDEMPTION_ADMIN_SECRET}` } : {}),
      ...(userId ? { "oai-authenticated-user-id": userId } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function saveChart(chart = acceptanceChart) {
  const response = await handleCommerceApi(request("/api/charts", "POST", { chart }), env);
  expect(response.status).toBe(201);
  return response.json() as Promise<{ token: string; chart: { id: string; dayPillar: string; birthDate: string } }>;
}

describe("藏易閣兌換碼與預約服務", () => {
  beforeEach(() => __commerceMemoryForTests.clear());

  it("管理員建立的完整代碼只在建立當下回傳，列表只顯示末四碼", async () => {
    const created = await handleCommerceApi(request("/api/admin/redemptions", "POST", { note: "王小姐／五月訂單" }, true), env);
    expect(created.status).toBe(201);
    const issued = await created.json();
    expect(issued.code).toMatch(/^ZY-(?:[A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);

    const list = await handleCommerceApi(request("/api/admin/redemptions", "GET", undefined, true), env);
    const payload = await list.json();
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0].last4).toBe(issued.code.slice(-4));
    expect(payload.items[0].code).toBeUndefined();
    expect(payload.items[0].note).toBe("王小姐／五月訂單");
  });

  it("以 ChatGPT 帳號登入後只需首次輸入管理密碼完成綁定", async () => {
    const anonymous = await handleCommerceApi(request("/api/admin/session"), env);
    expect(await anonymous.json()).toEqual({ configured: true, signedIn: false, authorized: false });

    const before = await handleCommerceApi(request("/api/admin/session", "GET", undefined, false, "chatgpt-user-1"), env);
    expect(await before.json()).toEqual({ configured: true, signedIn: true, authorized: false });

    const wrong = await handleCommerceApi(request("/api/admin/bootstrap", "POST", { secret: "wrong" }, false, "chatgpt-user-1"), env);
    expect(wrong.status).toBe(401);

    const bound = await handleCommerceApi(request("/api/admin/bootstrap", "POST", { secret: env.REDEMPTION_ADMIN_SECRET }, false, "chatgpt-user-1"), env);
    expect(bound.status).toBe(201);

    const after = await handleCommerceApi(request("/api/admin/session", "GET", undefined, false, "chatgpt-user-1"), env);
    expect((await after.json()).authorized).toBe(true);
    const created = await handleCommerceApi(request("/api/admin/redemptions", "POST", { note: "已綁定帳號建立" }, false, "chatgpt-user-1"), env);
    expect(created.status).toBe(201);
  });

  it("免費排盤後保存結構化命盤，客戶端只持有不透明代碼", async () => {
    const saved = await saveChart();
    expect(saved.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(saved.token).not.toContain("1994");
    expect(saved.chart.birthDate).toBe("1994-05-24");
    expect(saved.chart.dayPillar).toBe("庚戌");

    const sessionRequest = new Request("https://example.test/api/chart-session", {
      headers: { "X-Chart-Token": saved.token },
    });
    const session = await handleCommerceApi(sessionRequest, env);
    expect(session.status).toBe(200);
    expect((await session.json()).chart.id).toBe(saved.chart.id);
  });

  it("本機 Vite 代理可保存命盤，但外部來源仍會被拒絕", async () => {
    const localResponse = await handleCommerceApi(new Request("http://127.0.0.1:8787/api/charts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:5173" },
      body: JSON.stringify({ chart: acceptanceChart }),
    }), env);
    expect(localResponse.status).toBe(201);

    const foreignResponse = await handleCommerceApi(new Request("https://example.test/api/charts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://foreign.example" },
      body: JSON.stringify({ chart: acceptanceChart }),
    }), env);
    expect(foreignResponse.status).toBe(403);
  });

  it("兌換碼綁定同一份命盤並產生 30 天真實命書工作階段", async () => {
    const saved = await saveChart();
    const created = await handleCommerceApi(request("/api/admin/redemptions", "POST", {}, true), env);
    const issued = await created.json();
    const first = await handleCommerceApi(request("/api/redeem", "POST", { code: issued.code, chartToken: saved.token }), env);
    expect(first.status).toBe(200);
    const redeemed = await first.json();
    expect(redeemed.chapters).toHaveLength(5);
    expect(redeemed.report.chapters).toHaveLength(5);
    expect(redeemed.chart.dayPillar).toBe("庚戌");
    expect(JSON.stringify(redeemed.report)).toContain("甲戌、己巳、庚戌、庚辰");
    expect(JSON.stringify(redeemed.report)).not.toMatch(/等待命盤|待補規則|假資料|placeholder/i);

    __commerceMemoryForTests.downgradeReports();
    const session = await handleCommerceApi(new Request("https://example.test/api/report-session", {
      headers: { "X-Report-Token": redeemed.token },
    }), env);
    expect(session.status).toBe(200);
    const sessionPayload = await session.json();
    expect(sessionPayload.product).toBe("book399");
    expect(sessionPayload.chart.id).toBe(saved.chart.id);
    expect(sessionPayload.report.ruleVersion).toBe("藏易閣個人規則庫 V1.0");
    expect(sessionPayload.report.formatVersion).toBe("399 高價值八字命書 V1.2");
    expect(JSON.stringify(sessionPayload.report)).not.toContain("舊版回溯");

    const otherSaved = await saveChart(alternateChart);
    const second = await handleCommerceApi(request("/api/redeem", "POST", { code: issued.code, chartToken: otherSaved.token }), env);
    expect(second.status).toBe(400);
  });

  it("同一裝置可管理多份命盤，每份命盤分別顯示兌換狀態並恢復自己的命書", async () => {
    const firstChart = await saveChart();
    const secondChart = await saveChart(alternateChart);

    const firstBefore = await handleCommerceApi(new Request("https://example.test/api/chart-session", {
      headers: { "X-Chart-Token": firstChart.token },
    }), env);
    expect((await firstBefore.json()).entitlement.status).toBe("locked");

    const firstCodeResponse = await handleCommerceApi(request("/api/admin/redemptions", "POST", { note: "第一份命盤" }, true), env);
    const firstCode = await firstCodeResponse.json();
    const firstRedeemed = await handleCommerceApi(request("/api/redeem", "POST", { code: firstCode.code, chartToken: firstChart.token }), env);
    expect(firstRedeemed.status).toBe(200);

    const firstAfter = await handleCommerceApi(new Request("https://example.test/api/chart-session", {
      headers: { "X-Chart-Token": firstChart.token },
    }), env);
    const firstStatus = await firstAfter.json();
    expect(firstStatus.entitlement.status).toBe("unlocked");
    expect(firstStatus.entitlement.redeemedAt).toBeTruthy();

    const secondStatusResponse = await handleCommerceApi(new Request("https://example.test/api/chart-session", {
      headers: { "X-Chart-Token": secondChart.token },
    }), env);
    expect((await secondStatusResponse.json()).entitlement.status).toBe("locked");

    const restored = await handleCommerceApi(request("/api/report-session/restore", "POST", { chartToken: firstChart.token }), env);
    expect(restored.status).toBe(200);
    const restoredPayload = await restored.json();
    expect(restoredPayload.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(restoredPayload.chart.id).toBe(firstChart.chart.id);
    expect(restoredPayload.chart.id).not.toBe(secondChart.chart.id);
    expect(restoredPayload.report.chapters).toHaveLength(5);

    const lockedRestore = await handleCommerceApi(request("/api/report-session/restore", "POST", { chartToken: secondChart.token }), env);
    expect(lockedRestore.status).toBe(404);
  });

  it("未兌換命盤可以永久刪除，之後不能再讀取", async () => {
    const saved = await saveChart(alternateChart);
    const deleted = await handleCommerceApi(new Request("https://example.test/api/charts", {
      method: "DELETE",
      headers: { "X-Chart-Token": saved.token },
    }), env);
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toMatchObject({ removed: true, retainedPurchase: false, chartId: saved.chart.id });

    const after = await handleCommerceApi(new Request("https://example.test/api/chart-session", {
      headers: { "X-Chart-Token": saved.token },
    }), env);
    expect(after.status).toBe(401);
  });

  it("已解鎖命盤移除時保留兌換與命書紀錄", async () => {
    const saved = await saveChart();
    const created = await handleCommerceApi(request("/api/admin/redemptions", "POST", {}, true), env);
    const issued = await created.json();
    expect((await handleCommerceApi(request("/api/redeem", "POST", { code: issued.code, chartToken: saved.token }), env)).status).toBe(200);

    const removed = await handleCommerceApi(new Request("https://example.test/api/charts", {
      method: "DELETE",
      headers: { "X-Chart-Token": saved.token },
    }), env);
    expect(await removed.json()).toMatchObject({ removed: true, retainedPurchase: true, chartId: saved.chart.id });

    const restored = await handleCommerceApi(request("/api/report-session/restore", "POST", { chartToken: saved.token }), env);
    expect(restored.status).toBe(200);
    expect((await restored.json()).chart.id).toBe(saved.chart.id);
  });

  it("沒有命盤、無效兌換碼或已使用兌換碼都不能產生命書", async () => {
    const created = await handleCommerceApi(request("/api/admin/redemptions", "POST", {}, true), env);
    const issued = await created.json();
    const missingChart = await handleCommerceApi(request("/api/redeem", "POST", { code: issued.code }), env);
    expect(missingChart.status).toBe(400);
    expect((await missingChart.json()).error).toContain("命盤");

    const saved = await saveChart();
    const invalid = await handleCommerceApi(request("/api/redeem", "POST", { code: "ZY-AAAA-BBBB-CCCC-DDDD", chartToken: saved.token }), env);
    expect(invalid.status).toBe(400);

    expect((await handleCommerceApi(request("/api/redeem", "POST", { code: issued.code, chartToken: saved.token }), env)).status).toBe(200);
    expect((await handleCommerceApi(request("/api/redeem", "POST", { code: issued.code, chartToken: saved.token }), env)).status).toBe(400);
  });

  it("未授權請求不能建立、查詢或作廢兌換碼", async () => {
    const response = await handleCommerceApi(request("/api/admin/redemptions", "POST", {}), env);
    expect(response.status).toBe(401);
  });

  it("可修改備註、作廢與補發，補發時只回傳一次新完整代碼", async () => {
    const created = await handleCommerceApi(request("/api/admin/redemptions", "POST", { note: "林先生" }, true), env);
    const first = await created.json();
    const noted = await handleCommerceApi(request("/api/admin/redemptions/note", "POST", { id: first.id, note: "林先生／補發測試" }, true), env);
    expect(noted.status).toBe(200);

    const reissued = await handleCommerceApi(request("/api/admin/redemptions/reissue", "POST", { id: first.id }, true), env);
    expect(reissued.status).toBe(201);
    const replacement = await reissued.json();
    expect(replacement.code).toMatch(/^ZY-/);
    expect(replacement.note).toBe("林先生／補發測試");

    const list = await handleCommerceApi(request("/api/admin/redemptions", "GET", undefined, true), env);
    const items = (await list.json()).items;
    expect(items.find((item: { id: string }) => item.id === first.id).status).toBe("revoked");
    expect(items.find((item: { id: string }) => item.id === replacement.id).status).toBe("issued");
  });

  it("拒絕跨來源的管理寫入請求", async () => {
    const crossOrigin = new Request("https://example.test/api/admin/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://attacker.test", "oai-authenticated-user-id": "chatgpt-user-1" },
      body: JSON.stringify({ secret: env.REDEMPTION_ADMIN_SECRET }),
    });
    expect((await handleCommerceApi(crossOrigin, env)).status).toBe(403);
  });

  it("只在使用者主動提交後保存最少的真人預約資料", async () => {
    const response = await handleCommerceApi(request("/api/appointments", "POST", {
      topic: "事業與財運",
      questions: "我正在考慮換工作，想確認今年是否適合主動爭取。",
      preferredSlots: "平日晚上 19:00 後",
    }), env);
    expect(response.status).toBe(201);
    const payload = await response.json();
    expect(payload.id).toMatch(/^ZY-A-/);
    expect(payload.status).toBe("awaiting_line_contact");
  });
});
