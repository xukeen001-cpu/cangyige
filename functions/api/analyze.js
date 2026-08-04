import { analyzePrivateChart } from "../../server/private-analysis.mjs";

export async function onRequestPost({ request }) {
  try {
    const payload = await request.json();
    return Response.json(analyzePrivateChart(payload?.chart), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "规则分析失败。";
    return Response.json({ error: message }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}

export function onRequest() {
  return Response.json({ error: "只接受 POST 请求。" }, { status: 405 });
}
