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
    expect(fetch).toHaveBeenCalledTimes(1);

    await handleLineWebhook(await webhookRequest([{
      type: "message",
      replyToken: "reply-next",
      source: { type: "user", userId: "U-human" },
      message: { type: "text", text: "我已經匯款" },
    }]), env);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

