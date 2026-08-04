import { analyzePrivateChart } from "../server/private-analysis.mjs";

export default function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") return response.status(405).json({ error: "只接受 POST 请求。" });
  try {
    return response.status(200).json(analyzePrivateChart(request.body?.chart));
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "规则分析失败。";
    return response.status(400).json({ error: message });
  }
}
