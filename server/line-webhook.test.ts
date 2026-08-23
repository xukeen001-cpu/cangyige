import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Server-private worker module intentionally has no browser declaration.
// @ts-expect-error JavaScript worker module
import { createLineSignature, handleLineWebhook, verifyLineSignature } from "./line-webhook.mjs";
// @ts-expect-error JavaScript worker module
import { __memoryDataForTests } from "./stage-one-data.mjs";

const env = {
  LINE_CHANNEL_SECRET: "test-channel-secret",
  LINE_CHANNEL_ACCESS_TOKEN: "test-channel-token",
  PUBLIC_SITE_URL: "https://example.test",
};

async function webhookRequest(events: unknown[], signatureSecret = env.LINE_CHANNEL_SECRET) {
  const body = JSON.stringify({ destination: "test", events });
  const signature = await createLineSignature(body, signatureSecret);
  return new Request("https://example.test/api/line/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-line-signature": signature },
    body,
  });
}

describe("LINE Messaging API Webhook", () => {
  beforeEach(() => {
    __memoryDataForTests.clear();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
  });

  afterEach(() => vi.unstubAllGlobals());

  it("使用 Channel Secret 驗證原始請求內容", async () => {
    const body = JSON.stringify({ events: [] });
    const signature = await createLineSignature(body, env.LINE_CHANNEL_SECRET);
    expect(await verifyLineSignature(body, signature, env.LINE_CHANNEL_SECRET)).toBe(true);
    expect(await verifyLineSignature(`${body} `, signature, env.LINE_CHANNEL_SECRET)).toBe(false);
  });

  it("拒絕簽章不正確的 Webhook", async () => {
    const response = await handleLineWebhook(await webhookRequest([], "wrong-secret"), env);
    expect(response.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("follow event 回覆三個主要入口", async () => {
    const response = await handleLineWebhook(await webhookRequest([{
      type: "follow",
      replyToken: "reply-token",
      source: { type: "user", userId: "U-follow" },
    }]), env);
    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
    const init = vi.mocked(fetch).mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(String(init.body));
    expect(payload.messages[0].template.actions.map((item: { label: string }) => item.label)).toEqual([
      "免費排盤", "完整八字命書 NT$399", "真人解盤",
    ]);
  });

  it("進入人工處理狀態後不再用 Bot 干擾", async () => {
    await handleLineWebhook(await webhookRequest([{
      type: "message",
      replyToken: "reply-human",
      source: { type: "user", userId: "U-human" },
      message: { type: "text", text: "真人客服" },
    }]), env);
    expect(fetch).not.toHaveBeenCalled();

    await handleLineWebhook(await webhookRequest([{
      type: "message",
      replyToken: "reply-next",
      source: { type: "user", userId: "U-human" },
      message: { type: "text", text: "我已經匯款" },
    }]), env);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("399 與真人解盤訊息導向正式網站頁面", async () => {
    const samples = [
      ["399 命書", "/product?v=flow-20260811"],
      ["真人解盤", "/consultation"],
    ];
    for (const [text, expectedPath] of samples) {
      await handleLineWebhook(await webhookRequest([{
        type: "message",
        replyToken: `reply-${text}`,
        source: { type: "user", userId: `U-${text}` },
        message: { type: "text", text },
      }]), env);
      const init = vi.mocked(fetch).mock.calls.at(-1)?.[1] as RequestInit;
      const payload = JSON.parse(String(init.body));
      expect(payload.messages[0].text).toContain(`https://example.test${expectedPath}`);
    }
  });

  it("兌換碼／客服按鈕只切換真人，不再重複發送 Webhook 等待訊息", async () => {
    for (const event of [
      { type: "message", replyToken: "reply-auto-payment", source: { type: "user", userId: "U-auto-payment" }, message: { type: "text", text: "兌換碼客服" } },
      { type: "message", replyToken: "reply-code", source: { type: "user", userId: "U-code" }, message: { type: "text", text: "兌換碼／真人客服" } },
      { type: "postback", replyToken: "reply-support", source: { type: "user", userId: "U-support" }, postback: { data: "action=support" } },
    ]) {
      await handleLineWebhook(await webhookRequest([event]), env);
      expect(fetch).not.toHaveBeenCalled();
    }
  });

  it("網站送出的 399 購買訊息立即回覆正確匯款資料", async () => {
    const userId = "U-book-payment";
    await handleLineWebhook(await webhookRequest([{
      type: "message",
      replyToken: "reply-human-first",
      source: { type: "user", userId },
      message: { type: "text", text: "真人客服" },
    }]), env);
    expect(fetch).not.toHaveBeenCalled();

    await handleLineWebhook(await webhookRequest([{
      type: "message",
      replyToken: "reply-book-payment",
      source: { type: "user", userId },
      message: {
        type: "text",
        text: "我要購買《藏易閣 八字命書》NT$399，請提供人工匯款說明。\n命盤資料代號：ZY-TEST",
      },
    }]), env);

    expect(fetch).toHaveBeenCalledTimes(1);
    const init = vi.mocked(fetch).mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(String(init.body));
    expect(payload.messages[0].text).toContain("中國信託（822）");
    expect(payload.messages[0].text).toContain("772540186945");
    expect(payload.messages[0].text).toContain("金額：NT$399");
    expect(payload.messages[0].text).toContain("中午 12:00");
    expect(payload.messages[0].text).not.toContain("/product");
  });

  it("網站送出的真人解盤預約訊息立即回覆 3,600 元匯款資料", async () => {
    await handleLineWebhook(await webhookRequest([{
      type: "message",
      replyToken: "reply-consultation-payment",
      source: { type: "user", userId: "U-consultation-payment" },
      message: {
        type: "text",
        text: "【藏易閣真人完整解盤】\n服務：45 分鐘／NT$3,600\n請客服協助確認付款與可預約時間。",
      },
    }]), env);

    expect(fetch).toHaveBeenCalledTimes(1);
    const init = vi.mocked(fetch).mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(String(init.body));
    expect(payload.messages[0].text).toContain("中國信託（822）");
    expect(payload.messages[0].text).toContain("772540186945");
    expect(payload.messages[0].text).toContain("費用：NT$3,600");
    expect(payload.messages[0].text).toContain("確認可預約時段");
  });

  it("兌換碼求助仍只轉真人，不重複發送 Webhook 等待訊息", async () => {
    await handleLineWebhook(await webhookRequest([{
      type: "message",
      replyToken: "reply-code-help",
      source: { type: "user", userId: "U-code-help" },
      message: { type: "text", text: "我的《藏易閣 八字命書》兌換碼需要客服協助。" },
    }]), env);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("影音入口保留，蝦皮入口使用後台既有正式賣場網址", async () => {
    for (const text of ["影音頻道", "蝦皮商城"]) {
      await handleLineWebhook(await webhookRequest([{
        type: "message",
        replyToken: `reply-${text}`,
        source: { type: "user", userId: `U-${text}` },
        message: { type: "text", text },
      }]), env);
      const init = vi.mocked(fetch).mock.calls.at(-1)?.[1] as RequestInit;
      const payload = JSON.parse(String(init.body));
      if (text === "影音頻道") {
        expect(payload.messages[0].text).toContain("尚未設定");
        expect(payload.messages[0].text).not.toMatch(/https?:\/\//);
      } else {
        expect(payload.messages[0].text).toContain("https://shopee.tw/shop/955564906");
      }
    }
  });
});
