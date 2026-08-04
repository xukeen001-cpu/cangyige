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
    "【八字命书｜真人解盘咨询资料】",
    `客户代号：${payload.customerCode}`,
    `出生资料：${chart.input.birthDate} ${chart.input.birthTime}，${chart.input.birthLocation}，${chart.input.gender === "male" ? "男" : "女"}`,
    `坐标／时区：${chart.input.latitude.toFixed(4)}, ${chart.input.longitude.toFixed(4)}／${chart.input.timezone}`,
    `真太阳时：${chart.trueSolarTime ?? "未采用"}`,
    `四柱：${chart.yearPillar}　${chart.monthPillar}　${chart.dayPillar}　${chart.hourPillar}`,
    `当前大运：${chart.currentMajorLuck ? `${chart.currentMajorLuck.pillar}（${chart.currentMajorLuck.startDate} 至 ${chart.currentMajorLuck.endDate}）` : "尚未起运"}`,
    `当前流年：${chart.currentAnnualCycle.year} ${chart.currentAnnualCycle.pillar}`,
    "近年反馈：",
    ...(feedbackRows.length ? feedbackRows : ["- 尚未填写"]),
    `咨询主题：${payload.topic || "尚未选择"}`,
    `具体问题：${payload.question.trim() || "希望老师先根据命盘说明最需要关注的方向"}`,
    "",
    "备注：免费命书仅提供整体趋势，以上资料由客户主动提交给真人老师进一步判断。",
  ].join("\n");
}
