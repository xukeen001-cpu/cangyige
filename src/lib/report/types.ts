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
  triggered_rule_ids?: string[];
}

export interface CurrentYearTheme {
  id: string;
  domain: string;
  label: string;
  title: string;
  summary: string;
  positive: boolean;
}

export interface CurrentYearSummary {
  year: number;
  pillar: string;
  age?: number;
  lifeStage?: string;
  overall: string;
  themes: CurrentYearTheme[];
}

export interface LuckOutlook {
  index: number;
  pillar: string;
  summary: string;
}

export type FeatureLevel = "BASE" | "ENHANCED" | "DISTINCTIVE" | "CURRENT_TRIGGER";
export type FeatureImportance = "HIGH" | "MEDIUM" | "LOW";

export interface StandardizedFeature {
  feature_id: string;
  feature_type: string;
  display_name: string;
  level: FeatureLevel;
  importance: FeatureImportance;
  triggered_rule_ids: string[];
  life_domains: string[];
  strength_summary: string;
  risk_summary: string;
  current_trigger: { year: number; pillar: string; theme: string } | null;
  free_eligible: boolean;
  paid_capability_id: string | null;
  free_summary: string;
}

export interface CoreReading {
  title: string;
  structure_name: string;
  summary: string;
  basis: string[];
  triggered_rule_ids: string[];
}

export interface CurrentStageReading {
  major_luck: { pillar: string; start_date: string; end_date: string; summary: string } | null;
  annual_cycle: { year: number; pillar: string };
  overall: string;
  themes: CurrentYearTheme[];
}

export interface FollowUpPrompt {
  question: string;
  paid_capability_id: string;
  paid_available: boolean;
  answer_promise: string;
}

export interface ReportPoint {
  feature_id: string;
  title: string;
  summary: string;
}

export type FiveElement = "wood" | "fire" | "earth" | "metal" | "water";
export interface ElementProfile {
  version: "ELEMENT_PROFILE_V1";
  elements: Array<{key:FiveElement;label:string;level:number;levelLabel:string}>;
  primary:FiveElement;secondary:FiveElement;avoid:FiveElement;
  favorable:FiveElement[];adverse:FiveElement[];dominant:FiveElement[];heavy:FiveElement[];
  special:Array<{name:string;summary:string}>;
  summary:string;reminder:string;method:string;
}
export interface PrivateReport {
  judgment_id?:string;
  domainSummaries?:Array<{domain:string;title:string;summary:string}>;
  action?:string;
  elementProfile?: ElementProfile | null;
  version: "FREE_REPORT_V1_5" | "FREE_REPORT_V2";
  lifeStage?: { kind: string; label: string; age: number; isMinor: boolean };
  core: CoreReading;
  allFeatures: StandardizedFeature[];
  selectedFeatures: StandardizedFeature[];
  advantages: ReportPoint[];
  risks: ReportPoint[];
  currentStage: CurrentStageReading;
  followUp: FollowUpPrompt;
  paidCapabilities: Array<{ id: string; paid_available: boolean; label: string; promise: string }>;
  pastReviews: YearReview[];
  currentYear: CurrentYearSummary;
  interpretationAudit?: {
    sourcePriority: string[];
    supplementaryApplied: string[];
    ruleGaps: string[];
    ruleConflicts: string[];
  };
}

export type FeedbackValue = "很符合" | "部分符合" | "不太符合";
