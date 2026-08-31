import { getLineConversationMode, setLineConversationMode } from "./stage-one-data.mjs";

const MAX_BODY_BYTES = 512_000;
const HUMAN_KEYWORDS = [
  "兌換碼／真人客服", "真人客服", "人工客服", "聯絡真人", "真人老師", "客服協助", "客服",
  "兌換碼", "兌換問題", "付款確認", "我要購買", "購買命書", "人工匯款", "我已匯款", "末五碼",
];
const BOT_KEYWORDS = ["恢復自動服務", "恢復機器人"];
const PRODUCT_PATH = "/product?v=flow-20260811";
const REDEEM_PATH = "/redeem?v=flow-20260811";
const PAYMENT_BANK = "中國信託（822）";
const PAYMENT_ACCOUNT = "772540186945";

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function bytesToBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

export async function createLineSignature(rawBody, channelSecret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(channelSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  return bytesToBase64(new Uint8Array(signature));
}

export async function verifyLineSignature(rawBody, receivedSignature, channelSecret) {
  if (!rawBody || !receivedSignature || !channelSecret) return false;
  const expected = await createLineSignature(rawBody, channelSecret);
  return constantTimeEqual(expected, receivedSignature);
}

function siteUrl(request, env, path) {
  const configured = String(env.PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const base = configured || new URL(request.url).origin;
  return `${base}${path}`;
}

function welcomeMessage(request, env) {
  return {
    type: "template",
    altText: "歡迎加入藏易閣，可免費排盤、查看完整八字命書或預約真人解盤。",
    template: {
      type: "buttons",
      title: "歡迎來到藏易閣",
      text: "先免費排盤驗證近年趨勢，再依需要查看完整命書或預約真人老師。",
      actions: [
        { type: "uri", label: "免費排盤", uri: siteUrl(request, env, "/#birth-form") },
        { type: "uri", label: "完整八字命書 NT$399", uri: siteUrl(request, env, PRODUCT_PATH) },
        { type: "uri", label: "真人解盤", uri: siteUrl(request, env, "/consultation") },
      ],
    },
  };
}

function textMessage(text) {
  return { type: "text", text };
}

function isBookPurchaseRequest(text) {
  return /我要購買[\s\S]*(?:NT\$?\s*399|399)[\s\S]*(?:匯款|付款)|(?:NT\$?\s*399|399)[\s\S]*人工匯款說明/i.test(text);
}

function isConsultationPurchaseRequest(text) {
  return /真人完整解盤|45\s*分鐘[\s\S]*(?:NT\$?\s*3[,]?600|3600)|(?:NT\$?\s*3[,]?600|3600)[\s\S]*(?:預約|真人|解盤)/i.test(text);
}

function bookPaymentMessage() {
  return textMessage([
    "《藏易閣 八字命書》NT$399 付款資訊",
    "",
    `銀行：${PAYMENT_BANK}`,
    `帳號：${PAYMENT_ACCOUNT}`,
    "金額：NT$399",
    "",
    "完成匯款後，請直接回傳：",
    "🔹 匯款帳號末五碼：",
    "🔹 匯款時間（例如 8/24 14:00）：",
    "🔹 匯款金額：399",
    "",
    "每日統一對帳與發送兌換碼的時間為中午 12:00 與晚上 20:00。非處理時段傳送資料也沒關係，我們會在下一個時段處理。",
    "",
    "提醒您：轉帳前請再次確認帳號與金額正確。",
  ].join("\n"));
}

function consultationPaymentMessage() {
  return textMessage([
    "《藏易閣 真人完整解盤》付款與預約資訊",
    "",
    "服務：45 分鐘真人解盤",
    "費用：NT$3,600",
    `銀行：${PAYMENT_BANK}`,
    `帳號：${PAYMENT_ACCOUNT}`,
    "",
    "完成匯款後，請直接回傳：",
    "🔹 匯款帳號末五碼：",
    "🔹 匯款時間（例如 8/24 14:00）：",
    "🔹 匯款金額：3600",
    "",
    "客服核對後會與您確認可預約時段。提醒您：轉帳前請再次確認帳號與金額正確。",
  ].join("\n"));
}

function keywordMessages(text, request, env) {
  const normalized = text.trim().toLowerCase();
  if (/399|命書|完整報告/.test(normalized)) {
    return [textMessage(`《藏易閣 八字命書》售價 NT$399。請先查看商品內容，再回到 LINE 取得人工匯款說明；付款確認後會收到一次性兌換碼。\n${siteUrl(request, env, PRODUCT_PATH)}`)];
  }
  if (/真人|解盤|預約|3600/.test(normalized)) {
    return [textMessage(`真人完整解盤為 45 分鐘，費用 NT$3,600。請先整理 1～3 個問題與希望時段，再由客服確認付款及預約。\n${siteUrl(request, env, "/consultation")}`)];
  }
  if (/影音|影片|youtube|頻道/.test(normalized)) {
    return [textMessage("藏易閣影音頻道入口已保留，正式網址尚未設定。設定完成後會在圖文選單直接開啟，不會自行連到不明網址。")];
  }
  if (/蝦皮|商城|賣場/.test(normalized)) {
    return [textMessage("藏易閣蝦皮商城：\nhttps://shopee.tw/shop/955564906")];
  }
  if (/免費|排盤|八字/.test(normalized)) {
    return [textMessage(`免費排盤會依出生地點、歷史時區與真太陽時計算，不會每次呼叫付費 AI。\n${siteUrl(request, env, "/#birth-form")}`)];
  }
  return [welcomeMessage(request, env)];
}

async function replyLine(env, replyToken, messages) {
  if (!replyToken || !messages.length) return;
  const response = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.LINE_CHANNEL_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ replyToken, messages: messages.slice(0, 5) }),
  });
  if (!response.ok) throw new Error(`LINE Reply API 回傳 ${response.status}`);
}

function sourceUserId(event) {
  return event?.source?.userId || event?.source?.groupId || event?.source?.roomId || "";
}

async function handleEvent(event, request, env) {
  const userId = sourceUserId(event);
  if (event.type === "follow") {
    if (userId) await setLineConversationMode(env, userId, "bot", "follow");
    return replyLine(env, event.replyToken, [welcomeMessage(request, env)]);
  }

  const postbackAction = event.type === "postback" ? new URLSearchParams(event.postback?.data || "").get("action") : "";
  const incomingText = event.type === "message" && event.message?.type === "text" ? event.message.text.trim() : "";
  const wantsHuman = ["human", "support"].includes(postbackAction) || HUMAN_KEYWORDS.some((keyword) => incomingText.includes(keyword));
  const wantsBot = postbackAction === "bot" || BOT_KEYWORDS.some((keyword) => incomingText.includes(keyword));

  // Website purchase handoffs must receive payment instructions immediately.
  // This runs before the persisted human-mode guard so returning customers are
  // not left without a reply after sending the pre-filled website message.
  if (event.type === "message" && event.message?.type === "text" && isBookPurchaseRequest(incomingText)) {
    if (userId) await setLineConversationMode(env, userId, "human", "book_payment_requested");
    return replyLine(env, event.replyToken, [bookPaymentMessage()]);
  }
  if (event.type === "message" && event.message?.type === "text" && isConsultationPurchaseRequest(incomingText)) {
    if (userId) await setLineConversationMode(env, userId, "human", "consultation_payment_requested");
    return replyLine(env, event.replyToken, [consultationPaymentMessage()]);
  }

  if (wantsHuman && userId) {
    await setLineConversationMode(env, userId, "human", "user_requested");
    return;
  }
  if (wantsBot && userId) {
    await setLineConversationMode(env, userId, "bot", "user_resumed_bot");
    return replyLine(env, event.replyToken, [textMessage("已恢復自動服務。你可以輸入「免費排盤」、「399 命書」、「真人解盤」或「兌換碼」。")]);
  }
  if (userId && await getLineConversationMode(env, userId) === "human") return;

  if (event.type === "message" && event.message?.type === "text") {
    return replyLine(env, event.replyToken, keywordMessages(incomingText, request, env));
  }
  if (event.type === "postback") {
    const pathByAction = { free: "/#birth-form", book399: PRODUCT_PATH, consultation: "/consultation", redeem: REDEEM_PATH };
    const path = pathByAction[postbackAction];
    if (path) return replyLine(env, event.replyToken, [textMessage(siteUrl(request, env, path))]);
  }
}

export async function handleLineWebhook(request, env) {
  if (request.method !== "POST") return json({ error: "只接受 POST 請求。" }, 405);
  if (!env?.LINE_CHANNEL_SECRET || !env?.LINE_CHANNEL_ACCESS_TOKEN) {
    return json({ error: "LINE 環境變數尚未完成設定。" }, 503);
  }
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) return json({ error: "請求資料過大。" }, 413);
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return json({ error: "請求資料過大。" }, 413);
  const valid = await verifyLineSignature(rawBody, request.headers.get("x-line-signature"), env.LINE_CHANNEL_SECRET);
  if (!valid) return json({ error: "Webhook signature 驗證失敗。" }, 401);

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ error: "Webhook 內容格式不正確。" }, 400);
  }
  if (!Array.isArray(payload.events)) return json({ error: "Webhook 缺少 events。" }, 400);
  for (const event of payload.events) await handleEvent(event, request, env);
  return json({ ok: true });
}
