export type FeatureCategory = "性格" | "做事" | "人際" | "工作" | "金錢" | "感情" | "歲運" | "成長" | "學習" | "家庭" | "同儕";

export interface PublicFeature {
  category: FeatureCategory;
  title: string;
  body: string;
}

export interface YearReview {
  year: number;
  pillar: string;
  age?: number;
  lifeStage?: string;
  headline: string;
  summary: string;
  details: string[];
}

export interface CurrentYearSummary {
  year: number;
  pillar: string;
  age?: number;
  lifeStage?: string;
  opportunity: string;
  risk: string;
  attention: string;
  trend: string;
}

export interface LuckOutlook {
  index: number;
  pillar: string;
  summary: string;
}

export interface PrivateReport {
  lifeStage?: { kind: string; label: string; age: number; isMinor: boolean };
  features: PublicFeature[];
  pastReviews: YearReview[];
  currentYear: CurrentYearSummary;
  luckOutlooks: LuckOutlook[];
}

export type FeedbackValue = "很符合" | "部分符合" | "不太符合";
