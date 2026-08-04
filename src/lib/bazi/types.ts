export type Gender = "male" | "female";

export interface BaziInput {
  birthDate: string;
  birthTime: string;
  birthLocation: string;
  latitude: number;
  longitude: number;
  timezone: string;
  gender: Gender;
  useTrueSolarTime: boolean;
  targetYear?: number;
  coordinateSource?: "exact" | "city-center";
}

export interface SolarTermInfo {
  name: string;
  type: "节" | "中气";
  utc: string;
  localTime: string;
  monthIndex: number | null;
  monthBranch: string | null;
}

export interface LuckAge {
  years: number;
  months: number;
  days: number;
  decimalYears: number;
  display: string;
}

export interface MajorLuckCycle {
  index: number;
  pillar: string;
  startDate: string;
  endDate: string;
  startAge: number;
  endAge: number;
  isCurrent: boolean;
}

export interface AnnualCycle {
  year: number;
  pillar: string;
  startAtLichun: string;
  majorLuckPillar: string | null;
  isTarget: boolean;
}

export interface BaziResult {
  input: BaziInput;
  standardTime: string;
  trueSolarTime: string | null;
  longitudeCorrection: number;
  equationOfTime: number;
  previousSolarTerm: SolarTermInfo;
  nextSolarTerm: SolarTermInfo;
  yearPillar: string;
  monthPillar: string;
  dayPillar: string;
  hourPillar: string;
  dayMaster: string;
  hiddenStems: Record<"year" | "month" | "day" | "hour", string[]>;
  tenGods: {
    stems: Record<"year" | "month" | "day" | "hour", string>;
    hidden: Record<"year" | "month" | "day" | "hour", Array<{ stem: string; tenGod: string }>>;
  };
  luckDirection: "forward" | "reverse";
  luckStartAge: LuckAge;
  luckStartDate: string;
  majorLuckCycles: MajorLuckCycle[];
  currentMajorLuck: MajorLuckCycle | null;
  annualCycles: AnnualCycle[];
  currentAnnualCycle: AnnualCycle;
  boundaryWarnings: string[];
  alternativeDayPillar?: string;
  calculationStatus: "verified";
}

export interface SolarTermRecord {
  year: number;
  order: number;
  name: string;
  type: "节" | "中气";
  longitude: number;
  utc: string;
  yearBoundary: boolean;
  monthBoundary: boolean;
  monthIndex: number | null;
  monthBranch: string | null;
}
