const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BOOK_CHAPTERS = [
  "01 命盤總覽",
  "02 核心性格與命格特質",
  "03 事業與發展方向",
  "04 財運與財富模式",
  "05 感情、婚姻與伴侶",
  "06 大運人生走勢",
  "07 關鍵流年與近期機會",
  "08 人生重點總結",
];

const memoryCodes = new Map();
const memorySessions = new Map();
const memoryAppointments = new Map();

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function nowIso() {
  return new Date().toISOString();
}

function addDays(iso, days) {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
}

function randomString(length, alphabet = CODE_ALPHABET) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function issueRawCode() {
  const raw = randomString(16);
  return `ZY-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

function normalizeCode(value) {
  const compact = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return compact.startsWith("ZY") ? compact : `ZY${compact}`;
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function codeHash(env, rawCode) {
  return sha256(`code:${env.REDEMPTION_PEPPER}:${normalizeCode(rawCode)}`);
}

async function sessionHash(env, token) {
  return sha256(`session:${env.REDEMPTION_PEPPER}:${token}`);
}

function safeText(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

function adminAuthorized(request, env) {
  const expected = String(env.REDEMPTION_ADMIN_SECRET || "");
  const provided = String(request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!expected || !provided || expected.length !== provided.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) difference |= expected.charCodeAt(index) ^ provided.charCodeAt(index);
  return difference === 0;
}

async function readJson(request) {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > 64_000) throw new Error("提交資料過大。");
  return text ? JSON.parse(text) : {};
}

async function createRedemption(env, input = {}) {
  const rawCode = issueRawCode();
  const hash = await codeHash(env, rawCode);
  const id = crypto.randomUUID();
  const orderId = input.orderId || null;
  const createdAt = nowIso();
  const record = { id, orderId, hash, last4: normalizeCode(rawCode).slice(-4), product: "book399", status: "issued", createdAt };

  if (!env.DB) {
    memoryCodes.set(hash, record);
    return { rawCode, ...record };
  }
  await env.DB.prepare(
    "INSERT INTO redemption_codes (id, order_id, code_hash, code_last4, product, status, created_at) VALUES (?, ?, ?, ?, 'book399', 'issued', ?)",
  ).bind(id, orderId, hash, record.last4, createdAt).run();
  return { rawCode, ...record };
}

async function redeemCode(env, rawCode) {
  const normalized = normalizeCode(rawCode);
  if (normalized.length !== 18) return null;
  const hash = await codeHash(env, normalized);
  const redeemedAt = nowIso();
  const expiresAt = addDays(redeemedAt, 30);
  const token = randomToken();
  const tokenHash = await sessionHash(env, token);
  const sessionId = crypto.randomUUID();

  if (!env.DB) {
    const record = memoryCodes.get(hash);
    if (!record || record.status !== "issued") return null;
    record.status = "redeemed";
    record.redeemedAt = redeemedAt;
    memorySessions.set(tokenHash, { id: sessionId, redemptionId: record.id, product: record.product, createdAt: redeemedAt, expiresAt });
    return { token, expiresAt, product: record.product, chapters: BOOK_CHAPTERS };
  }

  const results = await env.DB.batch([
    env.DB.prepare("UPDATE redemption_codes SET status = 'redeemed', redeemed_at = ? WHERE code_hash = ? AND status = 'issued'").bind(redeemedAt, hash),
    env.DB.prepare(
      "INSERT INTO report_sessions (id, redemption_id, token_hash, created_at, expires_at) SELECT ?, id, ?, ?, ? FROM redemption_codes WHERE code_hash = ? AND status = 'redeemed' AND redeemed_at = ?",
    ).bind(sessionId, tokenHash, redeemedAt, expiresAt, hash, redeemedAt),
  ]);
  const changed = Number(results?.[0]?.meta?.changes || 0);
  const inserted = Number(results?.[1]?.meta?.changes || 0);
  if (changed !== 1 || inserted !== 1) return null;
  return { token, expiresAt, product: "book399", chapters: BOOK_CHAPTERS };
}

async function validateSession(env, token) {
  if (!token) return null;
  const hash = await sessionHash(env, token);
  const now = nowIso();
  if (!env.DB) {
    const session = memorySessions.get(hash);
    if (!session || session.expiresAt <= now) return null;
    session.lastUsedAt = now;
    return { product: session.product, expiresAt: session.expiresAt, chapters: BOOK_CHAPTERS };
  }
  const row = await env.DB.prepare(
    "SELECT rc.product, rs.expires_at AS expiresAt FROM report_sessions rs JOIN redemption_codes rc ON rc.id = rs.redemption_id WHERE rs.token_hash = ? AND rs.expires_at > ? AND rc.status = 'redeemed' LIMIT 1",
  ).bind(hash, now).first();
  if (!row) return null;
  await env.DB.prepare("UPDATE report_sessions SET last_used_at = ? WHERE token_hash = ?").bind(now, hash).run();
  return { product: row.product, expiresAt: row.expiresAt, chapters: BOOK_CHAPTERS };
}

async function saveAppointment(env, body) {
  const topic = safeText(body.topic, 80);
  const questions = safeText(body.questions, 1_200);
  const preferredSlots = safeText(body.preferredSlots, 500);
  if (!topic || !questions || !preferredSlots) throw new Error("請完整填寫諮詢主題、問題與希望時段。");
  const id = `ZY-A-${randomString(10)}`;
  const createdAt = nowIso();
  const record = { id, topic, questions, preferredSlots, status: "awaiting_line_contact", createdAt };
  if (!env.DB) memoryAppointments.set(id, record);
  else {
    await env.DB.prepare(
      "INSERT INTO appointment_requests (id, topic, preferred_slots, status, created_at, updated_at) VALUES (?, ?, ?, 'awaiting_line_contact', ?, ?)",
    ).bind(id, `${topic}\n${questions}`, preferredSlots, createdAt, createdAt).run();
  }
  return record;
}

async function listRedemptions(env) {
  if (!env.DB) return Array.from(memoryCodes.values()).map(({ id, orderId, last4, product, status, createdAt, redeemedAt, revokedAt }) => ({ id, orderId, last4, product, status, createdAt, redeemedAt, revokedAt }));
  const result = await env.DB.prepare(
    "SELECT id, order_id AS orderId, code_last4 AS last4, product, status, created_at AS createdAt, redeemed_at AS redeemedAt, revoked_at AS revokedAt FROM redemption_codes ORDER BY created_at DESC LIMIT 100",
  ).all();
  return result.results || [];
}

async function revokeRedemption(env, id) {
  const revokedAt = nowIso();
  if (!env.DB) {
    const record = Array.from(memoryCodes.values()).find((item) => item.id === id);
    if (!record || record.status !== "issued") return false;
    record.status = "revoked";
    record.revokedAt = revokedAt;
    return true;
  }
  const result = await env.DB.prepare("UPDATE redemption_codes SET status = 'revoked', revoked_at = ? WHERE id = ? AND status = 'issued'").bind(revokedAt, id).run();
  return Number(result.meta?.changes || 0) === 1;
}

async function reissueRedemption(env, id) {
  let orderId = null;
  if (!env.DB) {
    const record = Array.from(memoryCodes.values()).find((item) => item.id === id);
    if (!record || record.status !== "issued") return null;
    orderId = record.orderId;
  } else {
    const record = await env.DB.prepare("SELECT order_id AS orderId, status FROM redemption_codes WHERE id = ? LIMIT 1").bind(id).first();
    if (!record || record.status !== "issued") return null;
    orderId = record.orderId;
  }
  if (!await revokeRedemption(env, id)) return null;
  return createRedemption(env, { orderId });
}

export async function handleCommerceApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!env?.REDEMPTION_PEPPER && path !== "/api/appointments") return json({ error: "兌換服務尚未完成安全設定。" }, 503);

  try {
    if (path === "/api/redeem" && request.method === "POST") {
      const body = await readJson(request);
      const result = await redeemCode(env, body.code);
      return result ? json(result) : json({ error: "兌換碼無效、已使用或已作廢。" }, 400);
    }
    if (path === "/api/report-session" && request.method === "GET") {
      const result = await validateSession(env, url.searchParams.get("token"));
      return result ? json(result) : json({ error: "命書工作階段無效或已到期。" }, 401);
    }
    if (path === "/api/appointments" && request.method === "POST") {
      return json(await saveAppointment(env, await readJson(request)), 201);
    }
    if (path.startsWith("/api/admin/redemptions")) {
      if (!env?.REDEMPTION_ADMIN_SECRET) return json({ error: "管理員機密尚未設定。" }, 503);
      if (!adminAuthorized(request, env)) return json({ error: "未授權。" }, 401);
      if (path === "/api/admin/redemptions" && request.method === "GET") return json({ items: await listRedemptions(env) });
      if (path === "/api/admin/redemptions" && request.method === "POST") {
        const issued = await createRedemption(env, await readJson(request));
        return json({ id: issued.id, code: issued.rawCode, last4: issued.last4, status: issued.status, createdAt: issued.createdAt }, 201);
      }
      if (path === "/api/admin/redemptions/revoke" && request.method === "POST") {
        const body = await readJson(request);
        return await revokeRedemption(env, safeText(body.id, 80)) ? json({ ok: true }) : json({ error: "兌換碼不存在或無法作廢。" }, 400);
      }
      if (path === "/api/admin/redemptions/reissue" && request.method === "POST") {
        const body = await readJson(request);
        const issued = await reissueRedemption(env, safeText(body.id, 80));
        return issued ? json({ id: issued.id, code: issued.rawCode, last4: issued.last4, status: issued.status, createdAt: issued.createdAt }, 201) : json({ error: "兌換碼不存在或無法補發。" }, 400);
      }
    }
    return json({ error: "Not found" }, 404);
  } catch (cause) {
    return json({ error: cause instanceof Error ? cause.message : "服務處理失敗。" }, 400);
  }
}

export const __commerceMemoryForTests = {
  clear() {
    memoryCodes.clear();
    memorySessions.clear();
    memoryAppointments.clear();
  },
};

