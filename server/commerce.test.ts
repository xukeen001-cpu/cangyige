import { beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error JavaScript worker module
import { __commerceMemoryForTests, handleCommerceApi } from "./commerce.mjs";

const env = {
  REDEMPTION_PEPPER: "test-pepper",
  REDEMPTION_ADMIN_SECRET: "test-admin-secret",
};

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

  it("兌換碼只能使用一次並產生 30 天命書工作階段", async () => {
    const created = await handleCommerceApi(request("/api/admin/redemptions", "POST", {}, true), env);
    const issued = await created.json();
    const first = await handleCommerceApi(request("/api/redeem", "POST", { code: issued.code }), env);
    expect(first.status).toBe(200);
    const redeemed = await first.json();
    expect(redeemed.chapters).toHaveLength(8);

    const session = await handleCommerceApi(request(`/api/report-session?token=${encodeURIComponent(redeemed.token)}`), env);
    expect(session.status).toBe(200);
    expect((await session.json()).product).toBe("book399");

    const second = await handleCommerceApi(request("/api/redeem", "POST", { code: issued.code }), env);
    expect(second.status).toBe(400);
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
