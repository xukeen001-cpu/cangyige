import { PAID_REPORT_FORMAT_VERSION, analyzePaidChart, validatePrivateChart } from "./private-analysis.mjs";
import { allowRequest } from "./request-limits.mjs";
import { generateReportV2 } from "./report-v2.mjs";
import { generateReleasedReport, generateFusionReleasedReport, RELEASE_FORMAT } from './paid-report-release.mjs';
import {enabled as fusionEnabled,cleanChart,getMasterJudgment,getCompatibleMaster,renderFree} from './rule-fusion/core.mjs';

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BOOK_CHAPTERS = [
  "卷首語",
  "01 核心命盤密碼解析",
  "02 人生關鍵領域深度剖析",
  "03 歲運引動與流年導航",
  "04 專屬開運定製方案",
];

const memoryCodes = new Map();
const memorySessions = new Map();
const memoryAppointments = new Map();
const memoryAdmins = new Map();
const memoryCharts = new Map();
const memoryReports = new Map();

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

function currentPaidReport(chart, storedReport) {
  if ([PAID_REPORT_FORMAT_VERSION,RELEASE_FORMAT].includes(storedReport?.formatVersion)) return { report: storedReport, refreshed: false };
  return { report: analyzePaidChart(chart), refreshed: true };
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

async function chartTokenHash(env, token) {
  return sha256(`chart:${env.REDEMPTION_PEPPER}:${token}`);
}

function safeText(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

function secretMatches(providedValue, expectedValue) {
  const provided = String(providedValue || "");
  const expected = String(expectedValue || "");
  if (!expected || !provided || expected.length !== provided.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) difference |= expected.charCodeAt(index) ^ provided.charCodeAt(index);
  return difference === 0;
}

function platformUserId(request) {
  return safeText(request.headers.get("oai-authenticated-user-id"), 200);
}

export function sameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const requestUrl = new URL(request.url);
  if (origin === requestUrl.origin) return true;
  try {
    const originUrl = new URL(origin);
    const loopback = new Set(["localhost", "127.0.0.1", "::1"]);
    return loopback.has(requestUrl.hostname) && loopback.has(originUrl.hostname);
  } catch {
    return false;
  }
}

async function adminIdentityHash(env, userId) {
  return sha256(`admin:${env.REDEMPTION_ADMIN_SECRET}:${userId}`);
}

export async function adminAuthorized(request, env) {
  const expected = String(env.REDEMPTION_ADMIN_SECRET || "");
  const provided = String(request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (secretMatches(provided, expected)) return true;
  const userId = platformUserId(request);
  if (!expected || !userId) return false;
  const userHash = await adminIdentityHash(env, userId);
  const seenAt = nowIso();
  if (!env.DB) {
    const admin = memoryAdmins.get(userHash);
    if (!admin) return false;
    admin.lastSeenAt = seenAt;
    return true;
  }
  const admin = await env.DB.prepare("SELECT user_id_hash FROM redemption_admins WHERE user_id_hash = ? LIMIT 1").bind(userHash).first();
  if (!admin) return false;
  await env.DB.prepare("UPDATE redemption_admins SET last_seen_at = ? WHERE user_id_hash = ?").bind(seenAt, userHash).run();
  return true;
}

async function adminSession(request, env) {
  const configured = Boolean(env?.REDEMPTION_ADMIN_SECRET);
  const signedIn = Boolean(platformUserId(request));
  return { configured, signedIn, authorized: configured && signedIn ? await adminAuthorized(request, env) : false };
}

async function bindAdmin(request, env, providedSecret) {
  const userId = platformUserId(request);
  if (!userId) return { error: "請先使用 ChatGPT 帳號安全登入。", status: 401 };
  if (!secretMatches(providedSecret, env.REDEMPTION_ADMIN_SECRET)) return { error: "管理密碼不正確。", status: 401 };
  const userHash = await adminIdentityHash(env, userId);
  const timestamp = nowIso();
  if (!env.DB) memoryAdmins.set(userHash, { createdAt: timestamp, lastSeenAt: timestamp });
  else {
    await env.DB.prepare(
      "INSERT INTO redemption_admins (user_id_hash, created_at, last_seen_at) VALUES (?, ?, ?) ON CONFLICT(user_id_hash) DO UPDATE SET last_seen_at = excluded.last_seen_at",
    ).bind(userHash, timestamp, timestamp).run();
  }
  return { authorized: true };
}

async function readJson(request) {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > 64_000) throw new Error("提交資料過大。");
  return text ? JSON.parse(text) : {};
}

async function purgeExpiredCommerceData(env) {
  const now = nowIso();
  if (!env.DB) {
    for (const [hash, session] of memorySessions) {
      if (session.expiresAt <= now) memorySessions.delete(hash);
    }
    const expiredChartIds = new Set();
    for (const [hash, record] of memoryCharts) {
      if (record.expiresAt <= now) {
        expiredChartIds.add(record.id);
        memoryCharts.delete(hash);
      }
    }
    for (const [redemptionId, report] of memoryReports) {
      if (expiredChartIds.has(report.chartId)) memoryReports.delete(redemptionId);
    }
    for (const code of memoryCodes.values()) {
      if (expiredChartIds.has(code.chartId)) delete code.chartId;
    }
    return;
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM report_sessions WHERE expires_at <= ?").bind(now),
    env.DB.prepare("DELETE FROM book_reports WHERE chart_id IN (SELECT id FROM chart_records WHERE expires_at <= ?)").bind(now),
    env.DB.prepare("UPDATE redemption_codes SET chart_id = NULL WHERE chart_id IN (SELECT id FROM chart_records WHERE expires_at <= ?)").bind(now),
    env.DB.prepare("DELETE FROM chart_records WHERE expires_at <= ?").bind(now),
  ]);
}

function summarizeChart(id, chart, expiresAt) {
  return {
    id,
    reference: id,
    birthDate: chart.input.birthDate,
    birthTime: chart.input.birthTime,
    birthLocation: chart.input.birthLocation,
    gender: chart.input.gender,
    timezone: chart.input.timezone,
    useTrueSolarTime: chart.input.useTrueSolarTime,
    trueSolarTime: chart.trueSolarTime,
    yearPillar: chart.yearPillar,
    monthPillar: chart.monthPillar,
    dayPillar: chart.dayPillar,
    hourPillar: chart.hourPillar,
    dayMaster: chart.dayMaster,
    currentMajorLuck: chart.currentMajorLuck?.pillar || null,
    currentAnnualCycle: chart.currentAnnualCycle?.pillar || "",
    expiresAt,
  };
}

async function chartFingerprint(chart) {
  return sha256(JSON.stringify({
    input: chart.input,
    standardTime: chart.standardTime,
    trueSolarTime: chart.trueSolarTime,
    pillars: [chart.yearPillar, chart.monthPillar, chart.dayPillar, chart.hourPillar],
    luckStartDate: chart.luckStartDate,
    majorLuckCycles: chart.majorLuckCycles,
  }));
}

async function saveChart(env, chart) {
  await purgeExpiredCommerceData(env);
  chart=cleanChart(chart);
  validatePrivateChart(chart);
  if(fusionEnabled(env))chart._ruleFusionMaster=await getMasterJudgment(chart,{secret:env.REDEMPTION_PEPPER});
  const token = randomToken();
  const tokenHash = await chartTokenHash(env, token);
  const id = `ZY-C-${randomString(12)}`;
  const createdAt = nowIso();
  const expiresAt = addDays(createdAt, 30);
  const fingerprint = await chartFingerprint(chart);
  const record = { id, tokenHash, fingerprint, chart, createdAt, expiresAt };
  if (!env.DB) {
    memoryCharts.set(tokenHash, record);
  } else {
    await env.DB.prepare(
      "INSERT INTO chart_records (id, access_token_hash, chart_fingerprint, birth_date, birth_time, birth_location, timezone, gender, use_true_solar_time, chart_json, created_at, updated_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      id,
      tokenHash,
      fingerprint,
      chart.input.birthDate,
      chart.input.birthTime,
      chart.input.birthLocation,
      chart.input.timezone,
      chart.input.gender,
      chart.input.useTrueSolarTime ? 1 : 0,
      JSON.stringify(chart),
      createdAt,
      createdAt,
      expiresAt,
    ).run();
  }
  return { token, chart: summarizeChart(id, chart, expiresAt) };
}

async function findChart(env, token, includeExpired = false) {
  if (!token) return null;
  const tokenHash = await chartTokenHash(env, token);
  const now = nowIso();
  if (!env.DB) {
    const record = memoryCharts.get(tokenHash);
    if (!record || (!includeExpired && record.expiresAt <= now)) return null;
    return record;
  }
  const row = await env.DB.prepare(
    `SELECT id, chart_fingerprint AS fingerprint, chart_json AS chartJson, created_at AS createdAt, expires_at AS expiresAt
     FROM chart_records
     WHERE access_token_hash = ? ${includeExpired ? "" : "AND expires_at > ?"}
     LIMIT 1`,
  ).bind(...(includeExpired ? [tokenHash] : [tokenHash, now])).first();
  if (!row) return null;
  return { id: row.id, fingerprint: row.fingerprint, chart: JSON.parse(row.chartJson), createdAt: row.createdAt, expiresAt: row.expiresAt };
}

async function findChartEntitlement(env, chartId, chartExpiresAt) {
  const now = nowIso();
  if (!env.DB) {
    const redemption = Array.from(memoryCodes.values())
      .filter((record) => record.status === "redeemed" && record.chartId === chartId && memoryReports.has(record.id))
      .sort((left, right) => String(right.redeemedAt || "").localeCompare(String(left.redeemedAt || "")))[0];
    if (!redemption) return { status: "locked", redeemedAt: null, reportExpiresAt: null };
    const activeSession = Array.from(memorySessions.values())
      .filter((session) => session.redemptionId === redemption.id && session.chartId === chartId && session.expiresAt > now)
      .sort((left, right) => right.expiresAt.localeCompare(left.expiresAt))[0];
    return {
      status: "unlocked",
      redeemedAt: redemption.redeemedAt || null,
      reportExpiresAt: activeSession?.expiresAt || chartExpiresAt,
    };
  }
  const row = await env.DB.prepare(
    `SELECT rc.redeemed_at AS redeemedAt,
            (SELECT MAX(rs.expires_at) FROM report_sessions rs
             WHERE rs.redemption_id = rc.id AND rs.chart_id = rc.chart_id AND rs.expires_at > ?) AS reportExpiresAt
     FROM redemption_codes rc
     JOIN book_reports br ON br.redemption_id = rc.id AND br.chart_id = rc.chart_id
     WHERE rc.chart_id = ? AND rc.status = 'redeemed'
     ORDER BY rc.redeemed_at DESC
     LIMIT 1`,
  ).bind(now, chartId).first();
  return row
    ? { status: "unlocked", redeemedAt: row.redeemedAt || null, reportExpiresAt: row.reportExpiresAt || chartExpiresAt }
    : { status: "locked", redeemedAt: null, reportExpiresAt: null };
}

async function deleteChart(env, token) {
  await purgeExpiredCommerceData(env);
  const chartRecord = await findChart(env, token);
  if (!chartRecord) return null;
  const entitlement = await findChartEntitlement(env, chartRecord.id, chartRecord.expiresAt);
  if (entitlement.status === "unlocked") {
    return { removed: true, retainedPurchase: true, chartId: chartRecord.id };
  }

  const tokenHash = await chartTokenHash(env, token);
  if (!env.DB) {
    memoryCharts.delete(tokenHash);
    return { removed: true, retainedPurchase: false, chartId: chartRecord.id };
  }

  const result = await env.DB.prepare(
    `DELETE FROM chart_records
     WHERE access_token_hash = ?
       AND NOT EXISTS (
         SELECT 1 FROM redemption_codes rc
         JOIN book_reports br ON br.redemption_id = rc.id AND br.chart_id = rc.chart_id
         WHERE rc.chart_id = chart_records.id AND rc.status = 'redeemed'
       )`,
  ).bind(tokenHash).run();
  if (Number(result.meta?.changes || 0) === 1) {
    return { removed: true, retainedPurchase: false, chartId: chartRecord.id };
  }
  const latestEntitlement = await findChartEntitlement(env, chartRecord.id, chartRecord.expiresAt);
  if (latestEntitlement.status === "unlocked") {
    return { removed: true, retainedPurchase: true, chartId: chartRecord.id };
  }
  throw new Error("這份命盤目前無法刪除，請重新整理後再試。");
}

function chartTokenFromRequest(request, body = null) {
  return safeText(body?.chartToken || request.headers.get("x-chart-token"), 200);
}

async function createRedemption(env, input = {}) {
  const rawCode = issueRawCode();
  const hash = await codeHash(env, rawCode);
  const id = crypto.randomUUID();
  const orderId = safeText(input.orderId, 80) || null;
  const note = safeText(input.note, 120) || null;
  const createdAt = nowIso();
  const record = { id, orderId, note, hash, last4: normalizeCode(rawCode).slice(-4), product: "book399", status: "issued", createdAt };

  if (!env.DB) {
    memoryCodes.set(hash, record);
    return { rawCode, ...record };
  }
  await env.DB.prepare(
    "INSERT INTO redemption_codes (id, order_id, note, code_hash, code_last4, product, status, created_at) VALUES (?, ?, ?, ?, ?, 'book399', 'issued', ?)",
  ).bind(id, orderId, note, hash, record.last4, createdAt).run();
  return { rawCode, ...record };
}

// Persist a version-upgraded Master, not just a transient renderer result.
// Existing redeemed reports remain untouched in their historical snapshots.
async function ensureChartMaster(env,record) {
  const saved=record.chart._ruleFusionMaster;
  const master=await getCompatibleMaster(cleanChart(record.chart),saved,{secret:env.REDEMPTION_PEPPER});
  if(saved?.id!==master.id){
    record.chart._ruleFusionMaster=master;
    if(env.DB)await env.DB.prepare("UPDATE chart_records SET chart_json=?, updated_at=? WHERE id=?")
      .bind(JSON.stringify(record.chart),nowIso(),record.id).run();
  }
  return master;
}

async function redeemCode(env, rawCode, chartToken) {
  const normalized = normalizeCode(rawCode);
  if (normalized.length !== 18) return null;
  await purgeExpiredCommerceData(env);
  const chartRecord = await findChart(env, chartToken);
  if (!chartRecord) throw new Error("找不到可使用的命盤資料，請先完成排盤或重新選擇命盤。");
  const report = fusionEnabled(env)&&env.PAID_REPORT_EDITION!=='V1'
    ? await generateFusionReleasedReport(cleanChart(chartRecord.chart),env,await ensureChartMaster(env,chartRecord))
    : await generateReleasedReport(cleanChart(chartRecord.chart),env);
  const hash = await codeHash(env, normalized);
  const redeemedAt = nowIso();
  const expiresAt = addDays(redeemedAt, 30);
  const token = randomToken();
  const tokenHash = await sessionHash(env, token);
  const sessionId = crypto.randomUUID();
  const reportId = crypto.randomUUID();

  if (!env.DB) {
    const record = memoryCodes.get(hash);
    if (!record || record.status !== "issued") return null;
    record.status = "redeemed";
    record.redeemedAt = redeemedAt;
    record.chartId = chartRecord.id;
    chartRecord.expiresAt = expiresAt;
    memorySessions.set(tokenHash, { id: sessionId, redemptionId: record.id, chartId: chartRecord.id, product: record.product, createdAt: redeemedAt, expiresAt });
    memoryReports.set(record.id, { id: reportId, redemptionId: record.id, chartId: chartRecord.id, report, createdAt: redeemedAt });
    return { token, expiresAt, product: record.product, chapters: BOOK_CHAPTERS, chart: summarizeChart(chartRecord.id, chartRecord.chart, chartRecord.expiresAt), report };
  }

  const results = await env.DB.batch([
    env.DB.prepare("UPDATE redemption_codes SET status = 'redeemed', redeemed_at = ?, chart_id = ?, claim_id = ? WHERE code_hash = ? AND status = 'issued'").bind(redeemedAt, chartRecord.id, sessionId, hash),
    env.DB.prepare(
      "UPDATE chart_records SET expires_at = ?, updated_at = ? WHERE id = ? AND EXISTS (SELECT 1 FROM redemption_codes WHERE code_hash = ? AND status = 'redeemed' AND claim_id = ? AND chart_id = ?)",
    ).bind(expiresAt, redeemedAt, chartRecord.id, hash, sessionId, chartRecord.id),
    env.DB.prepare(
      "INSERT INTO report_sessions (id, redemption_id, chart_id, token_hash, created_at, expires_at) SELECT ?, id, ?, ?, ?, ? FROM redemption_codes WHERE code_hash = ? AND status = 'redeemed' AND claim_id = ? AND chart_id = ?",
    ).bind(sessionId, chartRecord.id, tokenHash, redeemedAt, expiresAt, hash, sessionId, chartRecord.id),
    env.DB.prepare(
      "INSERT INTO book_reports (id, redemption_id, chart_id, chart_fingerprint, rule_version, report_json, created_at) SELECT ?, id, ?, ?, ?, ?, ? FROM redemption_codes WHERE code_hash = ? AND status = 'redeemed' AND claim_id = ? AND chart_id = ?",
    ).bind(reportId, chartRecord.id, chartRecord.fingerprint, report.ruleVersion, JSON.stringify(report), redeemedAt, hash, sessionId, chartRecord.id),
  ]);
  const changed = Number(results?.[0]?.meta?.changes || 0);
  const chartExtended = Number(results?.[1]?.meta?.changes || 0);
  const inserted = Number(results?.[2]?.meta?.changes || 0);
  const reportInserted = Number(results?.[3]?.meta?.changes || 0);
  if (changed !== 1 || chartExtended !== 1 || inserted !== 1 || reportInserted !== 1) return null;
  return { token, expiresAt, product: "book399", chapters: BOOK_CHAPTERS, chart: summarizeChart(chartRecord.id, chartRecord.chart, expiresAt), report };
}

async function validateSession(env, token) {
  if (!token) return null;
  const hash = await sessionHash(env, token);
  const now = nowIso();
  if (!env.DB) {
    const session = memorySessions.get(hash);
    if (!session || session.expiresAt <= now) return null;
    const chartRecord = Array.from(memoryCharts.values()).find((record) => record.id === session.chartId);
    const storedReport = memoryReports.get(session.redemptionId);
    if (!chartRecord || !storedReport) return null;
    session.lastUsedAt = now;
    const resolved = currentPaidReport(chartRecord.chart, storedReport.report);
    if (resolved.refreshed) storedReport.report = resolved.report;
    return { product: session.product, expiresAt: session.expiresAt, chapters: BOOK_CHAPTERS, chart: summarizeChart(chartRecord.id, chartRecord.chart, chartRecord.expiresAt), report: resolved.report };
  }
  const row = await env.DB.prepare(
    `SELECT rc.product, rs.expires_at AS expiresAt, cr.id AS chartId, cr.expires_at AS chartExpiresAt, br.id AS reportId,
            cr.chart_json AS chartJson, br.report_json AS reportJson
     FROM report_sessions rs
     JOIN redemption_codes rc ON rc.id = rs.redemption_id
     JOIN chart_records cr ON cr.id = rs.chart_id
     JOIN book_reports br ON br.redemption_id = rs.redemption_id AND br.chart_id = rs.chart_id
     WHERE rs.token_hash = ? AND rs.expires_at > ? AND rc.status = 'redeemed'
     LIMIT 1`,
  ).bind(hash, now).first();
  if (!row) return null;
  await env.DB.prepare("UPDATE report_sessions SET last_used_at = ? WHERE token_hash = ?").bind(now, hash).run();
  const chart = JSON.parse(row.chartJson);
  const resolved = currentPaidReport(chart, JSON.parse(row.reportJson));
  if (resolved.refreshed) {
    await env.DB.prepare("UPDATE book_reports SET rule_version = ?, report_json = ? WHERE id = ?").bind(resolved.report.ruleVersion, JSON.stringify(resolved.report), row.reportId).run();
  }
  return { product: row.product, expiresAt: row.expiresAt, chapters: BOOK_CHAPTERS, chart: summarizeChart(row.chartId, chart, row.chartExpiresAt), report: resolved.report };
}

async function restoreReportSession(env, chartToken) {
  await purgeExpiredCommerceData(env);
  const chartRecord = await findChart(env, chartToken);
  if (!chartRecord) throw new Error("找不到可使用的命盤資料，請重新選擇命盤。");
  const now = nowIso();
  const token = randomToken();
  const tokenHash = await sessionHash(env, token);
  const sessionId = crypto.randomUUID();

  if (!env.DB) {
    const redemption = Array.from(memoryCodes.values())
      .filter((record) => record.status === "redeemed" && record.chartId === chartRecord.id && memoryReports.has(record.id))
      .sort((left, right) => String(right.redeemedAt || "").localeCompare(String(left.redeemedAt || "")))[0];
    if (!redemption) return null;
    const storedReport = memoryReports.get(redemption.id);
    const resolved = currentPaidReport(chartRecord.chart, storedReport.report);
    if (resolved.refreshed) storedReport.report = resolved.report;
    memorySessions.set(tokenHash, {
      id: sessionId,
      redemptionId: redemption.id,
      chartId: chartRecord.id,
      product: redemption.product,
      createdAt: now,
      expiresAt: chartRecord.expiresAt,
    });
    return {
      token,
      product: redemption.product,
      expiresAt: chartRecord.expiresAt,
      chapters: BOOK_CHAPTERS,
      chart: summarizeChart(chartRecord.id, chartRecord.chart, chartRecord.expiresAt),
      report: resolved.report,
    };
  }

  const row = await env.DB.prepare(
    `SELECT rc.id AS redemptionId, rc.product, br.id AS reportId, br.report_json AS reportJson
     FROM redemption_codes rc
     JOIN book_reports br ON br.redemption_id = rc.id AND br.chart_id = rc.chart_id
     WHERE rc.chart_id = ? AND rc.status = 'redeemed'
     ORDER BY rc.redeemed_at DESC
     LIMIT 1`,
  ).bind(chartRecord.id).first();
  if (!row) return null;
  await env.DB.prepare(
    "INSERT INTO report_sessions (id, redemption_id, chart_id, token_hash, created_at, expires_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).bind(sessionId, row.redemptionId, chartRecord.id, tokenHash, now, chartRecord.expiresAt, now).run();
  const resolved = currentPaidReport(chartRecord.chart, JSON.parse(row.reportJson));
  if (resolved.refreshed) {
    await env.DB.prepare("UPDATE book_reports SET rule_version = ?, report_json = ? WHERE id = ?").bind(resolved.report.ruleVersion, JSON.stringify(resolved.report), row.reportId).run();
  }
  return {
    token,
    product: row.product,
    expiresAt: chartRecord.expiresAt,
    chapters: BOOK_CHAPTERS,
    chart: summarizeChart(chartRecord.id, chartRecord.chart, chartRecord.expiresAt),
    report: resolved.report,
  };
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
  if (!env.DB) return Array.from(memoryCodes.values()).map(({ id, orderId, note, last4, product, status, createdAt, redeemedAt, revokedAt }) => ({ id, orderId, note, last4, product, status, createdAt, redeemedAt, revokedAt }));
  const result = await env.DB.prepare(
    "SELECT id, order_id AS orderId, note, code_last4 AS last4, product, status, created_at AS createdAt, redeemed_at AS redeemedAt, revoked_at AS revokedAt FROM redemption_codes ORDER BY created_at DESC LIMIT 100",
  ).all();
  return result.results || [];
}

async function redemptionPage(env, url) {
  const page = Math.max(1, Math.min(100000, Number(url.searchParams.get("page")) || 1));
  const status = ["issued","redeemed","revoked"].includes(url.searchParams.get("status")) ? url.searchParams.get("status") : "";
  const query = safeText(url.searchParams.get("q"),120).toLowerCase();
  const size = 25;
  if (!env.DB) {
    const all=await listRedemptions(env);
    const filtered=all.filter(x=>(!status||x.status===status)&&(!query||[x.note,x.last4,x.id].join(" ").toLowerCase().includes(query)));
    return {items:filtered.slice((page-1)*size,page*size),page,total:filtered.length,pages:Math.max(1,Math.ceil(filtered.length/size)),counts:Object.fromEntries(["issued","redeemed","revoked"].map(s=>[s,all.filter(x=>x.status===s).length]))};
  }
  const where="WHERE (? = '' OR status = ?) AND (? = '' OR instr(lower(COALESCE(note,'') || ' ' || code_last4 || ' ' || id), ?) > 0)";
  const args=[status,status,query,query];
  const result=await env.DB.batch([
    env.DB.prepare("SELECT id, order_id AS orderId, note, code_last4 AS last4, product, status, created_at AS createdAt, redeemed_at AS redeemedAt, revoked_at AS revokedAt FROM redemption_codes "+where+" ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?").bind(...args,size,(page-1)*size),
    env.DB.prepare("SELECT COUNT(*) total FROM redemption_codes "+where).bind(...args),
    env.DB.prepare("SELECT status,COUNT(*) count FROM redemption_codes GROUP BY status"),
  ]);
  const total=result[1].results[0].total;
  return {items:result[0].results,page,total,pages:Math.max(1,Math.ceil(total/size)),counts:Object.fromEntries(result[2].results.map(x=>[x.status,x.count]))};
}

async function createBatch(env, input) {
  const count=Number(input.count);
  if(!Number.isInteger(count)||count<1||count>20)throw new Error("一次可產生 1 至 20 組兌換碼。");
  const records=await Promise.all(Array.from({length:count},async()=>{
    const code=issueRawCode();
    return {id:crypto.randomUUID(),code,hash:await codeHash(env,code),last4:code.slice(-4),note:safeText(input.note,120)||null,status:"issued",createdAt:nowIso()};
  }));
  if(env.DB)await env.DB.batch(records.map(r=>env.DB.prepare("INSERT INTO redemption_codes(id,code_hash,code_last4,product,status,created_at,note) VALUES (?,?,?,'book399','issued',?,?)").bind(r.id,r.hash,r.last4,r.createdAt,r.note)));
  else for(const r of records)memoryCodes.set(r.hash,{...r,product:"book399"});
  return {items:records.map(({hash,...r})=>r)};
}

async function updateRedemptionNote(env, id, note) {
  const cleanNote = safeText(note, 120) || null;
  if (!env.DB) {
    const record = Array.from(memoryCodes.values()).find((item) => item.id === id);
    if (!record) return false;
    record.note = cleanNote;
    return true;
  }
  const result = await env.DB.prepare("UPDATE redemption_codes SET note = ? WHERE id = ?").bind(cleanNote, id).run();
  return Number(result.meta?.changes || 0) === 1;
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
  if(env.DB) {
    const rawCode=issueRawCode(), hash=await codeHash(env,rawCode), newId=crypto.randomUUID(), claim=crypto.randomUUID(), timestamp=nowIso();
    const results=await env.DB.batch([
      env.DB.prepare("UPDATE redemption_codes SET status='revoked',revoked_at=?,claim_id=? WHERE id=? AND status='issued'").bind(timestamp,claim,id),
      env.DB.prepare("INSERT INTO redemption_codes(id,order_id,note,code_hash,code_last4,product,status,created_at) SELECT ?,order_id,note,?,?,'book399','issued',? FROM redemption_codes WHERE id=? AND claim_id=? AND status='revoked'").bind(newId,hash,rawCode.slice(-4),timestamp,id,claim),
    ]);
    if(Number(results[0].meta?.changes)!==1||Number(results[1].meta?.changes)!==1)return null;
    return {id:newId,rawCode,last4:rawCode.slice(-4),status:"issued",createdAt:timestamp};
  }
  let orderId = null;
  let note = null;
  if (!env.DB) {
    const record = Array.from(memoryCodes.values()).find((item) => item.id === id);
    if (!record || record.status !== "issued") return null;
    orderId = record.orderId;
    note = record.note;
  } else {
    const record = await env.DB.prepare("SELECT order_id AS orderId, note, status FROM redemption_codes WHERE id = ? LIMIT 1").bind(id).first();
    if (!record || record.status !== "issued") return null;
    orderId = record.orderId;
    note = record.note;
  }
  if (!await revokeRedemption(env, id)) return null;
  return createRedemption(env, { orderId, note });
}

export async function handleCommerceApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const adminIdentityPath = path === "/api/admin/session" || path === "/api/admin/bootstrap" || path === "/api/admin/report-v2";
  if (!env?.REDEMPTION_PEPPER && path !== "/api/appointments" && !adminIdentityPath) return json({ error: "兌換服務尚未完成安全設定。" }, 503);

  try {
    if(path==='/api/chart-analysis'&&request.method==='POST'){
      if(!sameOrigin(request))return json({error:'請求來源不符。'},403);
      const record=await findChart(env,chartTokenFromRequest(request));
      if(!record)return json({error:'命盤已到期或無權讀取。'},401);
      if(!fusionEnabled(env))return json((await import('./private-analysis.mjs')).analyzePrivateChart(cleanChart(record.chart)));
      const master=await ensureChartMaster(env,record);
      return json(renderFree(master));
    }
    if (path === "/api/admin/report-v2") {
      if (!sameOrigin(request)) return json({error:"請求來源不符。"},403);
      if (!await adminAuthorized(request,env)) return json({error:"請先使用已綁定的管理員帳號登入。"},401);
      if (request.method !== "POST") return json({error:"只接受 POST 請求。"},405);
      const body=await readJson(request);
      validatePrivateChart(body.chart);
      const v2=generateReportV2(body.chart,body.chart.input.targetYear);
      return json({v1:analyzePaidChart(body.chart,body.chart.input.targetYear),v2});
    }
    if (path === "/api/charts" && request.method === "POST") {
      if (!sameOrigin(request)) return json({ error: "請求來源不符。" }, 403);
      const body = await readJson(request);
      return json(await saveChart(env, body.chart), 201);
    }
    if (path === "/api/charts" && request.method === "DELETE") {
      if (!sameOrigin(request)) return json({ error: "請求來源不符。" }, 403);
      const result = await deleteChart(env, chartTokenFromRequest(request));
      return result ? json(result) : json({ error: "找不到這份命盤，可能已經刪除或到期。" }, 404);
    }
    if (path === "/api/chart-session" && request.method === "GET") {
      const result = await findChart(env, chartTokenFromRequest(request));
      return result
        ? json({ chart: summarizeChart(result.id, result.chart, result.expiresAt), entitlement: await findChartEntitlement(env, result.id, result.expiresAt) })
        : json({ error: "目前沒有可使用的命盤，請重新排盤。" }, 401);
    }
    if (path === "/api/redeem" && request.method === "POST") {
      if (!sameOrigin(request)) return json({ error: "請求來源不符。" }, 403);
      const body = await readJson(request);
      const result = await redeemCode(env, body.code, chartTokenFromRequest(request, body));
      return result ? json(result) : json({ error: "兌換碼無效、已使用或已作廢。" }, 400);
    }
    if (path === "/api/report-session" && request.method === "GET") {
      const result = await validateSession(env, safeText(request.headers.get("x-report-token") || url.searchParams.get("token"), 200));
      return result ? json(result) : json({ error: "命書工作階段無效或已到期。" }, 401);
    }
    if (path === "/api/report-session/restore" && request.method === "POST") {
      if (!sameOrigin(request)) return json({ error: "請求來源不符。" }, 403);
      const body = await readJson(request);
      const result = await restoreReportSession(env, chartTokenFromRequest(request, body));
      return result ? json(result) : json({ error: "這份命盤尚未解鎖完整命書。" }, 404);
    }
    if (path === "/api/appointments" && request.method === "POST") {
      return json(await saveAppointment(env, await readJson(request)), 201);
    }
    if (path === "/api/admin/session" && request.method === "GET") return json(await adminSession(request, env));
    if (path === "/api/admin/bootstrap" && request.method === "POST") {
      if (!sameOrigin(request)) return json({ error: "請求來源不符。" }, 403);
      if (!env?.REDEMPTION_ADMIN_SECRET) return json({ error: "管理員機密尚未設定。" }, 503);
      if (!platformUserId(request)) return json({error:"請先使用 ChatGPT 帳號安全登入。"},401);
      if (!await allowRequest(env,"admin-bind",platformUserId(request),10,900)) return json({error:"嘗試次數過多，請 15 分鐘後重試。"},429);
      const result = await bindAdmin(request, env, (await readJson(request)).secret);
      return result.error ? json({ error: result.error }, result.status) : json(result, 201);
    }
    if (path.startsWith("/api/admin/redemptions")) {
      if (!env?.REDEMPTION_ADMIN_SECRET) return json({ error: "管理員機密尚未設定。" }, 503);
      if (!sameOrigin(request)) return json({ error: "請求來源不符。" }, 403);
      if (!await adminAuthorized(request, env)) return json({ error: "請先使用已綁定的 ChatGPT 帳號登入。" }, 401);
      if (path === "/api/admin/redemptions" && request.method === "GET") return json(await redemptionPage(env,url));
      if (path === "/api/admin/redemptions/batch" && request.method === "POST") return json(await createBatch(env,await readJson(request)),201);
      if (path === "/api/admin/redemptions" && request.method === "POST") {
        const issued = await createRedemption(env, await readJson(request));
        return json({ id: issued.id, code: issued.rawCode, note: issued.note, last4: issued.last4, status: issued.status, createdAt: issued.createdAt }, 201);
      }
      if (path === "/api/admin/redemptions/note" && request.method === "POST") {
        const body = await readJson(request);
        return await updateRedemptionNote(env, safeText(body.id, 80), body.note) ? json({ ok: true }) : json({ error: "找不到這筆兌換碼。" }, 404);
      }
      if (path === "/api/admin/redemptions/revoke" && request.method === "POST") {
        const body = await readJson(request);
        return await revokeRedemption(env, safeText(body.id, 80)) ? json({ ok: true }) : json({ error: "兌換碼不存在或無法作廢。" }, 400);
      }
      if (path === "/api/admin/redemptions/reissue" && request.method === "POST") {
        const body = await readJson(request);
        const issued = await reissueRedemption(env, safeText(body.id, 80));
        return issued ? json({ id: issued.id, code: issued.rawCode, note: issued.note, last4: issued.last4, status: issued.status, createdAt: issued.createdAt }, 201) : json({ error: "兌換碼不存在或無法補發。" }, 400);
      }
    }
    return json({ error: "Not found" }, 404);
  } catch (cause) {
    return json({ error: cause instanceof Error ? cause.message : "服務處理失敗。" }, 400);
  }
}

export const __commerceMemoryForTests = {
  downgradeReports() {
    for (const stored of memoryReports.values()) {
      stored.report = { formatVersion: "舊版測試", ruleVersion: "舊版", chapters: [{ number: "03", title: "舊版回溯", lead: "舊版內容", sections: [] }] };
    }
  },
  clear() {
    memoryCodes.clear();
    memorySessions.clear();
    memoryAppointments.clear();
    memoryAdmins.clear();
    memoryCharts.clear();
    memoryReports.clear();
  },
};
