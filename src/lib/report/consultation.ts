import type { BaziResult } from "../bazi/types";
import type { FeedbackValue } from "./types";

export interface ConsultationPayload {
  customerCode: string;
  chart: BaziResult;
  feedback: Record<number, FeedbackValue>;
  topic: string;
  question: string;
}

export function buildConsultationSummary(payload: ConsultationPayload) {
  const { chart } = payload;
  const feedbackRows = Object.entries(payload.feedback)
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([year, value]) => `- ${year}：${value}`);
  return [
    "【八字命書｜真人解盤諮詢資料】",
    `客戶代號：${payload.customerCode}`,
    `出生資料：${chart.input.birthDate} ${chart.input.birthTime}，${chart.input.birthLocation}，${chart.input.gender === "male" ? "男" : "女"}`,
    `座標／時區：${chart.input.latitude.toFixed(4)}, ${chart.input.longitude.toFixed(4)}／${chart.input.timezone}`,
    `真太陽時：${chart.trueSolarTime ?? "未採用"}`,
    `四柱：${chart.yearPillar}　${chart.monthPillar}　${chart.dayPillar}　${chart.hourPillar}`,
    `目前大運：${chart.currentMajorLuck ? `${chart.currentMajorLuck.pillar}（${chart.currentMajorLuck.startDate} 至 ${chart.currentMajorLuck.endDate}）` : "尚未起運"}`,
    `目前流年：${chart.currentAnnualCycle.year} ${chart.currentAnnualCycle.pillar}`,
    "近年回饋：",
    ...(feedbackRows.length ? feedbackRows : ["- 尚未填寫"]),
    `諮詢主題：${payload.topic || "尚未選擇"}`,
    `具體問題：${payload.question.trim() || "希望老師先根據命盤說明最需要關注的方向"}`,
    "",
    "備註：免費命書僅提供整體趨勢，以上資料由客戶主動提供給真人老師進一步判斷。",
  ].join("\n");
}
