import { analyzePrivateChart } from "./private-analysis.mjs";
import {enabled as fusionEnabled,getMasterJudgment,renderFree} from './rule-fusion/core.mjs';
import { handleCommerceApi } from "./commerce.mjs";
import { handleAnalyticsApi } from "./analytics.mjs";
import { handleLineWebhook } from "./line-webhook.mjs";
import { STATIC_ASSETS } from "./sites-assets.generated.mjs";

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...securityHeaders, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function assetBody(asset) {
  if (asset.encoding !== "base64") return asset.body;
  const binary = atob(asset.body);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function serveAsset(pathname, method) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const directAsset = STATIC_ASSETS[requestedPath];
  const isAppRoute = !directAsset && !pathname.startsWith("/api/") && Boolean(STATIC_ASSETS["/index.html"]) && !pathname.includes(".");
  const asset = directAsset || (isAppRoute ? STATIC_ASSETS["/index.html"] : null);
  if (!asset) return new Response("Not found", { status: 404, headers: securityHeaders });
  const cacheControl = isAppRoute || requestedPath === "/sw.js" || requestedPath === "/manifest.webmanifest" || requestedPath === "/index.html"
    ? "no-cache"
    : requestedPath.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=86400";
  return new Response(method === "HEAD" ? null : assetBody(asset), {
    status: 200,
    headers: { ...securityHeaders, "Content-Type": asset.type, "Cache-Control": cacheControl },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if(url.pathname === "/admin/redemptions") return Response.redirect(url.origin+"/admin/redeem",302);
    if(url.pathname === "/api/analytics" || url.pathname === "/api/admin/analytics") return handleAnalyticsApi(request,env);
    if (url.pathname === "/api/line/webhook") {
      const response = await handleLineWebhook(request, env);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(securityHeaders)) headers.set(key, value);
      return new Response(response.body, { status: response.status, headers });
    }
    if (["/api/charts", "/api/chart-session", "/api/chart-analysis", "/api/redeem", "/api/report-session", "/api/report-session/restore", "/api/appointments"].includes(url.pathname) || url.pathname.startsWith("/api/admin/")) {
      const response = await handleCommerceApi(request, env);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(securityHeaders)) headers.set(key, value);
      return new Response(response.body, { status: response.status, headers });
    }
    if (url.pathname === "/api/analyze") {
      if (request.method !== "POST") return json({ error: "只接受 POST 請求。" }, 405);
      try {
        const payload = await request.json();
        return json(fusionEnabled(env)?renderFree(await getMasterJudgment(payload?.chart,{secret:env.REDEMPTION_PEPPER})):analyzePrivateChart(payload?.chart));
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "規則分析失敗。";
        return json({ error: message }, 400);
      }
    }
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "Method not allowed" }, 405);
    return serveAsset(decodeURIComponent(url.pathname), request.method);
  },
};
