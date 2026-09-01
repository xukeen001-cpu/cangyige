import { BRANCH_ELEMENT, COMBINES, HARMS, CLASHES, ELEMENT_LABELS, STEM_META } from "./constants";
import type { BaziResult } from "./types";

export type PillarKey = "year" | "month" | "day" | "hour";
export type FiveElement = "wood" | "fire" | "earth" | "metal" | "water";
export type SupportedRelationType = "stem-combine" | "branch-combine" | "branch-clash" | "branch-harm";

export const PILLAR_KEYS: PillarKey[] = ["year", "month", "day", "hour"];
export const PILLAR_LABELS: Record<PillarKey, string> = {
  year: "年柱",
  month: "月柱",
  day: "日柱",
  hour: "時柱",
};

const STEM_COMBINE_PAIRS = [
  ["甲", "己"],
  ["乙", "庚"],
  ["丙", "辛"],
  ["丁", "壬"],
  ["戊", "癸"],
] as const;

const BRANCH_RELATION_PAIRS: Record<Exclude<SupportedRelationType, "stem-combine">, ReadonlyArray<readonly [string, string]>> = {
  "branch-combine": [["子", "丑"], ["寅", "亥"], ["卯", "戌"], ["辰", "酉"], ["巳", "申"], ["午", "未"]],
  "branch-clash": [["子", "午"], ["丑", "未"], ["寅", "申"], ["卯", "酉"], ["辰", "戌"], ["巳", "亥"]],
  "branch-harm": [["子", "未"], ["丑", "午"], ["寅", "巳"], ["卯", "辰"], ["申", "亥"], ["酉", "戌"]],
};

const RELATION_LABELS: Record<SupportedRelationType, string> = {
  "stem-combine": "天干五合",
  "branch-combine": "地支六合",
  "branch-clash": "地支相沖",
  "branch-harm": "地支相害",
};

const RELATION_EXPLANATIONS: Record<SupportedRelationType, string> = {
  "stem-combine": "兩個位置的天干彼此牽動。是否能形成助力，要再和月令、日元強弱及喜忌一起判斷。",
  "branch-combine": "兩個位置的地支形成六合。這代表力量彼此靠近，不等同於單獨的吉或凶。",
  "branch-clash": "兩個位置的地支形成對沖，相關力量容易出現拉扯或變動；實際落在哪個生活領域，需要正式規則再確認。",
  "branch-harm": "兩個位置的地支形成相害，互動方式可能較不順暢；不能只憑這一組關係直接判斷結果。",
};

export const RELATION_RULE_GAPS = [
  { id: "RULE_GAP:BRANCH:TRINE", label: "地支三合局", reason: "目前前台結構層沒有完整的成局、透干與喜忌成立條件。" },
  { id: "RULE_GAP:BRANCH:MEETING", label: "地支三會局", reason: "目前前台結構層沒有完整的成局與變化條件。" },
  { id: "RULE_GAP:BRANCH:PUNISHMENT", label: "地支相刑", reason: "目前規則庫尚未整理成可安全公開執行的完整條件。" },
  { id: "RULE_GAP:BRANCH:SELF_PUNISHMENT", label: "地支自刑", reason: "目前規則庫尚未整理成可安全公開執行的完整條件。" },
  { id: "RULE_GAP:BRANCH:DESTRUCTION", label: "地支相破", reason: "目前規則庫尚未整理成可安全公開執行的完整條件。" },
] as const;

export interface PillarPresentation {
  key: PillarKey;
  label: string;
  pillar: string;
  stem: string;
  branch: string;
  stemTenGod: string;
  branchTenGod: string;
  stemElement: FiveElement;
  branchElement: FiveElement;
  hidden: Array<{ stem: string; tenGod: string; element: FiveElement }>;
  isDayPillar: boolean;
}

export interface PillarRelation {
  id: string;
  type: SupportedRelationType;
  label: string;
  pair: string;
  positions: [PillarKey, PillarKey];
  positionLabel: string;
  explanation: string;
  formalRuleId: string | null;
}

function pillarValue(chart: BaziResult, key: PillarKey) {
  return chart[`${key}Pillar` as "yearPillar" | "monthPillar" | "dayPillar" | "hourPillar"];
}

export function branchTenGod(chart: BaziResult, key: PillarKey) {
  return chart.tenGods.hidden[key][0]?.tenGod ?? "未定";
}

export function presentPillars(chart: BaziResult): PillarPresentation[] {
  return PILLAR_KEYS.map((key) => {
    const pillar = pillarValue(chart, key);
    return {
      key,
      label: PILLAR_LABELS[key],
      pillar,
      stem: pillar[0],
      branch: pillar[1],
      stemTenGod: chart.tenGods.stems[key],
      branchTenGod: branchTenGod(chart, key),
      stemElement: STEM_META[pillar[0]].element,
      branchElement: BRANCH_ELEMENT[pillar[1]],
      hidden: chart.tenGods.hidden[key].map((item) => ({
        ...item,
        element: STEM_META[item.stem].element,
      })),
      isDayPillar: key === "day",
    };
  });
}

function isStemCombine(left: string, right: string) {
  return STEM_COMBINE_PAIRS.some(([a, b]) => (left === a && right === b) || (left === b && right === a));
}

function canonicalStemCombine(left: string, right: string) {
  const pair = STEM_COMBINE_PAIRS.find(([a, b]) => (left === a && right === b) || (left === b && right === a));
  return pair ? `${pair[0]}${pair[1]}合` : `${left}${right}合`;
}

function canonicalBranchRelation(type: Exclude<SupportedRelationType, "stem-combine">, left: string, right: string) {
  const pair = BRANCH_RELATION_PAIRS[type].find(([a, b]) => (left === a && right === b) || (left === b && right === a));
  const suffix = type === "branch-clash" ? "沖" : type === "branch-harm" ? "害" : "合";
  return pair ? `${pair[0]}${pair[1]}${suffix}` : `${left}${right}${suffix}`;
}

function formalDayRelationId(type: SupportedRelationType, positions: [PillarKey, PillarKey]) {
  if (!positions.includes("day")) return null;
  if (type === "branch-combine") return "FORMAL:BRANCH:DAY_COMBINE";
  if (type === "branch-clash") return "FORMAL:BRANCH:DAY_CLASH";
  return null;
}

export function analyzePillarRelations(chart: BaziResult): PillarRelation[] {
  const facts: PillarRelation[] = [];
  for (let leftIndex = 0; leftIndex < PILLAR_KEYS.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < PILLAR_KEYS.length; rightIndex += 1) {
      const leftKey = PILLAR_KEYS[leftIndex];
      const rightKey = PILLAR_KEYS[rightIndex];
      const left = pillarValue(chart, leftKey);
      const right = pillarValue(chart, rightKey);
      const positions: [PillarKey, PillarKey] = [leftKey, rightKey];
      const positionLabel = `${PILLAR_LABELS[leftKey]}與${PILLAR_LABELS[rightKey]}`;
      const candidates: Array<{ type: SupportedRelationType; pair: string; matched: boolean }> = [
        { type: "stem-combine", pair: canonicalStemCombine(left[0], right[0]), matched: isStemCombine(left[0], right[0]) },
        { type: "branch-combine", pair: canonicalBranchRelation("branch-combine", left[1], right[1]), matched: COMBINES[left[1]] === right[1] },
        { type: "branch-clash", pair: canonicalBranchRelation("branch-clash", left[1], right[1]), matched: CLASHES[left[1]] === right[1] },
        { type: "branch-harm", pair: canonicalBranchRelation("branch-harm", left[1], right[1]), matched: HARMS[left[1]] === right[1] },
      ];
      for (const candidate of candidates.filter((item) => item.matched)) {
        facts.push({
          id: `${candidate.type}:${leftKey}:${rightKey}`,
          type: candidate.type,
          label: RELATION_LABELS[candidate.type],
          pair: candidate.pair,
          positions,
          positionLabel,
          explanation: RELATION_EXPLANATIONS[candidate.type],
          formalRuleId: formalDayRelationId(candidate.type, positions),
        });
      }
    }
  }
  return facts;
}

export function elementLabel(element: FiveElement) {
  return ELEMENT_LABELS[element];
}
