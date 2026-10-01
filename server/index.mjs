import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzePrivateChart } from "./private-analysis.mjs";
import {enabled as fusionEnabled,getMasterJudgment,renderFree} from './rule-fusion/core.mjs';
import { handleCommerceApi } from "./commerce.mjs";
import { handleAnalyticsApi } from "./analytics.mjs";
import { openLocalD1, migrateLocal } from "./local-d1.mjs";
import { handleLineWebhook } from "./line-webhook.mjs";

const serverDir = fileURLToPath(new URL(".", import.meta.url));
const projectRoot = resolve(serverDir, "..");
const localDB = process.env.LOCAL_DB_PATH ? openLocalD1(process.env.LOCAL_DB_PATH) : undefined;
if(localDB) migrateLocal(localDB,join(projectRoot,"drizzle"));
const distRoot = resolve(projectRoot, "dist");
const args = process.argv.slice(2);
const portFlag = args.indexOf("--port");
const port = Number(portFlag >= 0 ? args[portFlag + 1] : process.env.PORT || 4173);
const apiOnly = args.includes("--api-only");
const host = "127.0.0.1";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function applySecurityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.setHeader("Cache-Control", "no-store");
}

function json(response, status, payload) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.end(JSON.stringify(payload));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error("提交資料過大。");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function toFetchRequest(request, url) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
    else if (value !== undefined) headers.set(key, value);
  }
  if (request.method === "GET" || request.method === "HEAD") return new Request(url, { method: request.method, headers });
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error("提交資料過大。");
    chunks.push(chunk);
  }
  return new Request(url, { method: request.method, headers, body: Buffer.concat(chunks) });
}

async function sendFetchResponse(response, fetchResponse) {
  response.statusCode = fetchResponse.status;
  fetchResponse.headers.forEach((value, key) => response.setHeader(key, value));
  response.end(Buffer.from(await fetchResponse.arrayBuffer()));
}

function serveFile(response, filePath) {
  response.statusCode = 200;
  response.setHeader("Content-Type", mimeTypes[extname(filePath)] || "application/octet-stream");
  if (filePath.includes(`${join("dist", "assets")}`)) response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  createReadStream(filePath).pipe(response);
}

const server = createServer(async (request, response) => {
  applySecurityHeaders(response);
  const url = new URL(request.url || "/", `http://${request.headers.host || `${host}:${port}`}`);
  if(url.pathname === "/admin/redemptions") {response.writeHead(302,{Location:"/admin/redeem"});response.end();return;}
  if(url.pathname === "/api/analytics" || url.pathname === "/api/admin/analytics") {
    return sendFetchResponse(response,await handleAnalyticsApi(await toFetchRequest(request,url),{DB:localDB,REDEMPTION_ADMIN_SECRET:process.env.REDEMPTION_ADMIN_SECRET}));
  }

  if (url.pathname === "/api/analyze") {
    if (request.method !== "POST") return json(response, 405, { error: "只接受 POST 請求。" });
    try {
      const payload = await readJson(request);
      const report = fusionEnabled(process.env)
        ? renderFree(await getMasterJudgment(payload.chart,{secret:process.env.REDEMPTION_PEPPER||'local-development-only'}))
        : analyzePrivateChart(payload.chart);
      return json(response, 200, report);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "規則分析失敗。";
      return json(response, 400, { error: message });
    }
  }

  if (url.pathname === "/api/line/webhook") {
    try {
      const fetchRequest = await toFetchRequest(request, url);
      const fetchResponse = await handleLineWebhook(fetchRequest, {
        LINE_CHANNEL_SECRET: process.env.LINE_CHANNEL_SECRET,
        LINE_CHANNEL_ACCESS_TOKEN: process.env.LINE_CHANNEL_ACCESS_TOKEN,
        PUBLIC_SITE_URL: process.env.PUBLIC_SITE_URL,
      });
      return sendFetchResponse(response, fetchResponse);
    } catch (cause) {
      return json(response, 400, { error: cause instanceof Error ? cause.message : "Webhook 處理失敗。" });
    }
  }

  if (["/api/charts", "/api/chart-session", "/api/chart-analysis", "/api/redeem", "/api/report-session", "/api/report-session/restore", "/api/appointments"].includes(url.pathname) || url.pathname.startsWith("/api/admin/")) {
    try {
      const fetchRequest = await toFetchRequest(request, url);
      const fetchResponse = await handleCommerceApi(fetchRequest, {
        DB: localDB,
        JUDGMENT_CORE:process.env.JUDGMENT_CORE,
        AI_PROVIDER:'disabled',
        PAID_REPORT_EDITION:process.env.PAID_REPORT_EDITION,
        REDEMPTION_PEPPER: process.env.REDEMPTION_PEPPER || "local-development-only",
        REDEMPTION_ADMIN_SECRET: process.env.REDEMPTION_ADMIN_SECRET,
      });
      return sendFetchResponse(response, fetchResponse);
    } catch (cause) {
      return json(response, 400, { error: cause instanceof Error ? cause.message : "服務處理失敗。" });
    }
  }

  if (apiOnly) return json(response, 404, { error: "Not found" });
  if (!existsSync(distRoot)) return json(response, 503, { error: "尚未生成 dist，請先運行 pnpm build。" });

  const decoded = decodeURIComponent(url.pathname);
  const requestedPath = normalize(decoded).replace(/^([/\\])+/, "");
  let filePath = resolve(distRoot, requestedPath || "index.html");
  if (!filePath.startsWith(distRoot)) return json(response, 403, { error: "Forbidden" });
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) filePath = resolve(distRoot, "index.html");
  return serveFile(response, filePath);
});

server.listen(port, host, () => {
  console.log(apiOnly
    ? `Private rules API: http://${host}:${port}/api/analyze`
    : `藏易閣（私人規則服務）：http://${host}:${port}/`);
});
