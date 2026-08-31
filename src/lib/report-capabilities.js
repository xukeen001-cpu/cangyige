export const PAID_CAPABILITIES = Object.freeze({
  PAID_CHART_CORE: {
    id: "PAID_CHART_CORE",
    paid_available: true,
    label: "核心命盤",
    promise: "整理日元、月令、格局與喜忌，建立可反覆查閱的命盤核心說明。",
  },
  PAID_ADULT_LIFE_DOMAINS: {
    id: "PAID_ADULT_LIFE_DOMAINS",
    paid_available: true,
    label: "成人生活領域",
    promise: "依命盤分析事業、財務與感情等成人生活領域。",
  },
  PAID_MINOR_LIFE_DOMAINS: {
    id: "PAID_MINOR_LIFE_DOMAINS",
    paid_available: true,
    label: "未成年生活領域",
    promise: "依實際年齡分析學習、家庭與同儕等成長主題。",
  },
  PAID_ALL_LUCK_OVERVIEW: {
    id: "PAID_ALL_LUCK_OVERVIEW",
    paid_available: true,
    label: "全部大運總覽",
    promise: "整理每一步大運的主要優勢、限制與人生階段。",
  },
  PAID_CURRENT_LUCK_YEARLY: {
    id: "PAID_CURRENT_LUCK_YEARLY",
    paid_available: true,
    label: "目前大運逐年分析",
    promise: "整理目前大運中的逐年重點，不把未來全部一次公開在免費頁面。",
  },
  PAID_TRANSITION_YEAR: {
    id: "PAID_TRANSITION_YEAR",
    paid_available: true,
    label: "交運年",
    promise: "說明交運前後主題如何轉換，以及轉換期應留意的重點。",
  },
  PAID_PDF_EXPORT: {
    id: "PAID_PDF_EXPORT",
    paid_available: true,
    label: "PDF 命書",
    promise: "將完整命書保存為可下載的 PDF。",
  },
  PAID_PUBLIC_EVIDENCE_CHAIN: {
    id: "PAID_PUBLIC_EVIDENCE_CHAIN",
    paid_available: false,
    label: "完整公開證據鏈",
    promise: "",
  },
  PAID_NEXT_LUCK_FIXED_PREVIEW: {
    id: "PAID_NEXT_LUCK_FIXED_PREVIEW",
    paid_available: false,
    label: "固定下一大運預覽",
    promise: "",
  },
  PAID_VISUAL_LUCK_TIMELINE: {
    id: "PAID_VISUAL_LUCK_TIMELINE",
    paid_available: false,
    label: "完整視覺時間軸",
    promise: "",
  },
  PAID_FIXED_HUMAN_QUESTIONS: {
    id: "PAID_FIXED_HUMAN_QUESTIONS",
    paid_available: false,
    label: "固定三個真人問題",
    promise: "",
  },
  PAID_TEEN_EARLY_INCOME_BRANCH: {
    id: "PAID_TEEN_EARLY_INCOME_BRANCH",
    paid_available: false,
    label: "青少年早工作／早收入分流",
    promise: "",
  },
  PAID_UNSUPPORTED_COMBINATIONS: {
    id: "PAID_UNSUPPORTED_COMBINATIONS",
    paid_available: false,
    label: "尚未實作的刑、三合、三會",
    promise: "",
  },
});

export const FREE_PAID_CAPABILITY_MAP = Object.freeze({
  core: "PAID_CHART_CORE",
  structure: "PAID_CHART_CORE",
  work: "PAID_ADULT_LIFE_DOMAINS",
  career: "PAID_ADULT_LIFE_DOMAINS",
  money: "PAID_ADULT_LIFE_DOMAINS",
  relationship: "PAID_ADULT_LIFE_DOMAINS",
  learning: "PAID_MINOR_LIFE_DOMAINS",
  family: "PAID_MINOR_LIFE_DOMAINS",
  peers: "PAID_MINOR_LIFE_DOMAINS",
  luck: "PAID_ALL_LUCK_OVERVIEW",
  current_year: "PAID_CURRENT_LUCK_YEARLY",
  transition: "PAID_TRANSITION_YEAR",
  pdf: "PAID_PDF_EXPORT",
});

export function paidCapability(id) {
  return PAID_CAPABILITIES[id] || null;
}

export function isPaidCapabilityAvailable(id) {
  return Boolean(paidCapability(id)?.paid_available);
}
