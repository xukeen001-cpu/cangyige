import type { BaziResult } from "../bazi/types";
import type { PrivateReport } from "./types";

export async function requestPrivateReport(chart: BaziResult): Promise<PrivateReport> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chart }),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(payload?.error || "私人规则分析服务暂时不可用。");
  }
  return response.json() as Promise<PrivateReport>;
}
