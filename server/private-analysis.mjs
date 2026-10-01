import { FREE_PAID_CAPABILITY_MAP, isPaidCapabilityAvailable, paidCapability } from "../src/lib/report-capabilities.js";
import { resolveInterpretationLayers } from "./supplementary-interpretation.mjs";
import {registryCopy,patternKeyForTitle} from './rule-fusion/template-registry.mjs';

/*
 * Private deterministic interpretation engine.
 *
 * This module operationalizes only the user's Word rule library. It is loaded
 * by the server and is never imported by the browser build. API responses
 * contain final-language conclusions only—no Rule IDs, scores, useful-god
 * calculations, or internal evidence.
 */

const STEM_META = {
  甲: ["wood", "yang"], 乙: ["wood", "yin"], 丙: ["fire", "yang"], 丁: ["fire", "yin"],
  戊: ["earth", "yang"], 己: ["earth", "yin"], 庚: ["metal", "yang"], 辛: ["metal", "yin"],
  壬: ["water", "yang"], 癸: ["water", "yin"],
};
const BRANCH_ELEMENT = {
  子: "water", 丑: "earth", 寅: "wood", 卯: "wood", 辰: "earth", 巳: "fire",
  午: "fire", 未: "earth", 申: "metal", 酉: "metal", 戌: "earth", 亥: "water",
};
const HIDDEN = {
  子: ["癸"], 丑: ["己", "癸", "辛"], 寅: ["甲", "丙", "戊"], 卯: ["乙"],
  辰: ["戊", "乙", "癸"], 巳: ["丙", "戊", "庚"], 午: ["丁", "己"],
  未: ["己", "丁", "乙"], 申: ["庚", "壬", "戊"], 酉: ["辛"],
  戌: ["戊", "辛", "丁"], 亥: ["壬", "甲"],
};
const GENERATES = { wood: "fire", fire: "earth", earth: "metal", metal: "water", water: "wood" };
const CONTROLS = { wood: "earth", earth: "water", water: "fire", fire: "metal", metal: "wood" };
const CLASHES = { 子: "午", 午: "子", 丑: "未", 未: "丑", 寅: "申", 申: "寅", 卯: "酉", 酉: "卯", 辰: "戌", 戌: "辰", 巳: "亥", 亥: "巳" };
const COMBINES = { 子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯", 辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午" };
const HARMS = { 子: "未", 未: "子", 丑: "午", 午: "丑", 寅: "巳", 巳: "寅", 卯: "辰", 辰: "卯", 申: "亥", 亥: "申", 酉: "戌", 戌: "酉" };
const LU_BRANCH = { 甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳", 己: "午", 庚: "申", 辛: "酉", 壬: "亥", 癸: "子" };
const KUI_GANG = new Set(["庚辰", "庚戌", "壬辰", "戊戌"]);
const METAL_KUI_GANG = new Set(["庚辰", "庚戌"]);
const STEM_COMBINES = { 甲: "己", 己: "甲", 乙: "庚", 庚: "乙", 丙: "辛", 辛: "丙", 丁: "壬", 壬: "丁", 戊: "癸", 癸: "戊" };
const ELEMENT_LABEL = { wood: "木", fire: "火", earth: "土", metal: "金", water: "水" };
const FEATURE_CATEGORY = ["性格", "做事", "工作", "金錢", "感情", "人際"];

function previousElement(element) {
  return Object.keys(GENERATES).find((key) => GENERATES[key] === element);
}

function tenGod(dayStem, otherStem) {
  if (dayStem === otherStem) return "比肩";
  const [dayElement, dayPolarity] = STEM_META[dayStem];
  const [otherElement, otherPolarity] = STEM_META[otherStem];
  const samePolarity = dayPolarity === otherPolarity;
  if (dayElement === otherElement) return samePolarity ? "比肩" : "劫財";
  if (GENERATES[dayElement] === otherElement) return samePolarity ? "食神" : "傷官";
  if (CONTROLS[dayElement] === otherElement) return samePolarity ? "偏財" : "正財";
  if (CONTROLS[otherElement] === dayElement) return samePolarity ? "七殺" : "正官";
  return samePolarity ? "偏印" : "正印";
}

function annualPillar(year) {
  const stems = "甲乙丙丁戊己庚辛壬癸";
  const branches = "子丑寅卯辰巳午未申酉戌亥";
  const index = ((year - 1984) % 60 + 60) % 60;
  return `${stems[index % 10]}${branches[index % 12]}`;
}

function ageInYear(chart, year) {
  const birthYear = Number(String(chart.input.birthDate || "").slice(0, 4));
  return Math.max(0, year - birthYear);
}

function lifeStageForAge(age) {
  if (age < 6) return { kind: "early-childhood", label: "幼兒成長期", age, isMinor: true, primaryLabel: "成長與適應", secondaryLabel: "家庭與照顧" };
  if (age < 15) return { kind: "school-age", label: "學齡成長期", age, isMinor: true, primaryLabel: "學習與課業", secondaryLabel: "家庭與同儕" };
  if (age < 20) return { kind: "teen", label: "升學探索期", age, isMinor: true, primaryLabel: "課業與方向", secondaryLabel: "家庭與同儕" };
  if (age < 30) return { kind: "young-adult", label: "成年起步期", age, isMinor: false, primaryLabel: "事業與財務", secondaryLabel: "感情與生活" };
  if (age < 55) return { kind: "adult", label: "事業發展期", age, isMinor: false, primaryLabel: "事業與財務", secondaryLabel: "感情與生活" };
  if (age < 65) return { kind: "mature", label: "整合轉換期", age, isMinor: false, primaryLabel: "財務與生活安排", secondaryLabel: "家庭與身心狀態" };
  return { kind: "senior", label: "安定生活期", age, isMinor: false, primaryLabel: "資產與生活安排", secondaryLabel: "家庭與身心狀態" };
}

function lifeStageForYear(chart, year) {
  return lifeStageForAge(ageInYear(chart, year));
}

function lifeStageForLuckCycle(cycle) {
  const startAge = Math.max(0, Math.floor(cycle.startAge));
  const endAge = Math.max(startAge, Math.floor(cycle.endAge));
  if (startAge < 20 && endAge >= 20) {
    return { kind: "coming-of-age", label: "升學至成年轉換期", age: startAge, endAge, isMinor: false, primaryLabel: "升學與成年起步", secondaryLabel: "家庭、人際與生活" };
  }
  return { ...lifeStageForAge(Math.floor((startAge + endAge) / 2)), startAge, endAge };
}

import { buildElementProfile } from "./element-profile.mjs";

function addScore(scores, element, value) {
  scores[element] = (scores[element] || 0) + value;
}

function calculateStructure(chart) {
  const pillars = [chart.yearPillar, chart.monthPillar, chart.dayPillar, chart.hourPillar];
  const stems = pillars.map((pillar) => pillar[0]);
  const branches = pillars.map((pillar) => pillar[1]);
  const dayElement = STEM_META[chart.dayMaster][0];
  const resourceElement = previousElement(dayElement);
  const outputElement = GENERATES[dayElement];
  const wealthElement = CONTROLS[dayElement];
  const officerElement = Object.keys(CONTROLS).find((element) => CONTROLS[element] === dayElement);
  const scores = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  const stemWeights = [1, 1.7, 1.2, 1];
  const normalHiddenWeights = [2.2, 0.75, 0.35];
  const monthHiddenWeights = [4.5, 1.5, 0.7];

  stems.forEach((stem, index) => addScore(scores, STEM_META[stem][0], stemWeights[index]));
  branches.forEach((branch, index) => {
    const weights = index === 1 ? monthHiddenWeights : normalHiddenWeights;
    HIDDEN[branch].forEach((stem, hiddenIndex) => addScore(scores, STEM_META[stem][0], weights[hiddenIndex] || 0.2));
  });

  const total = Object.values(scores).reduce((sum, value) => sum + value, 0);
  const supportRatio = (scores[dayElement] + scores[resourceElement]) / total;
  const monthMainGod = tenGod(chart.dayMaster, HIDDEN[chart.monthPillar[1]][0]);
  const monthStemGod = tenGod(chart.dayMaster, chart.monthPillar[0]);
  const roots = branches.filter((branch) => HIDDEN[branch].some((stem) => STEM_META[stem][0] === dayElement));
  let strength = supportRatio >= 0.55 ? "strong" : supportRatio <= 0.37 ? "weak" : "balanced";
  if (roots.length >= 2 && supportRatio >= 0.47) strength = "strong";
  if (["七殺", "正官"].includes(monthMainGod) && roots.length === 0 && supportRatio < 0.47) strength = "weak";

  const dominantElement = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
  const isKuiGang = KUI_GANG.has(chart.dayPillar);
  const isMetalKuiGang = METAL_KUI_GANG.has(chart.dayPillar);
  const thickResource = dominantElement === resourceElement && scores[resourceElement] / total >= 0.38;
  let favorable;
  let adverse;

  if (strength === "weak") {
    favorable = [resourceElement, dayElement];
    adverse = [officerElement, wealthElement];
    if (["食神", "傷官"].includes(monthMainGod)) favorable = [dayElement, resourceElement];
  } else if (strength === "strong") {
    favorable = [outputElement, wealthElement];
    adverse = [resourceElement, dayElement];
  } else {
    favorable = [outputElement, wealthElement];
    adverse = [officerElement];
  }

  if (thickResource) {
    favorable = [wealthElement, outputElement];
    adverse = [resourceElement];
  }
  if (isMetalKuiGang) {
    favorable = [...new Set([...(thickResource ? [wealthElement, outputElement] : ["water", "metal"]), ...favorable])];
    adverse = [...new Set(["fire", ...(thickResource ? ["earth"] : []), ...adverse])];
  }

  const luBranch = LU_BRANCH[chart.dayMaster];
  const luPositions = branches.map((branch, index) => branch === luBranch ? index : -1).filter((index) => index >= 0);
  return {
    pillars, stems, branches, scores, total, dayElement, resourceElement, outputElement,
    wealthElement, officerElement, monthMainGod, monthStemGod, roots, strength,
    dominantElement, thickResource, isKuiGang, isMetalKuiGang, favorable, adverse,
    luBranch, luPositions, isJianLu: luPositions.includes(1),
  };
}

function elementEffect(structure, element) {
  if (structure.favorable.includes(element)) return 2;
  if (structure.adverse.includes(element)) return -2;
  return 0;
}

function luckForYear(chart, year) {
  const date = `${year}-07-01`;
  return chart.majorLuckCycles.find((cycle) => cycle.startDate <= date && cycle.endDate >= date) || null;
}

function direction(value, threshold = 1) {
  if (value >= threshold) return 1;
  if (value <= -threshold) return -1;
  return 0;
}

function classifyYearTone(luckEffect, annualEffect, reinforced, disrupted) {
  if (disrupted) return "sharp-turn";
  const luckDirection = direction(luckEffect, 1.5);
  const annualDirection = direction(annualEffect, 1);
  if (luckDirection > 0 && annualDirection > 0) return reinforced ? "accelerating" : "advancing";
  if (luckDirection > 0 && annualDirection < 0) return "supported-dip";
  if (luckDirection < 0 && annualDirection > 0) return "temporary-relief";
  if (luckDirection < 0 && annualDirection < 0) return reinforced ? "compounded-pressure" : "pressure";
  if (luckDirection > 0) return "supported";
  if (luckDirection < 0) return "restrained";
  if (annualDirection > 0) return "opening";
  if (annualDirection < 0) return "slowing";
  return "transition";
}

function countNatalGods(chart, structure) {
  const counts = { 比肩: 0, 劫財: 0, 食神: 0, 傷官: 0, 偏財: 0, 正財: 0, 七殺: 0, 正官: 0, 偏印: 0, 正印: 0 };
  structure.stems.forEach((stem, index) => {
    if (index !== 2) counts[tenGod(chart.dayMaster, stem)] += index === 1 ? 1.5 : 1;
  });
  structure.branches.forEach((branch, branchIndex) => {
    HIDDEN[branch].forEach((stem, hiddenIndex) => {
      const weight = hiddenIndex === 0 ? (branchIndex === 1 ? 2 : 1.2) : 0.35;
      counts[tenGod(chart.dayMaster, stem)] += weight;
    });
  });
  return counts;
}

function candidate(domain, score, positive, headline, detail) {
  return { domain, score, positive, headline, detail };
}

function ageAdjustedCandidate(item, stage) {
  if (!stage.isMinor && stage.kind !== "senior") return item;
  const positive = item.positive;
  const domain = item.domain;
  let headline;
  let detail;

  if (stage.kind === "early-childhood") {
    if (["work", "career", "support", "stagnation", "steady"].includes(domain)) {
      headline = positive ? "成長與學習反應較順" : "成長節奏需要更多耐心";
      detail = positive ? "理解、模仿與表達反應會比較活躍，固定作息和穩定陪伴能讓能力更快被看見。" : "睡眠、作息、情緒或適應速度容易反覆，照顧方式越一致，孩子越容易慢慢穩下來。";
    } else if (domain === "money") {
      headline = positive ? "家庭照顧資源較穩定" : "家庭照顧與支出壓力增加";
      detail = positive ? "家中較容易把時間與資源放到孩子需要的照顧、學習或生活安排上。" : "家中容易因照顧、醫療、用品或生活調整增加支出與時間壓力，重點是先排好家庭資源。";
    } else if (domain === "relationship") {
      headline = positive ? "情緒安全感與互動較順" : "情緒依附與互動較敏感";
      detail = positive ? "與主要照顧者的互動較容易建立安全感，也願意用表情、語言或行動回應他人。" : "對照顧者情緒、陌生環境或分離較敏感，需要固定回應與可預期的生活節奏。";
    } else {
      headline = positive ? "生活環境調整後更穩定" : "家庭或生活環境有明顯變化";
      detail = positive ? "居住、照顧或日常安排的調整能逐步穩定下來，孩子的適應也會跟著變好。" : "居住、照顧者或家庭作息容易改變，孩子需要比平常更多時間熟悉新環境。";
    }
  } else if (stage.kind === "school-age") {
    if (["work", "career", "support", "stagnation", "steady"].includes(domain)) {
      headline = positive ? "學習表現與理解力有進步" : "課業與專注力比較吃力";
      detail = positive ? "新的學習方法、老師引導或固定練習容易看到進步，適合把優勢科目和興趣做出成果。" : "課業、規則或專注力壓力增加，重點是調整方法與節奏，不是單純要求孩子投入更多時間。";
    } else if (domain === "money") {
      headline = positive ? "學習資源與家庭支持增加" : "教育投入與家庭支出增加";
      detail = positive ? "家中較有機會提供課程、工具或環境支持，孩子能把資源轉成具體學習成果。" : "補習、才藝、設備或家庭安排的投入變多，要先分清真正需要與跟風支出。";
    } else if (domain === "relationship") {
      headline = positive ? "同儕互動更容易融入" : "同儕相處與情緒反應較敏感";
      detail = positive ? "在班級、團體或朋友之間較容易找到位置，合作與表達會比平常順。" : "容易在意同學評價、朋友變化或公平問題，需要練習把感受和界線說清楚。";
    } else {
      headline = positive ? "家庭與學校安排逐步穩定" : "家庭、學校或生活環境有調整";
      detail = positive ? "作息、班級或家庭分工調整後更順，穩定環境能直接幫助學習。" : "轉班、搬家、家庭責任或日常安排容易變動，要先照顧適應感，再要求表現。";
    }
  } else if (stage.kind === "teen") {
    if (["work", "career", "support", "stagnation", "steady"].includes(domain)) {
      headline = positive ? "升學與能力方向更清楚" : "課業壓力與方向選擇增加";
      detail = positive ? "考試、作品、技能或升學準備容易做出進步，越早集中一個主方向，成果越明顯。" : "考試、選科或未來方向容易反覆，先確認真正擅長與願意持續的領域，不宜只跟著別人的期待走。";
    } else if (domain === "money") {
      headline = positive ? "升學與能力培養資源增加" : "升學投入與消費壓力增加";
      detail = positive ? "家中較願意支持課程、證照、作品或升學準備，資源用在明確目標上最有效。" : "課程、設備、社交或升學費用增加，這一階段重點是建立實際金錢觀與選擇能力。";
    } else if (domain === "relationship") {
      headline = positive ? "同儕關係與自我表達更順" : "同儕關係與情緒界線需要整理";
      detail = positive ? "在朋友、社團或團體中更容易被看見，也較能找到理解自己的人。" : "容易因朋友評價、群體壓力或情緒反應影響狀態，需要分清自己的選擇與別人的期待。";
    } else {
      headline = positive ? "生活與升學安排逐步明朗" : "家庭、學校或未來安排有變動";
      detail = positive ? "家庭支持與個人方向更容易協調，適合把下一階段的學習計畫具體定下來。" : "搬遷、轉學、家庭期待或升學計畫容易調整，先把可控制的準備做好。";
    }
  } else {
    if (["work", "career"].includes(domain)) {
      headline = positive ? "生活角色與經驗價值被看見" : "生活責任與身心節奏需要重整";
      detail = positive ? "累積的經驗適合轉成顧問、傳承、興趣或更有自主性的安排，不必再用過度忙碌證明自己。" : "責任、作息與身體負荷容易互相牽動，重要事情要減量並保留休息與支援。";
    } else if (domain === "relationship") {
      headline = positive ? "家庭陪伴與關係支持增加" : "家庭分工與陪伴需要調整";
      detail = positive ? "家人、伴侶與生活圈較能互相支持，適合把重要安排提前說清楚。" : "家庭照顧、伴侶需求或生活節奏容易有落差，分工與醫療生活安排要提早討論。";
    } else {
      return item;
    }
  }
  return { ...item, headline, detail };
}

function annualCandidates(chart, structure, year) {
  const pillar = annualPillar(year);
  const annualStem = pillar[0];
  const annualBranch = pillar[1];
  const annualElement = STEM_META[annualStem][0];
  const branchElement = BRANCH_ELEMENT[annualBranch];
  const annualGod = tenGod(chart.dayMaster, annualStem);
  const branchGod = tenGod(chart.dayMaster, HIDDEN[annualBranch][0]);
  const luck = luckForYear(chart, year);
  const luckStemElement = luck ? STEM_META[luck.pillar[0]][0] : null;
  const luckBranchElement = luck ? BRANCH_ELEMENT[luck.pillar[1]] : null;
  const annualEffect = elementEffect(structure, annualElement) * 1.2 + elementEffect(structure, branchElement) * 1.45;
  const luckEffect = luck ? elementEffect(structure, luckStemElement) * 1.4 + elementEffect(structure, luckBranchElement) * 1.8 : 0;
  const candidates = [];
  const clashesLuckLu = Boolean(luck && CLASHES[annualBranch] === luck.pillar[1] && luck.pillar[1] === structure.luBranch);
  const clashesNatalLu = structure.luPositions.length > 0 && CLASHES[annualBranch] === structure.luBranch;
  const annualElements = [annualElement, branchElement];
  const luckElements = luck ? [luckStemElement, luckBranchElement] : [];
  const reinforcesLuck = Boolean(luck && annualElements.some((annual) => luckElements.some((major) => annual === major || GENERATES[annual] === major)));
  const amplifier = reinforcesLuck ? 1.5 : 0;
  const reinforcementEffect = reinforcesLuck ? direction(luckEffect, 0.1) * 1.2 : 0;
  const combinedEffect = annualEffect + luckEffect + reinforcementEffect;
  const disrupted = clashesLuckLu || clashesNatalLu;
  const tone = classifyYearTone(luckEffect, annualEffect, reinforcesLuck, disrupted);
  const positive = !disrupted && (annualEffect > 0.75 || (annualEffect >= -0.75 && combinedEffect > 0));

  const wealthGods = new Set(["偏財", "正財"]);
  const companionGods = new Set(["比肩", "劫財"]);
  const outputGods = new Set(["食神", "傷官"]);
  const officerGods = new Set(["七殺", "正官"]);
  const resourceGods = new Set(["偏印", "正印"]);

  if (wealthGods.has(annualGod) || wealthGods.has(branchGod)) {
    candidates.push(positive
      ? candidate("money", 6 + annualEffect + amplifier, true, "財運轉好，收入明顯增加", "財運轉好，事業創作、新專案或額外收入開始有成果，賺到的錢比前一年明顯多。")
      : candidate("money", 6 + Math.abs(annualEffect) + amplifier, false, "財運不好，錢留不下來", "這一年錢進得慢、出得快，支出和投入都增加，最後真正留在手上的錢不多。"));
    const isRelationshipStar = chart.input.gender === "male";
    if (isRelationshipStar) candidates.push(positive
      ? candidate("relationship", 4.8 + amplifier, true, "感情機會增加", "這一年認識對象、確認關係或把感情往前推進的機會明顯增加。")
      : candidate("relationship", 4.8 + Math.abs(annualEffect), false, "感情牽扯增多", "感情裡會談到現實條件、金錢或責任，關係壓力比甜蜜感更突出。"));
  }

  if (companionGods.has(annualGod) || companionGods.has(branchGod)) {
    const isAdverse = structure.strength === "strong" || annualEffect < 0;
    candidates.push(isAdverse
      ? candidate("money", 5.6 + Math.abs(annualEffect) + amplifier, false, "賺得到錢，但大部分留不住", "合作分帳、人情支出和同業競爭一起增加。不是賺不到錢，而是錢很難留在自己手上。")
      : candidate("work", 4 + annualEffect, true, "合作力量增加", "這一年靠團隊、朋友或同業資源推進事情，比單獨處理更快。"));
  }

  if (outputGods.has(annualGod) || outputGods.has(branchGod)) {
    candidates.push(positive
      ? candidate("work", 5.3 + annualEffect + amplifier, true, "事業成果變多", "作品、方案、專業表達或新專案更容易做出成績，並帶動後續收入。")
      : candidate("work", 4.7 + Math.abs(annualEffect), false, "付出多、成果慢", "事情做得不少，但反覆修改和溝通增加，成果兌現速度低於預期。"));
  }

  if (officerGods.has(annualGod) || officerGods.has(branchGod)) {
    const sevenKillingsLed = annualGod === "七殺";
    candidates.push(positive
      ? sevenKillingsLed
        ? candidate("career", 5.8 + annualEffect + amplifier, true, "事業迎來一次突破機會", "高難度任務、競爭或臨時挑戰會把你推到前面，扛住後能取得更大的決定權。")
        : candidate("career", 5.5 + annualEffect + amplifier, true, "職位或正式合作更容易確立", "工作責任和可見度上升，適合爭取職位、正式合約或更穩定的合作關係。")
      : sevenKillingsLed
        ? candidate("career", 6.5 + Math.abs(annualEffect) + amplifier, false, "工作會出現一段高壓硬仗", "突發任務、強硬期限與競爭同時增加，需要在很短時間內扛下結果，最怕責任加重卻沒有相應權限。")
        : candidate("career", 6 + Math.abs(annualEffect) + amplifier, false, "工作責任與制度壓力加重", "主管要求、流程、合約或固定責任變多，事情不一定突然爆發，但會持續佔住時間與精力。"));
  }

  if (resourceGods.has(annualGod) || resourceGods.has(branchGod)) {
    candidates.push(positive
      ? candidate("support", 4.5 + annualEffect, true, "學習與貴人運較好", "有人提供資源、方法或機會，進修、證照和長期準備能夠真正落地。")
      : candidate("stagnation", 4.8 + Math.abs(annualEffect), false, "事情推進變慢", "顧慮和準備工作增加，容易卡在流程、文件或反覆確認，行動速度下降。"));
  }

  const positions = ["family", "work", "relationship", "plans"];
  structure.branches.forEach((branch, index) => {
    if (CLASHES[annualBranch] === branch) {
      if (index === 0) candidates.push(candidate("family", 7, false, "家庭或居住安排有變化", "家中責任、居住環境或與長輩有關的安排需要重新處理。"));
      if (index === 1) candidates.push(candidate("work", 8, false, "工作出現明顯變動", "團隊、職位、工作內容或辦公環境發生調整，不會只是維持原狀。"));
      if (index === 2) candidates.push(candidate("relationship", 8.5, false, "感情關係有一次大變動", "這一年感情會有一次大的分合或重談：不穩定的關係容易結束，穩定關係也會把現實問題正面談開。"));
      if (index === 3) candidates.push(candidate("plans", 6.5, false, "原定計畫被重新安排", "未來規劃、副業、搬遷或子女相關安排出現臨時改變。"));
    }
    if (COMBINES[annualBranch] === branch) {
      if (index === 2) candidates.push(positive
        ? candidate("relationship", 7, true, "感情關係明顯靠近", "這一年更容易確認關係、談婚論嫁，或遇到願意穩定相處的人。")
        : candidate("relationship", 6, false, "感情關係變得黏著", "關係會加深，但現實責任和牽制也增加，處理不好會有進退兩難。"));
      if (index === 1) candidates.push(positive
        ? candidate("work", 5.5, true, "工作合作正式落地", "新的合作、客戶或職位安排得到確認，事情從討論進入執行。")
        : candidate("work", 5, false, "工作被合作關係牽制", "表面有合作機會，但條件、責任或資源分配限制較多。"));
    }
    if (HARMS[annualBranch] === branch) {
      const label = positions[index];
      if (label === "relationship") candidates.push(candidate("relationship", 5.8, false, "感情裡出現暗耗", "表面沒有大衝突，但信任、溝通或現實安排持續消耗關係。"));
      if (label === "work") candidates.push(candidate("work", 5.5, false, "工作推進受到暗中阻力", "溝通看似順利，執行時卻反覆受阻，需要防止責任不清。"));
    }
  });

  if (luck && CLASHES[annualBranch] === luck.pillar[1]) {
    const clashesLu = luck.pillar[1] === structure.luBranch;
    if (clashesLu) {
      candidates.push(candidate("money", 15, false, "財運明顯回落，容易破財", "這是明顯破財的一年。收入起伏大，大額支出多，投資或擴張最容易把錢虧掉。"));
      candidates.push(candidate("mobility", 8.5, false, "生活與工作變動很大", "工作地點、團隊、合作方式或居住環境出現明顯調整，整年較為奔波。"));
    } else {
      candidates.push(candidate("mobility", 7.5, false, "這一年變動幅度較大", "原本穩定的安排被打破，工作、環境或長期計畫需要重新選擇。"));
    }
  }

  if (clashesNatalLu) {
    candidates.push(candidate("money", 9.5, false, "財運出現明顯損耗", "原局的財富根基受到衝擊，容易出現收入下降、投資失誤或持續性支出。"));
  }

  const earthStorageClash = (annualBranch === "辰" && structure.branches.includes("戌"))
    || (annualBranch === "戌" && structure.branches.includes("辰"))
    || (annualBranch === "丑" && structure.branches.includes("未"))
    || (annualBranch === "未" && structure.branches.includes("丑"));
  if (earthStorageClash) {
    candidates.push(positive
      ? candidate("money", 7.2, true, "資金與資產被明顯調動", "這一年會處理一筆較大的錢、資產、專案投入或長期財務安排，結果整體有利。")
      : candidate("money", 7.4, false, "資金壓力明顯增加", "一筆較大的支出、投資或家庭財務安排被啟動，現金留存明顯減少。"));
  }

  if (STEM_COMBINES[annualStem] && structure.stems.includes(STEM_COMBINES[annualStem])) {
    if (wealthGods.has(annualGod)) candidates.push(candidate("money", 6.5, false, "有賺錢機會，但錢不容易落袋", "專案和合作談得不少，但條件多、分帳多、入帳慢，表面金額會比最後真正拿到的多。"));
    if ((chart.input.gender === "male" && wealthGods.has(annualGod)) || (chart.input.gender === "female" && officerGods.has(annualGod))) {
      candidates.push(candidate("relationship", 6.2, true, "感情關係被明顯引動", "這一年會把關係確定、現實條件和未來安排談得更具體。"));
    }
  }

  if (chart.input.gender === "female" && (officerGods.has(annualGod) || officerGods.has(branchGod))) {
    candidates.push(positive
      ? candidate("relationship", 5.5, true, "感情機會增加", "這一年更容易遇到明確對象、確定關係，伴侶也能帶來實際幫助。")
      : candidate("relationship", 5.5, false, "感情壓力增加", "關係裡控制、責任和現實壓力變重，不適合勉強維持表面穩定。"));
  }

  if (!candidates.length) {
    const fallbackPositive = combinedEffect >= 0;
    candidates.push(fallbackPositive
      ? candidate("steady", 3, true, "整體發展平穩", "這一年沒有特別大的破壞，按原有方向持續推進，成果以累積為主。")
      : candidate("steady", 3, false, "整體進展偏慢", "這一年主要是處理舊問題和控制消耗，不適合同時開啟太多新計畫。"));
  }

  const lifeStage = lifeStageForYear(chart, year);
  const unique = [];
  for (const item of candidates.map((entry) => ageAdjustedCandidate(entry, lifeStage)).sort((a, b) => b.score - a.score)) {
    if (!unique.some((existing) => existing.domain === item.domain && existing.headline === item.headline)) unique.push(item);
  }
  return { pillar, annualGod, branchGod, annualEffect, luckEffect, combinedEffect, luck, reinforcesLuck, disrupted, tone, age: lifeStage.age, lifeStage, candidates: unique };
}

function identitySafeText(text, domain, lifeStage) {
  if (lifeStage.isMinor) return text;
  if (/主管要求/.test(text)) {
    return "工作上的要求會比平常明顯。如果目前是上班族，可能表現在工作量、主管要求、流程或責任增加；如果自己接案或經營事業，則較可能表現在客戶、人員、成本或時程壓力增加。";
  }
  let safe = text
    .replace(/伴侶也能帶來實際幫助/g, "若已有固定對象，關係也較容易得到實際支持")
    .replace(/家人、伴侶與生活圈/g, "家人、固定關係與生活圈")
    .replace(/家庭照顧、伴侶需求/g, "家庭照顧、固定關係中的需求")
    .replace(/投資或擴張/g, "若有投資或擴張")
    .replace(/投資失誤/g, "若有投資，較容易出現判斷失誤")
    .replace(/關係界線/g, "合作與感情中的責任範圍");
  if (["work", "career"].includes(domain)) {
    safe = `如果目前是上班族，${safe.replace(/[。；;\s]+$/g, "")}；如果自己接案或經營事業，同樣的影響較可能出現在客戶、人員、成本或交付期限。`;
  }
  if (domain === "relationship") safe = safe.replace(/^(感情|關係)/, "若目前有感情對象，關係");
  return safe;
}

function publicYearReview(chart, structure, year) {
  const analysis = annualCandidates(chart, structure, year);
  const primary = analysis.candidates[0];
  const secondary = analysis.candidates.find((item) => item.domain !== primary.domain) || analysis.candidates[1];
  const contextByTone = {
    "sharp-turn": ["這不是普通的小波動，原本穩定的安排會在這一年被迫重整。", "這是整個十年裡轉折特別明顯的一年，事情通常不會照原計畫維持。"],
    accelerating: ["整體也在走強，前面累積的能力、人脈或資源會在這一年加快兌現。", "十年環境與當年機會同時加分，成果會比平常更集中地出現。"],
    advancing: ["這一年順著整體上升方向往前走，主動爭取通常比被動等待更容易見到結果。", "外部條件正在配合，原本推不動的事情會開始有明確進展。"],
    "supported-dip": ["當年雖然比較卡，但整個階段沒有轉壞；比較像短期回撤，不會把前面的累積全部推翻。", "這是上升階段裡的一次減速，問題集中在當年，不會一路拖成長期下滑。"],
    "temporary-relief": ["這一年會比前後幾年好過，能補回部分進度或收入，但還不是全面翻身。", "原本的壓力暫時鬆開，可以追回成果，但仍不適合一次把規模放太大。"],
    "compounded-pressure": ["原本的壓力在這一年被再次放大，工作、金錢與關係不能同時冒進。", "十年壓力與當年問題疊在一起，越想一次解決全部，消耗反而越大。"],
    pressure: ["這一年比同一階段的其他年份更吃力，先守住現金與已經穩定的關係。", "事情不是完全做不成，但每往前一步都要付出更多成本，宜先保留退路。"],
    supported: ["整體仍有支撐，當年的問題多半能處理完，不至於一路失控。", "十年環境沒有轉壞，當年只要抓住主線，結果仍能收回來。"],
    restrained: ["長期壓力仍在，當年即使有機會，也需要先看成本和承接能力。", "表面有新機會，實際仍受原有壓力限制，先求落袋比追求規模更重要。"],
    opening: ["這一年會打開一個新窗口，越早把方向收斂，越容易留下實際成果。", "外部開始出現可用機會，選一個最有把握的方向推進會更有效。"],
    slowing: ["這一年速度明顯放慢，舊問題與未完成事項會先回來要求處理。", "進度容易被既有責任拖住，先清掉積壓，後面才有空間重新啟動。"],
    transition: ["這一年重點在換方法、換順序，結果不一定立刻出現，但方向會開始改變。", "表面變化不大，實際上做事方式與資源配置正在重新排列。"],
  };
  const minorContextByTone = {
    "sharp-turn": "這一年家庭、學校或生活節奏的變化較明顯，先幫孩子建立可預期的日常安排。",
    accelerating: "整體環境與當年狀態同時加分，學習、表達或適應上的進步會更集中。",
    advancing: "這一年適合穩定培養一項能力，持續練習比臨時加壓更容易看到成果。",
    "supported-dip": "這只是成長階段中的短暫卡關，調整方法後仍能接回原本的進度。",
    "temporary-relief": "這一年比前後年份好適應，適合補回課業、作息或情緒上的穩定感。",
    "compounded-pressure": "家庭安排與孩子自身壓力同時增加，課業、同儕與作息不要一次全部加碼。",
    pressure: "這一年比較需要耐心與陪伴，先穩住睡眠、情緒和學習節奏，再要求表現。",
    supported: "整體仍有支援，只要家庭與學校做法一致，問題多半能慢慢處理好。",
    restrained: "外在要求較多，孩子需要清楚的小目標與固定回饋，不適合只用比較或責備推動。",
    opening: "這一年會出現新的學習或興趣入口，先讓孩子實際嘗試，再決定是否長期投入。",
    slowing: "這一年進度較慢，先把基礎、作息與未完成的學習問題補好。",
    transition: "這一年重點是適應新階段，家庭、學校與孩子之間需要重新找到合適節奏。",
  };
  const cleanDetail = (text, domain) => identitySafeText(text, domain, analysis.lifeStage).replace(/^這一年[，會]?/, "").replace(/^這是/, "這是");
  const domainOrder = ["money", "relationship", "work", "career", "family", "mobility", "plans", "support", "stagnation", "steady"];
  const contextOptions = analysis.lifeStage.isMinor ? [minorContextByTone[analysis.tone]] : contextByTone[analysis.tone];
  const context = contextOptions[(year + Math.max(0, domainOrder.indexOf(primary.domain)) * 2) % contextOptions.length];
  const details = secondary ? [`另外，${cleanDetail(secondary.detail, secondary.domain)}`] : [];
  const summary = `${cleanDetail(primary.detail, primary.domain)} ${context}`;
  return { year, pillar: analysis.pillar, age: analysis.age, lifeStage: analysis.lifeStage.label, headline: primary.headline, summary, details };
}

function buildFeatures(chart, structure) {
  const counts = countNatalGods(chart, structure);
  const companionCount = counts.比肩 + counts.劫財;
  const outputCount = counts.食神 + counts.傷官;
  const wealthCount = counts.偏財 + counts.正財;
  const officerCount = counts.七殺 + counts.正官;
  const resourceCount = counts.偏印 + counts.正印;
  const features = [];
  if (structure.isKuiGang) {
    features.push({
      category: "性格",
      title: "主見很強，不喜歡被人替你做決定",
      body: "你認定方向後很難被動搖，壓力越大反而越想把事情扛住。最明顯的優點是敢決定、敢負責；最容易吃虧的地方，是明知不合適也不願先退一步。",
    });
  } else if (structure.isJianLu) {
    features.push({ category: "性格", title: "自主性很強，習慣靠自己做出成績", body: "你不喜歡等別人安排，手上有決定權時表現最好。遇到能力相近的人容易互不相讓，合作前先把權責分清，反而能把競爭變成成果。" });
  } else if (structure.strength === "strong") {
    features.push({ category: "性格", title: "抗壓能力強，越忙越想自己掌握", body: "你遇到問題通常先處理，不太願意把主導權交出去。這讓你在關鍵時刻很可靠，但也容易默默接下本來不屬於你的責任。" });
  } else if (structure.strength === "weak") {
    features.push({ category: "性格", title: "看人和環境很快，但狀態容易受周圍影響", body: "你不是沒有主見，而是會先確認局勢與他人的反應。待在資源清楚、有人互補的環境裡進步很快；長期被催逼或缺少支援時，效率會明顯下降。" });
  } else {
    features.push({ category: "性格", title: "能進能退，做決定前會先看現實條件", body: "你不容易只憑一時情緒押下去，會先看資源、風險和後果。方向確認後執行很穩，但條件一直變動時，也會反覆衡量比較久。" });
  }

  if (structure.thickResource) {
    features.push({ category: "做事", title: "想得很完整，但常在準備階段停太久", body: "你擅長吸收資料、找方法、補漏洞，複雜事情交給你通常比較放心。真正的卡點不是能力不足，而是想把每個細節都確認後才出手，容易錯過第一個時機。" });
  } else if (["辰", "午", "酉", "亥"].some((branch) => structure.branches.filter((item) => item === branch).length >= 2)) {
    features.push({ category: "做事", title: "腦中會反覆推演，容易自己跟自己較勁", body: "你對做過的決定會一再檢查，表面看起來很冷靜，心裡其實已經演練很多遍。這讓你不容易犯低級錯誤，但重要事情最好設定停止修改的時間。" });
  } else if (outputCount >= 3) {
    features.push({ category: "做事", title: "有自己的方法，討厭照本宣科", body: "你擅長把別人沒說清楚的事重新整理，再用自己的方式做出來。規則太死時會失去耐心，但只要目標明確，你的解題速度通常比按流程慢慢走更快。" });
  } else if (structure.strength === "strong") {
    features.push({ category: "做事", title: "一旦答應就會做到，卻不太會及時喊停", body: "你把承諾看得重，遇到問題會先補位而不是先解釋。事情拖久後容易變成一個人硬撐，所以開始前先定範圍，比事後補救更重要。" });
  } else {
    features.push({ category: "做事", title: "先確認安全感與資源，之後才會全力投入", body: "你不是慢，而是不喜歡在條件不清楚時盲目衝。前期若把人、錢和期限確認好，後面的持續力會比臨時起意更強。" });
  }

  if (outputCount >= Math.max(officerCount, resourceCount) && outputCount >= 3) {
    features.push({ category: "工作", title: "工作要能做出成果，不適合長期只守流程", body: "你最能發揮的地方，是把想法變成作品、方案、內容或可以交付的服務。若每天只有重複執行、沒有改善空間，做久後會明顯失去動力。" });
  } else if (officerCount >= 3 && structure.strength !== "weak") {
    features.push({ category: "工作", title: "能扛責任，也容易被放到要求高的位置", body: "你在有標準、有難度、需要負責結果的工作裡更容易被看見。真正要注意的是責任增加時，權限與回報也要同步增加，否則會只剩下壓力。" });
  } else if (resourceCount >= 3) {
    features.push({ category: "工作", title: "適合處理複雜資訊，靠專業深度建立位置", body: "研究、顧問、規劃、管理或需要長期累積的工作更能發揮你的長處。你不是靠搶快取勝，而是靠把別人理不清的問題整理出可靠答案。" });
  } else if (structure.strength === "strong") {
    features.push({ category: "工作", title: "適合負責結果，不適合有責無權", body: "目標清楚、能主導執行時，你的效率和承擔力會被看見。若職位沒有決定權，卻要承擔全部後果，做得越久消耗越大。" });
  } else {
    features.push({ category: "工作", title: "選對團隊比單靠意志更重要", body: "制度、資源和合作對你的結果影響很大。有人補上你不擅長的部分後，發展速度會明顯提升；若所有責任都自己扛，能力反而容易被消耗掉。" });
  }

  if (structure.strength === "weak" && wealthCount >= 3) {
    features.push({ category: "金錢", title: "賺錢機會會來，但規模太大反而變成壓力", body: "你容易看到可以做大的機會，真正決定最後能不能留下錢的，是現金流、團隊與交付能力。先接得住再放大，比一開始追求大金額更有利。" });
  } else if (companionCount >= 3 && structure.strength === "strong") {
    features.push({ category: "金錢", title: "錢最容易耗在合作分帳、人情與重複投入", body: "你有把收入做起來的能力，但最後留多少，常被合作條件和周圍的人影響。出資、分工、分帳先寫清楚，會比事後靠關係協調更能守住成果。" });
  } else if (wealthCount >= 3) {
    features.push({ category: "金錢", title: "對市場和賺錢機會敏感，收入不只靠固定薪水", body: "業務、專案、副業或一次性的收入機會較容易被你看見。方向做對時進帳會很有感，但同時做太多，收入也容易跟著分散。" });
  } else if (wealthCount < 1) {
    features.push({ category: "金錢", title: "先把專業做出名聲，錢才會跟著進來", body: "你的收入不是靠短期追價或到處找機會堆出來的。把一項能力做深、讓別人願意指名找你，會比頻繁換方向更容易累積。" });
  } else {
    features.push({ category: "金錢", title: "收入與實際成果綁得很緊", body: registryCopy('results_to_income_conversion',{resultsToIncome:true})+"方向分散或只停在準備階段時，進帳就會明顯變慢。" });
  }

  const spouseGod = tenGod(chart.dayMaster, HIDDEN[chart.dayPillar[1]][0]);
  const spouseBranch = chart.dayPillar[1];
  const otherBranches = structure.branches.filter((_, index) => index !== 2);
  if (otherBranches.some((branch) => CLASHES[spouseBranch] === branch)) {
    features.push({ category: "感情", title: "感情裡最大的課題，是生活節奏和決定權", body: "你不是沒有感情，而是關係一進入現實生活，時間、距離、工作安排或誰做決定就容易需要重談。把問題拖著不說，比直接談清楚更傷關係。" });
  } else if (otherBranches.some((branch) => COMBINES[spouseBranch] === branch)) {
    features.push({ category: "感情", title: "一投入就會把對方放進生活規劃", body: "你不太喜歡只談感覺，確認關係後會自然考慮住哪裡、怎麼分工、未來怎麼走。優點是願意承擔，缺點是容易為了維持關係讓步過多。" });
  } else if (["七殺", "正官"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情裡容易遇到強勢、有要求的對象", body: "你會被能力強、行動明確的人吸引，但關係穩定後，誰做決定、誰承擔責任會成為重點。界限不清時，壓力感會越來越明顯。" });
  } else if (["偏印", "正印"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情表達偏實際，重視可靠和照顧", body: "你不會只靠浪漫判斷關係，更看重對方能不能理解你、處理現實問題。心裡在意時會主動承擔，但不一定經常說出來。" });
  } else if (["偏財", "正財"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情和現實生活結合得很緊", body: "你確認關係時會直接考慮生活安排、經濟和未來規劃。對方是否願意一起建設生活，比一時的情緒更重要。" });
  } else {
    features.push({ category: "感情", title: "感情需要清楚溝通，最怕長期猜測", body: "你在關係裡重視真實反應和行動一致。話沒有說明白時容易各自堅持，越早講清需求，關係越穩定。" });
  }

  return features.slice(0, 5).map(({ category, title, body }) => ({ category, title, body }));
}

function buildFeaturesForYear(chart, structure, year) {
  const stage = lifeStageForYear(chart, year);
  if (!stage.isMinor) return buildFeatures(chart, structure);
  const base = buildFeatures(chart, structure);
  const counts = countNatalGods(chart, structure);
  const outputCount = counts.食神 + counts.傷官;
  const resourceCount = counts.偏印 + counts.正印;
  const officerCount = counts.七殺 + counts.正官;
  const personality = base.find((item) => item.category === "性格") || base[0];
  const method = base.find((item) => item.category === "做事") || base[1];
  const learning = resourceCount >= Math.max(outputCount, officerCount)
    ? { title: "先理解再練習，靠整理與方法學得更穩", body: stage.kind === "early-childhood" ? "對熟悉的語言、步驟與生活規律反應較好。照顧者用固定方式示範，比一直更換方法更容易建立能力。" : "理解原理、整理重點與反覆複習是主要優勢。若一直收集資料卻沒有練習和輸出，反而容易覺得自己還沒準備好。" }
    : outputCount >= officerCount
      ? { title: "透過表達、作品與實作，學習效果最好", body: stage.kind === "early-childhood" ? "用遊戲、圖像、動作和口語互動，比只要求安靜聽從更能帶出反應。" : "把內容說出來、做成作品或實際操作時，理解速度會明顯提升；只有背誦而缺少運用，容易失去興趣。" }
      : { title: "目標和規則清楚時，學習表現最穩", body: stage.kind === "early-childhood" ? "清楚而一致的生活規則能增加安全感，但要求太急時容易先出現情緒反應。" : "有明確期限、範圍與回饋時比較能持續投入；標準一直改變或只剩責備，會讓壓力蓋過原本能力。" };
  const family = structure.strength === "weak"
    ? { title: "對家庭氣氛很敏感，穩定陪伴直接影響狀態", body: "照顧者的情緒、說話方式與家庭節奏會被快速感受到。要求之前先給清楚支持與可預期安排，孩子比較能把能力穩定表現出來。" }
    : { title: "越被尊重自主性，越願意主動配合", body: "有自己的想法，不喜歡所有事情都被替代決定。家長可以給兩個可接受的選項，既保留界線，也讓孩子練習負責。" };
  const peers = structure.strength === "strong"
    ? { title: "同儕相處有主見，需要練習輪流與協商", body: "在團體中容易很快提出自己的做法。這是帶領能力的起點，但也要練習聽完別人、輪流決定，才不會因太直接影響友誼。" }
    : { title: "很在意同儕反應，需要建立自己的判斷", body: "容易先觀察別人的態度再決定怎麼做。穩定的自我肯定與清楚界線，能減少被朋友情緒或群體壓力帶著走。" };
  return [
    { category: "性格", title: personality.title, body: personality.body },
    { category: "做事", title: method.title, body: method.body },
    { category: stage.kind === "early-childhood" ? "成長" : "學習", ...learning },
    { category: "家庭", ...family },
    { category: "同儕", ...peers },
  ];
}

function youngerLuckSummary(cycle, stemGod, effect, stage, flags) {
  const positiveThemes = {
    比肩: "自主性與動手完成事情的能力變強，適合建立固定習慣並練習為自己的選擇負責。",
    劫財: "同儕互動、團隊活動與競爭感增加，能在合作中學會表達與分工。",
    食神: "學習、興趣、作品與表達較容易穩定累積，越常實作越能看見進步。",
    傷官: "想法與表達變得活躍，適合用創作、實驗或不同方法找到真正擅長的方向。",
    偏財: "家庭較願意投入學習、活動與能力培養，孩子也更重視實際成果。",
    正財: "生活規律、學習資源與家庭安排較容易穩定，適合把基礎一步一步做好。",
    七殺: "目標、競賽與挑戰增加，適度的難度能帶出抗壓與解題能力。",
    正官: "規則、考試與責任感變得重要，在標準清楚的環境裡更容易取得肯定。",
    偏印: "觀察、研究與獨特興趣更突出，適合深入培養一項真正有熱情的能力。",
    正印: "老師、家人、方法與學習資源較能提供支持，穩定累積會比搶快更有利。",
  };
  const pressureThemes = {
    比肩: "主見變強，也更不喜歡被指揮；若每件事都硬碰硬，家庭和同儕摩擦會增加。",
    劫財: "同儕比較、朋友影響與競爭感增加，需要練習界線，不要為了融入而勉強自己。",
    食神: "興趣不少但進度容易放慢，需要固定完成一件作品或任務，避免只停在想做。",
    傷官: "對規則和低效率更不耐，說話太直接時容易和老師、家人或同儕發生摩擦。",
    偏財: "課程、活動、設備或社交投入增加，家庭要先分清真正需要與短期跟風。",
    正財: "作息、課業與家庭要求變多，孩子容易把責任都悶在心裡，需要保留喘息空間。",
    七殺: "考試、競賽或外在要求偏強，長期只靠催促會放大焦慮與反抗。",
    正官: "規則與成績壓力增加，若標準太僵硬，容易只怕犯錯而不敢嘗試。",
    偏印: "容易鑽進自己的想法或反覆換方法，需要有人協助把興趣轉成具體成果。",
    正印: "準備、補習與顧慮變多，容易一直吸收卻沒有練習與輸出。",
  };
  const theme = effect >= 0 ? positiveThemes[stemGod] : pressureThemes[stemGod];
  if (stage.kind === "coming-of-age") {
    return `${theme} 這一步大運橫跨未成年與成年：前半先看升學、能力、家庭與同儕；滿二十歲後，才逐步轉入工作、收入與成人關係，不把整個十年都用成人主題概括。`;
  }
  let summary = `${stage.label}以學習、家庭、同儕與成長環境為主。${theme}`;
  if (flags.clashesRelationship) summary += " 情緒安全感、同儕互動或與家人的相處方式會有一次較明顯調整。";
  else if (flags.clashesWork) summary += " 班級、學校、學習方法或主要生活節奏較難一直維持原狀。";
  else if (flags.clashesNatalLu) summary += " 家庭在教育、照顧或生活安排上的投入與壓力會比較明顯。";
  return summary;
}

function buildLuckOutlooks(chart, structure) {
  return chart.majorLuckCycles.map((cycle) => {
    const stemElement = STEM_META[cycle.pillar[0]][0];
    const branchElement = BRANCH_ELEMENT[cycle.pillar[1]];
    const effect = elementEffect(structure, stemElement) + elementEffect(structure, branchElement) * 1.3;
    const clashesNatalLu = CLASHES[cycle.pillar[1]] === structure.luBranch && structure.luPositions.length > 0;
    const stemGod = tenGod(chart.dayMaster, cycle.pillar[0]);
    const dayBranch = chart.dayPillar[1];
    const monthBranch = chart.monthPillar[1];
    const clashesRelationship = CLASHES[cycle.pillar[1]] === dayBranch;
    const clashesWork = CLASHES[cycle.pillar[1]] === monthBranch;
    const combinesRelationship = COMBINES[cycle.pillar[1]] === dayBranch;
    const isTransitionBranch = ["丑", "辰", "未", "戌"].includes(cycle.pillar[1]);
    const lifeStage = lifeStageForLuckCycle(cycle);
    if (lifeStage.isMinor || lifeStage.kind === "coming-of-age") {
      return {
        index: cycle.index,
        pillar: cycle.pillar,
        summary: youngerLuckSummary(cycle, stemGod, effect, lifeStage, { clashesNatalLu, clashesRelationship, clashesWork }),
      };
    }
    const positiveThemes = {
      比肩: "自主性和執行力變強，適合自己掌握核心決定，靠個人能力做出位置。",
      劫財: "同業、人脈與合作機會增加，能借力做大，但分工與分配必須先說清楚。",
      食神: "穩定產出、技術與服務品質更容易被看見，適合把專業做成可長期累積的成果。",
      傷官: "新做法、表達與創意更突出，適合打破舊流程、推出不同於以往的方案。",
      偏財: "市場、業務與額外收入機會增加，做對方向時進帳速度會比固定收入更有感。",
      正財: "固定客戶、穩定收入與可持續的財務安排更容易建立，適合把基本盤做厚。",
      七殺: "挑戰與難度提高，但也能藉由高壓任務證明能力、取得更大的決定權。",
      正官: "職位、制度與正式合作更容易確立，責任增加的同時也有機會建立名聲。",
      偏印: "專門知識、非典型方法與深入研究開始形成辨識度，適合走出自己的專業路線。",
      正印: "資格、資源、方法與長期準備開始派上用場，靠穩定累積比搶快更有利。",
    };
    const negativeThemes = {
      比肩: "凡事想自己來，容易同時扛下太多責任；忙得很多，真正留下的成果卻有限。",
      劫財: "同業競爭、合作分帳與人情支出變多，最容易出現做得多、最後留下不多。",
      食神: "產出不少，但節奏容易變慢，成果與收入之間會隔著較長的等待期。",
      傷官: "想法與意見變多，反覆修改、溝通摩擦和對制度的不耐也會一起增加。",
      偏財: "機會看起來很多，但投入、應酬與追逐市場的成本更高，賺到的未必能留下。",
      正財: "固定支出與現實責任增加，收入雖然維持，能自由運用的錢卻變少。",
      七殺: "期限、競爭與硬性要求一起加重，容易長期處在被催促、被迫扛責任的狀態。",
      正官: "制度、主管或現實規範帶來限制，責任提高卻未必立刻得到相等回報。",
      偏印: "容易鑽進細節或改走冷門方向，準備很多，對外落地和被市場理解卻比較慢。",
      正印: "流程、顧慮與準備工作變多，事情容易停在反覆確認，真正落地的速度下降。",
    };
    const theme = effect >= 0 ? positiveThemes[stemGod] : negativeThemes[stemGod];
    let summary;
    if (clashesNatalLu) {
      summary = "這十年的財務消耗明顯，容易經歷收入回落、投資失誤或資產持續減少，不適合高風險擴張。";
    } else if (clashesRelationship) {
      summary = `${theme} 感情、合作或居住安排會出現一次明顯重整，穩定與否取決於現實條件能不能談清楚。`;
    } else if (clashesWork) {
      summary = `${theme} 工作內容、團隊或發展方向不會一直維持原狀，這一步運中通常要經歷一次換位或轉向。`;
    } else if (combinesRelationship) {
      summary = `${theme} 關係與現實生活會綁得更緊，容易確認合作、同居、婚姻或共同財務安排。`;
    } else if (effect >= 2.5) {
      summary = `${theme} 整體屬於能主動累積成果的十年，越早集中方向，越容易把優勢留下來。`;
    } else if (effect <= -2.5) {
      summary = `${theme} 這十年先守住現金、健康與關係界線，比同時擴大多個目標更重要。`;
    } else {
      summary = effect >= 0
        ? `${theme} 整體不是突然暴起，而是靠方向收斂後逐步見到成果。`
        : `${theme} 整體有機會也有消耗，不能只看表面忙碌，要看最後是否真的留下錢與位置。`;
    }
    if (isTransitionBranch && !clashesNatalLu) summary += " 前半段延續原有主題，後半段會逐漸轉向下一個十年。";
    return { index: cycle.index, pillar: cycle.pillar, summary };
  });
}

const YEAR_DOMAIN_LABEL = {
  money: "財務",
  relationship: "感情與關係",
  work: "工作",
  career: "工作責任",
  family: "家庭",
  mobility: "環境變動",
  plans: "原定計畫",
  support: "學習與支援",
  stagnation: "進度與準備",
  steady: "穩定累積",
};

const YEAR_TONE_SUMMARY = {
  "sharp-turn": "今年是目前大運中變動特別明顯的一年，原本穩定的安排較容易被重新調整。",
  accelerating: "目前大運與今年流年同時加分，前面累積的成果較容易在今年集中出現。",
  advancing: "今年順著目前大運往前走，主動推進重要事情比被動等待更容易看到結果。",
  "supported-dip": "目前大運仍有支撐，但今年會短暫減速；問題集中在當年，不代表整個階段轉壞。",
  "temporary-relief": "今年比同一大運的前後年份好過，適合補回進度，但還不是全面翻轉。",
  "compounded-pressure": "目前大運的壓力在今年被再次放大，重要事情不適合同時冒進。",
  pressure: "今年比同一大運的其他年份更吃力，先守住已經穩定的部分，再處理新的選擇。",
  supported: "目前大運仍有支撐，今年即使遇到問題，多半仍有處理與收回成果的空間。",
  restrained: "目前大運的限制還在，今年即使出現機會，也要先看成本與承接能力。",
  opening: "今年會打開一個新窗口，方向越集中，越容易留下實際成果。",
  slowing: "今年先處理舊問題與未完成事項，整體進度會比預期慢。",
  transition: "今年重點是換方法與重新排序，結果未必立刻出現，但方向會開始改變。",
};

function currentYearThemes(analysis) {
  const selected = [];
  for (const item of analysis.candidates) {
    if (selected.some((entry) => entry.domain === item.domain)) continue;
    const minorLabel = {
      money: analysis.lifeStage.kind === "early-childhood" ? "家庭照顧與資源" : "學習資源與家庭投入",
      relationship: analysis.lifeStage.kind === "early-childhood" ? "情緒安全感" : "同儕與情緒",
      work: analysis.lifeStage.primaryLabel,
      career: analysis.lifeStage.primaryLabel,
      family: "家庭與生活安排",
      mobility: "學校、居住與適應",
      plans: analysis.lifeStage.kind === "teen" ? "升學與方向" : "成長與生活節奏",
      support: analysis.lifeStage.primaryLabel,
      stagnation: analysis.lifeStage.primaryLabel,
      steady: "作息與穩定累積",
    };
    selected.push({
      id: `CURRENT-${analysis.pillar}-${item.domain}`,
      domain: item.domain,
      label: analysis.lifeStage.isMinor ? (minorLabel[item.domain] || analysis.lifeStage.primaryLabel) : (YEAR_DOMAIN_LABEL[item.domain] || "今年重點"),
      title: item.headline,
      summary: identitySafeText(item.detail, item.domain, analysis.lifeStage),
      positive: item.positive,
    });
    if (selected.length === 2) break;
  }
  return selected;
}

function buildCurrentYear(chart, structure, year) {
  const analysis = annualCandidates(chart, structure, year);
  return {
    year,
    pillar: analysis.pillar,
    age: analysis.age,
    lifeStage: analysis.lifeStage.label,
    overall: YEAR_TONE_SUMMARY[analysis.tone] || YEAR_TONE_SUMMARY.transition,
    themes: currentYearThemes(analysis),
  };
}

function paidChapter(number, title, lead, sections) {
  return { number, title, lead, sections: sections.filter((section) => section?.heading && (section?.body || section?.bullets?.length)) };
}

function strengthLanguage(structure) {
  if (structure.strength === "strong") return "日主有根、有支援，承擔力與主導性都比較強";
  if (structure.strength === "weak") return "日主容易受到環境與責任牽動，選對資源與合作方式非常重要";
  return "日主力量相對平衡，真正的差異會落在五行能不能順暢流通";
}

function dominantLanguage(structure) {
  const dominant = ELEMENT_LABEL[structure.dominantElement];
  if (structure.thickResource) return `命局的${dominant}氣偏重，思考、準備與承擔會比一般人多。發展要點不是繼續堆積，而是把專業、作品與收入路徑真正推出去。`;
  return `全盤以${dominant}的力量最突出。後續判斷不是只看某一個字，而是看這股力量能否被引導成工作成果、收入與穩定關係。`;
}

function moneyMode(chart, structure) {
  const gods = [
    ...structure.stems.filter((_, index) => index !== 2).map((stem) => tenGod(chart.dayMaster, stem)),
    ...structure.branches.flatMap((branch) => HIDDEN[branch].map((stem) => tenGod(chart.dayMaster, stem))),
  ];
  const wealthCount = gods.filter((god) => ["偏財", "正財"].includes(god)).length;
  const companionCount = gods.filter((god) => ["比肩", "劫財"].includes(god)).length;
  if (wealthCount === 0) {
    return "命局不是靠明顯財星直接堆收入的類型，不代表沒有錢。更適合先把專業、作品、名聲或事業位置做起來，再把成果轉成收入。";
  }
  if (structure.strength === "weak" && wealthCount >= 3) {
    return "賺錢機會不算少，但承接規模比找到機會更重要。大案子需要團隊、現金流與清楚分工，否則收入越大，壓力也會一起放大。";
  }
  if (structure.strength === "strong" && companionCount >= 3) {
    return "你有能力把收入做大，但合夥、分帳、人情支出與同業競爭會直接影響最後留存。合作必須先寫清權責與分配，不能只靠關係。";
  }
  return "收入與實際成果連動明顯。方向做對時，專案、業務或額外收入會比固定薪資更有感；方向分散時，錢也容易跟著分散。";
}

function relationshipLanguage(chart, structure) {
  const dayBranch = chart.dayPillar[1];
  const spouseGod = tenGod(chart.dayMaster, HIDDEN[dayBranch][0]);
  const otherBranches = structure.branches.filter((_, index) => index !== 2);
  const hasClash = otherBranches.some((branch) => CLASHES[dayBranch] === branch);
  const hasCombine = otherBranches.some((branch) => COMBINES[dayBranch] === branch);
  let interaction = "夫妻宮在原局沒有被明顯沖動，關係通常不是突然翻轉，而是由長期溝通與現實安排決定。";
  if (hasClash) interaction = "夫妻宮在原局受到沖動，感情中的變化、距離、作息或誰做決定會成為明顯課題。越早把界線與生活安排說清楚，越能避免反覆。";
  else if (hasCombine) interaction = "夫妻宮在原局有相合，容易把關係與生活綁得很緊。好處是願意一起承擔，風險是為了維持關係而忽略自己的真實需求。";
  const style = ["七殺", "正官"].includes(spouseGod)
    ? "你容易被能力強、做事明確的人吸引，但關係穩定後，控制感、責任與決策權必須講清楚。"
    : ["偏印", "正印"].includes(spouseGod)
      ? "你重視可靠、理解與實際照顧，表達感情比較務實；心裡在意時會主動承擔，但不一定常把情緒說出口。"
      : ["偏財", "正財"].includes(spouseGod)
        ? "你確認關係時會直接考慮生活、經濟與未來規劃，對方是否願意一起建設生活，比短期浪漫更重要。"
        : "你在感情裡重視真實反應與行動一致，最不適合長期猜測或把重要問題拖著不談。";
  return { style, interaction };
}

const DAY_MASTER_PROFILE = {
  甲: "像向上生長的大樹，重視方向、原則與長期累積；認定值得做的事，便會希望一路做出規模。",
  乙: "像有韌性的藤木，觀察細、懂得借力，也很在意關係與環境是否能讓自己持續成長。",
  丙: "像太陽一樣直接而有感染力，重視坦白、效率與被看見；有目標時能帶動身邊的人。",
  丁: "像燈火一樣細緻敏銳，能看見別人忽略的情緒與細節；真正投入後，專注力比外表更強。",
  戊: "像高山厚土，重承諾、能扛責任，也習慣先把局面穩住；一旦承擔太多，便不容易主動喊停。",
  己: "像田園沃土，務實、細心、擅長整合資源；你在乎事情能否落地，而不是只停留在漂亮說法。",
  庚: "像需要鍛鍊成器的金，重原則、效率與實際結果；判斷一旦形成，行動直接，也不喜歡反覆拖延。",
  辛: "像精鍊珠玉，審美與標準感強，能快速辨別品質；對自己和重要的人都容易有較高要求。",
  壬: "像江海之水，視野大、反應快，能在變化中找路；越有空間與流動性，越能展現整合能力。",
  癸: "像雨露細水，直覺敏銳、善於觀察細微變化；表面平靜，心裡其實會反覆推演各種可能。",
};

const ELEMENT_LIFESTYLE = {
  wood: { colors: "青綠、墨綠、藍綠", direction: "東方與東南方", people: "願意成長、講方法、能把構想化為計畫的人" },
  fire: { colors: "紅、紫、暖橘", direction: "南方", people: "行動快、有表達力、能帶動曝光與執行的人" },
  earth: { colors: "米色、茶色、暖黃", direction: "中央、西南與東北", people: "務實穩定、重承諾、能守住流程與資源的人" },
  metal: { colors: "白、銀、灰", direction: "西方與西北方", people: "重品質、講規則、敢於做決斷與收斂焦點的人" },
  water: { colors: "深藍、黑、靛色", direction: "北方", people: "資訊流通快、視野靈活、懂市場與溝通的人" },
};

const ELEMENT_NUMBERS = {
  water: ["1", "6"],
  wood: ["3", "8"],
  metal: ["4", "9"],
  fire: ["2", "7"],
};

function usefulElementReading(structure) {
  const primary = structure.favorable[0];
  const secondary = structure.favorable.find((element) => element !== primary) || primary;
  const avoid = structure.adverse[0];
  let reason;
  if (structure.thickResource) {
    reason = `${ELEMENT_LABEL[structure.resourceElement]}氣堆得太厚，第一步要用${ELEMENT_LABEL[primary]}把停滯的力量疏開，再以${ELEMENT_LABEL[secondary]}讓能力向外流動、形成作品與收入。`;
  } else if (structure.strength === "strong") {
    reason = `日主力量足，重點不在繼續補強，而在用${ELEMENT_LABEL[primary]}與${ELEMENT_LABEL[secondary]}把能量導向表達、成果與財富。`;
  } else if (structure.strength === "weak") {
    reason = `日主承接壓力的能力較受環境影響，先用${ELEMENT_LABEL[primary]}補足底盤，再以${ELEMENT_LABEL[secondary]}穩住自身，做事才不會越做越耗。`;
  } else {
    reason = `全盤力量不算偏枯，真正關鍵是用${ELEMENT_LABEL[primary]}打開流通，再以${ELEMENT_LABEL[secondary]}讓成果穩定落地。`;
  }
  if (structure.isMetalKuiGang && avoid === "fire") reason += " 金魁罡遇火官殺過重時，容易把果斷變成壓力與硬碰硬，因此火是最需要節制的力量。";
  return { primary, secondary, avoid, reason };
}

function structureReading(chart, structure) {
  const monthBranch = chart.monthPillar[1];
  const monthElement = BRANCH_ELEMENT[monthBranch];
  const monthText = `生於${monthBranch}月，月令以${ELEMENT_LABEL[monthElement]}氣主事，月令主氣落在${structure.monthMainGod}；這是判斷全盤強弱與人生發力方式的中心，不以單一字論吉凶。`;
  if (structure.isJianLu) return `${monthText} 日主臨月令祿地，屬建祿格的核心條件：自主性、承擔力與競爭心突出，適合掌握主導權，但合作與分配必須先立規則。`;
  if (structure.isKuiGang) return `${monthText} 日柱${chart.dayPillar}帶魁罡結構，決斷、抗壓與不服輸是天賦；力量用對時能扛大事，用錯時則容易過度堅持，因此方向比用力更重要。`;
  return `${monthText} 此盤不靠單一特殊格局取勝，而是靠月令、透干、通根與五行流通共同成立。`;
}

function careerWealthReading(chart, structure) {
  const strong = structure.strength === "strong";
  const work = strong
    ? "你更適合對結果負責的職位、專業服務、專案主導或可累積個人品牌的工作。長期只有責任、沒有決策權的環境，會消耗你的優勢。"
    : "現階段比起一開始就獨自承擔全部風險，更適合制度清楚的工作、專業職或有資源支援的團隊；先把可複製的能力做穩，再談擴張。";
  const business = strong
    ? "可以創業或發展副業，但應先用小規模產品／服務驗證市場，再擴大投入；適合自己掌握核心決策，不適合只憑交情做五五合夥。"
    : "創業不是不能做，而是必須先有穩定現金流、互補團隊與明確客源。若三項尚未齊備，先上班累積資源，會比直接重押更有利。";
  const partnership = "任何合夥都要先寫清楚出資、分工、分帳、客戶歸屬與退出方式。關係再好，也不能用口頭承諾代替制度。";
  return { work, business, partnership, money: moneyMode(chart, structure) };
}

function spouseStarReading(chart, structure) {
  const starElements = chart.input.gender === "male"
    ? [structure.wealthElement]
    : [structure.officerElement];
  const starLabel = chart.input.gender === "male" ? "財星" : "官殺星";
  const visible = structure.stems.some((stem, index) => index !== 2 && starElements.includes(STEM_META[stem][0]));
  return `${chart.input.gender === "male" ? "男命以財星觀察伴侶緣" : "女命以官殺星觀察伴侶緣"}。${starLabel}${visible ? "有透出，感情與現實選擇較容易成為人生明顯主題" : "藏於地支，通常先觀察、確認安全感與現實條件，才會真正投入"}。`;
}

function starBranch(reference, kind) {
  const groups = [
    { members: "申子辰", travel: "寅", canopy: "辰" },
    { members: "寅午戌", travel: "申", canopy: "戌" },
    { members: "巳酉丑", travel: "亥", canopy: "丑" },
    { members: "亥卯未", travel: "巳", canopy: "未" },
  ];
  const group = groups.find((item) => item.members.includes(reference));
  return kind === "travel" ? group?.travel : group?.canopy;
}

function voidBranches(dayPillar) {
  const stems = "甲乙丙丁戊己庚辛壬癸";
  const branches = "子丑寅卯辰巳午未申酉戌亥";
  const index = Array.from({ length: 60 }, (_, i) => `${stems[i % 10]}${branches[i % 12]}`).indexOf(dayPillar);
  return [["戌", "亥"], ["申", "酉"], ["午", "未"], ["辰", "巳"], ["寅", "卯"], ["子", "丑"]][Math.max(0, Math.floor(index / 10))];
}

function shenShaReading(chart, structure) {
  const references = [chart.yearPillar[1], chart.dayPillar[1]];
  const natalBranches = structure.branches;
  const readings = [];
  const travel = [...new Set(references.map((branch) => starBranch(branch, "travel")))].find((branch) => natalBranches.includes(branch));
  if (travel) {
    const effect = elementEffect(structure, BRANCH_ELEMENT[travel]);
    readings.push({
      heading: `驛馬在${travel}`,
      body: effect >= 0
        ? "驛馬落在能幫助全盤流通的位置，越接觸外地、市場、跨領域、旅行或移動型工作，越容易打開機會；與其困在原地反覆想，不如用實際移動換資訊。"
        : "命帶驛馬，但它不是單純的『越動越好』。移動前要先確認資源、現金流與落點，否則容易忙於奔波卻沒有把成果留下。",
    });
  }
  const canopy = [...new Set(references.map((branch) => starBranch(branch, "canopy")))].find((branch) => natalBranches.includes(branch));
  if (canopy) {
    const effect = elementEffect(structure, BRANCH_ELEMENT[canopy]);
    readings.push({
      heading: `華蓋在${canopy}`,
      body: effect >= 0
        ? "華蓋讓你對命理、宗教、藝術、研究或需要獨立思考的領域更有感受力。保留安靜鑽研的時間，反而能形成別人難以取代的專業。"
        : "華蓋會加深獨處與鑽研傾向；有深度是優勢，但要避免把標準拉得太高而與人疏離。固定把研究成果說出來、做成作品，能減少封閉感。",
    });
  }
  const empty = voidBranches(chart.dayPillar).filter((branch) => natalBranches.includes(branch));
  if (empty.length) readings.push({ heading: `空亡落在${empty.join("、")}`, body: "空亡不是『什麼都沒有』，而是某些世俗成果需要多一次確認、重整或延後落地。重要合約、金錢與關係承諾要留下文字紀錄；精神、創作與內在探索反而容易因此更深入。" });
  if (!readings.length) readings.push({ heading: "隱性力量的使用方式", body: "此盤不需要靠單一神煞定調。真正能放大天賦的，仍是月令、日主強弱、五行流通，以及歲運是否把原局優勢引動出來。" });
  return readings;
}

function luckTone(chart, structure, year) {
  const luck = luckForYear(chart, year);
  if (!luck) return { luck: null, effect: 0, label: "累積期", text: "目前尚未進入第一步大運，先建立能力與資源底盤。" };
  const effect = elementEffect(structure, STEM_META[luck.pillar[0]][0]) * 1.4
    + elementEffect(structure, BRANCH_ELEMENT[luck.pillar[1]]) * 1.8;
  const label = effect >= 2.5 ? "順風期" : effect <= -2.5 ? "蟄伏調整期" : "轉換整合期";
  return { luck, effect, label, text: buildLuckOutlooks(chart, structure).find((item) => item.index === luck.index)?.summary || "這一步大運要用穩定節奏累積成果。" };
}

function yearContext(analysis) {
  if (analysis.luckEffect > 0 && analysis.annualEffect < 0) return "大運底盤仍有支撐，這一年只是短暫減分；先縮小風險，不必因一時受阻推翻長期方向。";
  if (analysis.luckEffect < 0 && analysis.annualEffect > 0) return "這是壓力大運中的喘息與修復年，可以把握機會補回成果，但不宜誤判為整體環境已全面翻轉。";
  if (analysis.luckEffect > 0 && analysis.annualEffect > 0) return "大運與流年同向加分，是適合主動推進、確認成果的一年。";
  if (analysis.luckEffect < 0 && analysis.annualEffect < 0) return "大運與流年同時增加壓力，守住現金流、關係界線與身心節奏，比勉強擴張更重要。";
  return "流年帶來具體事件，但成敗仍取決於原局承接力與當前大運；集中資源會比同時多線推進更好。";
}

function futureWindow(chart, targetYear) {
  const activeLuck = luckForYear(chart, targetYear);
  const nextLuck = activeLuck
    ? chart.majorLuckCycles.find((cycle) => cycle.index === activeLuck.index + 1) || null
    : chart.majorLuckCycles.find((cycle) => cycle.startDate > `${targetYear}-01-01`) || null;
  const endYear = nextLuck ? Number(nextLuck.startDate.slice(0, 4)) : targetYear + 2;
  return {
    activeLuck,
    nextLuck,
    endYear: Math.max(targetYear, Math.min(targetYear + 10, endYear)),
  };
}

function detailedYearSection(chart, structure, year) {
  const analysis = annualCandidates(chart, structure, year);
  const primary = analysis.candidates[0];
  const business = analysis.candidates.find((item) => item !== primary && ["money", "work", "career"].includes(item.domain));
  const relationship = analysis.candidates.find((item) => item !== primary && ["relationship", "family", "mobility", "plans"].includes(item.domain));
  const transitionLuck = chart.majorLuckCycles.find((cycle) => cycle.startDate.startsWith(`${year}-`) && cycle.index > 1) || null;
  if (analysis.lifeStage.isMinor) {
    const supportive = ["accelerating", "advancing", "opening", "supported"].includes(analysis.tone);
    const learningFallback = analysis.lifeStage.kind === "early-childhood"
      ? supportive ? "理解、表達與適應反應較活躍，固定作息和一致陪伴能讓進步更穩定。" : "成長與適應節奏容易反覆，照顧者先統一做法，不要同時更換太多規則。"
      : supportive ? "學習或能力培養容易見到進步，選一項最重要的方向持續練習。" : "課業、專注或升學準備較吃力，需要調整方法與目標，不宜只增加時間和壓力。";
    const familyFallback = analysis.lifeStage.kind === "early-childhood"
      ? "主要照顧者的情緒與回應方式會直接影響安全感，生活節奏越可預期越好。"
      : "家庭支持與同儕互動都會影響表現，先把感受和需要說清楚，再處理成績或結果。";
    return {
      heading: `${year} 年 · ${analysis.pillar}｜逐年詳批${transitionLuck ? " · 交運年" : ""}`,
      badge: `${transitionLuck ? "大運交接 · " : ""}${analysis.lifeStage.label} · 該年滿 ${analysis.age} 歲`,
      body: `${primary.headline}。${primary.detail} ${supportive ? "這一年適合穩定培養能力與安全感，把進步落在日常習慣與具體表現上。" : "這一年先處理成長、家庭與學習上的實際壓力，不用把短期狀態看成長期定型。"}`,
      bullets: [
        `${analysis.lifeStage.primaryLabel}：${business?.detail || learningFallback}`,
        `${analysis.lifeStage.secondaryLabel}：${relationship?.detail || familyFallback}`,
        transitionLuck
          ? `交運節點：${transitionLuck.startDate} 起進入${transitionLuck.pillar}大運；交運前後先觀察學習、家庭、同儕與生活環境如何改變。`
          : `年度節奏：${analysis.reinforcesLuck ? "當年力量會把這個成長階段的主題放大，進步與壓力都更容易被看見。" : "當年的變化主要落在一兩件具體事情，先穩住最明顯的問題即可。"}`,
        `陪伴重點：${analysis.lifeStage.kind === "teen" ? "讓本人參與升學與生活決定，家長負責提供資訊、界線和可承擔的選項。" : "用固定作息、清楚規則和具體鼓勵建立安全感，不用比較或貼標籤代替引導。"}`,
      ],
    };
  }
  const careerFallbackByGod = {
    七殺: primary.positive ? "重要任務與競爭會帶來突破，爭取權限與回報要和承擔責任同步。" : "突發任務與強硬期限集中，先確認誰負責、何時完成以及是否有相應回報。",
    正官: primary.positive ? "職位、合約與正式合作有機會確定，適合把權責和長期條件談清楚。" : "制度、主管要求與固定責任增加，工作變動前要先算清穩定收入和長期成本。",
    偏財: primary.positive ? "專案、業務與額外收入機會增加，先抓最能落袋的一條線。" : "市場機會看似增加，但投入也大，資金沒有落袋前不宜提前擴張。",
    正財: primary.positive ? "穩定收入與固定客戶更容易建立，適合把現有基本盤做厚。" : "固定支出和責任變多，先守住每月現金流，再談新的長期承諾。",
    食神: primary.positive ? "作品、服務與專業輸出能穩定累積，適合持續交付並建立口碑。" : "工作做得不少但兌現較慢，需要縮短交付周期，不要一直停在調整。",
    傷官: primary.positive ? "新方案與差異化做法更容易被看見，適合主動推出成果。" : "溝通與制度摩擦增加，重要意見要用成果和書面方案表達。",
    比肩: "工作適合自己掌握主線，但不要把合作夥伴的責任一併扛走。",
    劫財: "合作與同業競爭會直接影響收入，分工、分帳和客戶歸屬要先寫清楚。",
    偏印: "專業研究可以形成優勢，但需要設定推出成果的期限，避免反覆換方法。",
    正印: "流程、資格與準備工作增加，先完成最必要的條件，不要讓前置作業佔滿全年。",
  };
  const careerFallback = careerFallbackByGod[analysis.annualGod] || (primary.positive
    ? "工作與收入可以沿著已經有效的方向往前推，但要把成果、期限和回報寫清楚。"
    : "工作與金錢先避免同時擴張，把現金、合約與交付範圍守住會更重要。");
  const relationshipFallbackByGod = {
    七殺: "關係裡的控制感與急迫感會增加，重要決定要避免用命令或硬碰硬的方式處理。",
    正官: "伴侶、家庭分工與正式承諾會變得更實際，時間和責任要先談清楚。",
    偏財: chart.input.gender === "male" ? "認識新對象或感情變動的機會增加，但金錢與現實條件會直接影響進展。" : "家庭與關係容易一起談到金錢安排，承諾前要先確認彼此負擔。",
    正財: chart.input.gender === "male" ? "感情更容易進入穩定與生活規劃，適合談清共同支出和未來安排。" : "關係重點在穩定生活與現實分工，不宜為了表面和諧獨自承擔全部。",
    偏印: "需要更多個人空間與安靜時間，若長期不說明，對方容易誤解為疏遠。",
    正印: "家庭、住居或長輩責任會更佔時間，伴侶之間要重新分配照顧與生活安排。",
    食神: "相處氣氛較容易放鬆，適合用共同生活、旅行或具體照顧增加穩定感。",
    傷官: "說話和情緒反應更直接，先說具體需求，不要用批評代替真正問題。",
    比肩: "兩個人都想照自己的節奏走，越早談清時間與決定權，越不容易冷戰。",
    劫財: "外界人情、朋友或合作容易占用關係時間，界線不清時會增加猜疑與消耗。",
  };
  const relationshipFallback = relationshipFallbackByGod[analysis.branchGod] || (primary.positive
    ? "感情與家庭不一定是主事件，關係穩定的關鍵在於讓對方知道你的時間與下一步安排。"
    : "工作壓力容易帶進關係裡，重要決定不要在疲累或情緒最高點一次定死。");
  const toneBadge = ["accelerating", "advancing", "opening"].includes(analysis.tone)
    ? "主動推進年"
    : ["sharp-turn", "compounded-pressure", "pressure", "slowing"].includes(analysis.tone)
      ? "重點調整年"
      : "整合轉換年";
  return {
    heading: `${year} 年 · ${analysis.pillar}｜逐年詳批${transitionLuck ? " · 交運年" : ""}`,
    badge: transitionLuck ? "大運交接" : toneBadge,
    body: `${primary.headline}。${primary.detail} ${yearContext(analysis)}`,
    bullets: [
      `${analysis.lifeStage.primaryLabel}：${business?.detail || careerFallback}`,
      `${analysis.lifeStage.secondaryLabel}：${relationship?.detail || relationshipFallback}`,
      transitionLuck
        ? `交運節點：${transitionLuck.startDate} 起進入${transitionLuck.pillar}大運；這一年不能只用前一步運判斷，交運前後的工作、關係與資金安排要分開看。`
        : `年度節奏：${analysis.reinforcesLuck ? "當年力量會把十年主題再放大，好的更容易集中兌現，壓力也不適合拖延處理。" : "當年事件是十年主題中的一次具體落點，先處理最明顯的一件事，其他問題才不會互相牽扯。"}`,
      `行動重點：${primary.positive ? "把最有把握的目標、期限與可衡量成果定清楚，集中資源推進。" : "重大承諾分段確認，先保留現金與選擇空間，再決定是否擴大。"}`,
    ],
  };
}

const LUCK_PROFILE = {
  比肩: { advantage: "獨立判斷、承擔與親自完成事情的能力", benefit: "更容易建立自己的位置與做事標準", risk: "太習慣自己扛，容易與同業互不相讓，也會把別人的責任接過來" },
  劫財: { advantage: "競爭力、行動膽量與整合人脈的能力", benefit: "能透過合作、團隊或市場資源把規模做大", risk: "合作分帳、人情支出與同業競爭會直接吃掉最後留存" },
  食神: { advantage: "穩定產出、技術服務與把複雜事情做順的能力", benefit: "專業更容易變成作品、口碑與持續收入", risk: "節奏放慢後容易安於現狀，成果與收入之間也可能隔得較久" },
  傷官: { advantage: "創新、表達、拆解問題與突破舊方法的能力", benefit: "容易靠新方案、內容或差異化做法被看見", risk: "對規則與低效率更不耐，說話太直接時會增加職場和關係摩擦" },
  偏財: { advantage: "市場敏感度、資源調度與抓住額外機會的能力", benefit: "業務、專案、副業與一次性收入的空間會被打開", risk: "機會越多投入也越多，容易追求規模而忽略現金是否真的落袋" },
  正財: { advantage: "務實經營、成本意識與累積穩定成果的能力", benefit: "固定客戶、長期收入與可持續的生活基礎更容易建立", risk: "責任與固定支出同步增加，過度求穩時也可能錯過轉向時機" },
  七殺: { advantage: "在壓力下決斷、扛難題與快速建立戰鬥力的能力", benefit: "能藉由高難度任務、競爭或轉型取得更大權限", risk: "期限、控制與外部要求容易過重，長期硬撐會消耗健康與關係" },
  正官: { advantage: "責任感、規範管理與取得正式信任的能力", benefit: "職位、資格、名聲與穩定合作更容易確立", risk: "太在意標準與他人評價，容易承擔很多卻沒有同步談清回報" },
  偏印: { advantage: "深入研究、直覺判斷與建立非典型專業的能力", benefit: "冷門知識、顧問、研究或個人方法更容易形成辨識度", risk: "容易鑽進細節或頻繁換方法，外界不一定立刻理解你的價值" },
  正印: { advantage: "學習、整理、規劃與建立可靠方法的能力", benefit: "資源、資格、貴人與長期準備更容易真正派上用場", risk: "準備和顧慮變多時，容易一直補資料卻沒有把成果推出去" },
};

const YOUNGER_LUCK_PROFILE = {
  比肩: { advantage: "自主性、動手完成與為選擇負責的能力", benefit: "更容易建立自己的學習節奏與做事信心", risk: "主見太強時容易和家人、老師或同儕互不相讓" },
  劫財: { advantage: "團隊參與、競爭與整合同儕力量的能力", benefit: "能在朋友、社團或團體活動中找到位置", risk: "容易受同儕比較、朋友情緒或群體壓力影響" },
  食神: { advantage: "穩定學習、表達、實作與培養興趣的能力", benefit: "才藝、作品與生活能力更容易持續累積", risk: "節奏太鬆時容易拖延，需要固定完成具體成果" },
  傷官: { advantage: "創意、表達、提問與找到不同方法的能力", benefit: "容易在作品、口語、實驗或特殊興趣中被看見", risk: "對規則不耐或說話太直接時，容易增加師生與同儕摩擦" },
  偏財: { advantage: "對實際成果、資源與外在機會的敏感度", benefit: "家庭投入的課程、活動與能力培養更容易找到方向", risk: "活動與消費選擇變多，容易投入很多卻沒有集中成果" },
  正財: { advantage: "規律、務實與一步一步完成目標的能力", benefit: "作息、學習資源與家庭安排更容易建立穩定基礎", risk: "要求與責任太多時，容易因怕做不好而變得緊繃" },
  七殺: { advantage: "面對挑戰、競賽與壓力時快速成長的能力", benefit: "適度難度能帶出抗壓、膽量與解決問題的能力", risk: "外在要求過強時容易焦慮、反抗或長期硬撐" },
  正官: { advantage: "遵守規則、承擔責任與完成標準的能力", benefit: "在考試、班級或目標清楚的環境裡容易得到肯定", risk: "太在意成績與評價時，容易只怕犯錯而不敢嘗試" },
  偏印: { advantage: "觀察、研究與深入特殊興趣的能力", benefit: "冷門興趣與獨特方法有機會形成長期專長", risk: "容易鑽進自己的世界或一直換方法，需要協助落實成果" },
  正印: { advantage: "理解、記憶、整理與運用學習資源的能力", benefit: "老師、家人與穩定方法更能幫助能力成形", risk: "準備與補充太多時，容易缺少練習、輸出與自主判斷" },
};

function paidLuckSections(chart, structure, targetYear) {
  const current = luckForYear(chart, targetYear);
  const outlooks = buildLuckOutlooks(chart, structure);
  return chart.majorLuckCycles.map((cycle) => {
    const stemGod = tenGod(chart.dayMaster, cycle.pillar[0]);
    const lifeStage = lifeStageForLuckCycle(cycle);
    const youngerStage = lifeStage.isMinor || lifeStage.kind === "coming-of-age";
    const profile = youngerStage ? YOUNGER_LUCK_PROFILE[stemGod] : LUCK_PROFILE[stemGod];
    const effect = elementEffect(structure, STEM_META[cycle.pillar[0]][0]) * 1.4
      + elementEffect(structure, BRANCH_ELEMENT[cycle.pillar[1]]) * 1.8;
    const clashesNatalLu = CLASHES[cycle.pillar[1]] === structure.luBranch && structure.luPositions.length > 0;
    const clashesRelationship = CLASHES[cycle.pillar[1]] === chart.dayPillar[1];
    const clashesWork = CLASHES[cycle.pillar[1]] === chart.monthPillar[1];
    let specificRisk = profile.risk;
    if (youngerStage && clashesNatalLu) specificRisk = "家庭在教育、照顧、活動或生活安排上的投入與壓力較明顯";
    else if (youngerStage && clashesRelationship) specificRisk = "情緒安全感、家庭互動或同儕關係容易經歷一次明顯重整";
    else if (youngerStage && clashesWork) specificRisk = "班級、學校、學習方式或主要生活節奏較難一直維持原狀";
    else if (clashesNatalLu) specificRisk = "財務根基容易受到持續衝擊，收入回落、投資失誤或資產消耗會比一般階段更明顯";
    else if (clashesRelationship) specificRisk = "感情、合作、居住與現實分工容易重整，關係不能只靠感情維持";
    else if (clashesWork) specificRisk = "工作內容、團隊或方向較難維持原狀，轉職或換跑道的壓力會增加";
    const benefit = youngerStage
      ? lifeStage.kind === "coming-of-age"
        ? `${profile.benefit}；前半先落在升學與能力，滿二十歲後才轉入工作、收入與成人關係`
        : `${profile.benefit}；這一步的判斷重點是成長、學習、家庭與同儕`
      : effect >= 2.5
        ? `${profile.benefit}；這是能把命盤優勢真正做出成果的一步運`
        : effect <= -2.5
          ? `${profile.benefit}，但要先縮小規模、守住基礎，成果才不會被長期消耗抵銷`
          : `${profile.benefit}；機會與成本會同時出現，是否留下成果取決於方向是否集中`;
    return {
      heading: `${cycle.pillar}大運｜${cycle.startDate}—${cycle.endDate}`,
      badge: cycle.index === current?.index ? "目前大運" : cycle.index === (current?.index || 0) + 1 ? "下一步大運" : `第 ${cycle.index} 步`,
      body: outlooks.find((item) => item.index === cycle.index)?.summary || "這一步大運要用穩定節奏累積成果。",
      bullets: [
        `能凸顯的優勢：${profile.advantage}。`,
        `帶來的好處：${benefit}。`,
        `可能的壞處：${specificRisk}。`,
      ],
    };
  });
}

function luckyNumberReading(useful) {
  const primary = ELEMENT_NUMBERS[useful.primary] || [];
  const secondary = ELEMENT_NUMBERS[useful.secondary] || [];
  const avoid = ELEMENT_NUMBERS[useful.avoid] || [];
  const preferred = [...new Set([...primary, ...secondary])];
  return {
    body: preferred.length
      ? `可優先使用 ${preferred.join("、")}。其中 ${primary.join("、") || preferred.join("、")} 對應第一用神${ELEMENT_LABEL[useful.primary]}，${secondary.join("、") || preferred.join("、")} 對應第二喜神${ELEMENT_LABEL[useful.secondary]}。`
      : `第一用神與第二喜神在既定數字對照中沒有足夠依據，因此不硬套數字；開運重點改以顏色、方向與行動方式為主。`,
    caution: avoid.length ? `需要做選擇時，不必刻意堆疊 ${avoid.join("、")} 這組${ELEMENT_LABEL[useful.avoid]}數字。數字只能作為日常偏好，不能代替合約、財務或人生判斷。` : "數字只適合作為日常偏好，不取代合約、財務或人生判斷。",
  };
}

function paidLifeSections(chart, structure, features, relationship, workAndMoney, shenSha, lifeStage) {
  if (!lifeStage.isMinor) {
    return [
      { heading: "事業定位｜上班、創業與發力方式", body: workAndMoney.work, bullets: [workAndMoney.business, workAndMoney.partnership] },
      { heading: "財富密碼｜收入型態與守財關鍵", body: workAndMoney.money, bullets: ["正財重點：把穩定專業、固定客戶或可持續服務做深。", "偏財重點：專案、業務、跨域合作與額外收入要先驗證，再放大。", structure.strength === "strong" ? "收入增加後先分出留存，再談擴張；不要讓人情與重複投入吃掉成果。" : "先確認現金流與承接能力；機會放大時，成本與責任也會同步放大。"] },
      { heading: "情感與婚姻｜你需要的伴侶", body: `${spouseStarReading(chart, structure)} ${relationship.style} ${relationship.interaction}` },
      { heading: "關係改善方案", badge: "可立即實行", body: "重要關係不要只問『有沒有感情』，要同時確認決策權、金錢、時間與未來安排。", bullets: ["爭議出現時先說具體事件，不用人格評價代替溝通。", "共同支出、家庭責任與個人空間，最好在關係穩定前講清楚。", "若長期感到壓迫、害怕或失去安全感，優先尋求可信任親友或專業資源協助，不必獨自承受。"] },
      ...shenSha,
    ];
  }
  const learning = features.find((item) => ["成長", "學習"].includes(item.category));
  const family = features.find((item) => item.category === "家庭");
  const peers = features.find((item) => item.category === "同儕");
  const teen = lifeStage.kind === "teen";
  const early = lifeStage.kind === "early-childhood";
  return [
    { heading: early ? "成長方式｜理解、表達與生活適應" : teen ? "升學方向｜能力、考試與選擇" : "學習方式｜課業、理解與表達", body: learning?.body || "穩定方法與持續練習，比臨時加壓更容易把能力帶出來。", bullets: [learning?.title || "先找到真正有效的學習方式。", teen ? "升學與選科要同時看能力、興趣與可持續性，不只看短期排名。" : "一次只調整一個學習變因，才能看出什麼方法真正有效。"] },
    { heading: "家庭環境｜安全感與支持方式", body: family?.body || "家庭氣氛、照顧方式與生活規律會直接影響表現。", bullets: [family?.title || "穩定陪伴比反覆催促更有效。", "家中規則要簡單、一致、可做到；不同照顧者不要在孩子面前互相推翻。"] },
    { heading: early ? "互動發展｜依附與情緒表達" : "同儕人際｜朋友、團體與情緒界線", body: peers?.body || "人際互動要練習表達需要，也要保留自己的判斷。", bullets: [peers?.title || "先理解情緒，再處理行為。", teen ? "朋友與群體很重要，但重大決定仍要回到自己的能力與長期方向。" : "遇到同儕問題時先釐清具體事件，不用『乖不乖』替代真正原因。"] },
    { heading: "興趣與潛能｜值得長期培養的能力", body: structure.thickResource ? "觀察、理解與整理能力是長處，適合透過閱讀、研究、分類與長期累積建立專長。" : "實作、表達與完成作品更能帶出能力；讓興趣產生具體成果，比安排過多課程更重要。" },
    { heading: teen ? "家長與本人可以立刻做的事" : "家長可以立刻做的事", badge: "成長建議", body: "把命盤重點轉成目前看得見、做得到的成長安排。", bullets: ["選一項目前最需要穩定的事情：作息、課業、情緒或同儕，只先處理一項。", teen ? "讓本人參與選擇，家長提供資訊、界線與可承擔範圍。" : "每天保留一段沒有比較與責備的陪伴時間，觀察真實反應。", "連續記錄四週的具體變化，再決定是否增加課程、轉換方法或尋求專業協助。"] },
  ];
}

function paidLifestyleSections(structure, useful, highlight, primaryLifestyle, secondaryLifestyle, avoidLifestyle, lifeStage) {
  if (!lifeStage.isMinor) {
    return [
      { heading: "黃金人脈與五行互補", body: `最能補足你的人，是帶有${ELEMENT_LABEL[useful.primary]}特質的「${primaryLifestyle.people}」，其次是帶有${ELEMENT_LABEL[useful.secondary]}特質的「${secondaryLifestyle.people}」。`, bullets: [useful.avoid === 'fire' ? registryCopy('network_fire_pressure_caution',{networkRuleApplies:true,isMinor:lifeStage.isMinor,avoid:useful.avoid}) : `合作時要避開的，不是某一種生肖，而是${avoidLifestyle.people}把${ELEMENT_LABEL[useful.avoid]}的壓力用到過量：只催促、只控制或讓你持續消耗的人。`, "判斷一段人脈是否適合：合作後方向是否更清楚、成果是否能留下、界線是否被尊重。"] },
      { heading: "日常生活指南｜顏色與方位", body: `日常可優先使用${primaryLifestyle.colors}，再搭配${secondaryLifestyle.colors}；工作座位、發展市場或需要專注時，可多運用${primaryLifestyle.direction}與${secondaryLifestyle.direction}的意象。`, bullets: [`${ELEMENT_LABEL[useful.avoid]}色系（${avoidLifestyle.colors}）不必完全禁止，但不宜在壓力大、要做重大決策時過度堆疊。`, "顏色與方位是環境提醒，不取代專業、契約、醫療、法律或投資判斷。"] },
      { heading: "你的三項落地行動", badge: "從今天開始", body: `把「${highlight.title}」真正變成生活成果。`, bullets: ["只選一個最重要的工作／收入目標，設定三十天可驗收成果。", "把一項容易反覆的金錢或關係問題改成書面規則，不再只靠臨場感覺。", `在${primaryLifestyle.direction}或${secondaryLifestyle.direction}相關的市場、人脈與移動中，多收集真實回饋，再決定是否放大。`] },
    ];
  }
  return [
    { heading: "適合的師長與同儕", body: `較適合由帶有${ELEMENT_LABEL[useful.primary]}特質的「${primaryLifestyle.people}」提供引導，其次是帶有${ELEMENT_LABEL[useful.secondary]}特質的「${secondaryLifestyle.people}」。`, bullets: [`需要避免的是${avoidLifestyle.people}把壓力用到過量：只比較、只催促或不允許孩子表達的人。`, "適合的環境會讓孩子更敢嘗試、能完成事情，也能在犯錯後重新調整。"] },
    { heading: "日常環境指南｜顏色與方位", body: `讀書、遊戲或休息空間可適度使用${primaryLifestyle.colors}與${secondaryLifestyle.colors}；需要專注時，可多運用${primaryLifestyle.direction}與${secondaryLifestyle.direction}的採光或座位意象。`, bullets: [`${ELEMENT_LABEL[useful.avoid]}色系（${avoidLifestyle.colors}）不必完全禁止，環境清楚、舒適與作息穩定更重要。`, "顏色與方位只作為生活環境提醒，不取代教育、醫療或專業發展評估。"] },
    { heading: "三項成長行動", badge: "從今天開始", body: `把「${highlight.title}」轉成可觀察的日常進步。`, bullets: ["先選一項最需要穩定的學習或生活目標，連續執行三十天。", "用具體行為記錄進步，例如完成時間、專注分鐘或主動表達次數，不用模糊評價。", "每週安排一次讓本人選擇內容的活動，練習自主、承擔與表達。"] },
  ];
}

export const PAID_REPORT_FORMAT_VERSION = "399 高價值八字命書 V1.2";

export function analyzePaidChart(chart, targetYear = new Date().getFullYear()) {
  validateChart(chart);
  const structure = calculateStructure(chart);
  const lifeStage = lifeStageForYear(chart, targetYear);
  const features = buildFeaturesForYear(chart, structure, targetYear);
  const relationship = relationshipLanguage(chart, structure);
  const useful = usefulElementReading(structure);
  const workAndMoney = careerWealthReading(chart, structure);
  const shenSha = shenShaReading(chart, structure);
  const currentLuck = luckTone(chart, structure, targetYear);
  const numbers = luckyNumberReading(useful);
  const primaryLifestyle = ELEMENT_LIFESTYLE[useful.primary];
  const secondaryLifestyle = ELEMENT_LIFESTYLE[useful.secondary];
  const avoidLifestyle = ELEMENT_LIFESTYLE[useful.avoid];
  const window = futureWindow(chart, targetYear);
  const futureYears = Array.from({ length: window.endYear - targetYear + 1 }, (_, index) => detailedYearSection(chart, structure, targetYear + index));
  const allLuckSections = paidLuckSections(chart, structure, targetYear);
  const chartLine = `${chart.yearPillar}、${chart.monthPillar}、${chart.dayPillar}、${chart.hourPillar}`;
  const highlight = features[0] || { title: "能把複雜事情整理成清楚方向", body: "你真正的優勢，是在現實限制中找到可執行的方法。" };
  const futureRangeLabel = window.nextLuck
    ? `${targetYear}—${window.endYear}（至${window.nextLuck.pillar}大運交接）`
    : `${targetYear}—${window.endYear}`;
  const lifeSections = paidLifeSections(chart, structure, features, relationship, workAndMoney, shenSha, lifeStage);
  const lifestyleSections = paidLifestyleSections(structure, useful, highlight, primaryLifestyle, secondaryLifestyle, avoidLifestyle, lifeStage);
  const presentFocus = lifeStage.isMinor ? `${lifeStage.primaryLabel}、${lifeStage.secondaryLabel}與成長環境` : "工作、金錢與關係";
  const chapterTwoLead = lifeStage.isMinor
    ? `目前是${lifeStage.label}，命盤特質會放回學習、家庭、同儕與成長環境，讓內容符合這個年齡真正會經歷的事情。`
    : `你的優勢不只是一種性格，而是如何把${ELEMENT_LABEL[useful.primary]}、${ELEMENT_LABEL[useful.secondary]}的力量用在事業、財富與關係中。方向選對，天賦才會變成真正的生活成果。`;

  const chapters = [
    paidChapter("卷首", "卷首語｜命不是答案，而是一張更懂自己的地圖",
      `這份命書寫給日主${chart.dayMaster}、此刻正走在${currentLuck.luck?.pillar || "起運前"}階段的你。它不替你宣判人生，而是幫你看清：什麼是天生優勢、什麼容易反覆消耗，以及什麼時候更值得主動出手。`,
      [
        { heading: "給你的話", body: `你不需要把每一句都當成限制。先把「${highlight.title}」放回${presentFocus}裡，再看哪些年份適合主動、哪些年份需要守住。能被理解的命理，才有機會真正成為選擇的工具。` },
        { heading: "這份命書的閱讀順序", body: "免費版已經完成過去事件驗證，這份解鎖命書不再重複舊年份。", bullets: [`先看 ${futureRangeLabel} 的逐年詳批，掌握眼前到交運前的時間順序。`, "再看全部大運總覽，理解每個十年能放大的優勢、帶來的好處與可能的壞處。", "最後把事業、財富、感情與生活建議轉成當下可執行的選擇。"] },
      ]),
    paidChapter("01", "🔐 第一部分｜核心命盤密碼解析",
      `四柱為${chartLine}，日主是${chart.dayMaster}。${strengthLanguage(structure)}；真正的命局主軸，要從月令、透干、通根與五行流動一起看。`,
      [
        { heading: "命盤基本資料", badge: "已精確排盤", body: `出生於 ${chart.input.birthDate} ${chart.input.birthTime}，${chart.input.birthLocation}，${chart.input.gender === "male" ? "男命" : "女命"}。${chart.input.useTrueSolarTime ? `已採用真太陽時 ${chart.trueSolarTime?.slice(11, 16) || ""}` : "依出生地標準時間排盤"}；${currentLuck.luck ? `目前正走${currentLuck.luck.pillar}大運` : "目前尚未起運"}。` },
        { heading: `日元特質｜${chart.dayMaster}日主`, body: `${DAY_MASTER_PROFILE[chart.dayMaster]} ${features.find((item) => item.category === "性格")?.body || highlight.body}` },
        { heading: "格局與能量場", body: structureReading(chart, structure) },
        {
          heading: "喜忌用神｜把力氣用在對的位置",
          badge: `第一用神：${ELEMENT_LABEL[useful.primary]}`,
          body: useful.reason,
          bullets: [
            `第一用神：${ELEMENT_LABEL[useful.primary]}——最優先補入，負責打開全盤卡點。`,
            `第二喜神：${ELEMENT_LABEL[useful.secondary]}——承接第一用神，讓成果更穩定。`,
            `最需節制：${ELEMENT_LABEL[useful.avoid]}——過多時最容易放大壓力、拖延或失衡。`,
          ],
        },
        { heading: "命局高光點", badge: "你的辨識度", body: `${highlight.title}。${highlight.body} ${lifeStage.isMinor ? `全盤以${ELEMENT_LABEL[structure.dominantElement]}的力量最突出；目前先觀察它如何表現在學習反應、生活習慣、家庭互動與同儕相處。` : dominantLanguage(structure)}` },
      ]),
    paidChapter("02", "🧭 第二部分｜人生關鍵領域深度剖析",
      chapterTwoLead,
      lifeSections),
    paidChapter("03", "📅 第三部分｜歲運引動與流年導航",
      `大運決定十年環境，流年負責把具體事件帶到眼前。你目前處於「${currentLuck.label}」；本章從 ${targetYear} 年逐年寫到${window.nextLuck ? `${window.nextLuck.pillar}大運交接` : `${window.endYear} 年`}，再把每一步大運的優勢、好處與風險分開說明。`,
      [
        { heading: `今年至下一步大運｜${futureRangeLabel}`, badge: "逐年詳批", layout: "wide", body: `${currentLuck.text} 好大運遇到壞流年只算短暫減分；壓力大運遇到好流年只算緩解。下面依每一年實際年齡，把${lifeStage.isMinor ? "學習、家庭、同儕、成長環境" : "事業財務、感情生活"}與行動重點逐項說清楚。` },
        ...futureYears,
        { heading: "全部大運總覽", badge: "每一步分別判斷", layout: "wide", body: "以下不是重複同一段十年文案。每一步都結合原局喜忌、該運帶出的能力與對命盤宮位的影響，分別列出能凸顯的優勢、實際好處與可能的壞處。" },
        ...allLuckSections,
      ]),
    paidChapter("04", "✨ 第四部分｜專屬開運定製方案",
      `真正有效的開運，不是買一件物品就改變命運，而是長期把${ELEMENT_LABEL[useful.primary]}與${ELEMENT_LABEL[useful.secondary]}的力量放進選擇、環境與行動。`,
      [
        { heading: "幸運數字密碼", badge: `${ELEMENT_LABEL[useful.primary]}＋${ELEMENT_LABEL[useful.secondary]}`, body: numbers.body, bullets: [numbers.caution] },
        ...lifestyleSections,
        { heading: "結語", body: `你的命盤不是要你變成別人，而是提醒你：當${ELEMENT_LABEL[useful.primary]}負責打開方向、${ELEMENT_LABEL[useful.secondary]}負責讓成果流動，再把${ELEMENT_LABEL[useful.avoid]}的過度壓力收住，你會更容易把天賦活成可持續的選擇。` },
      ]),
  ];

  return {
    generatedAt: new Date().toISOString(),
    ruleVersion: "藏易閣個人規則庫 V1.0",
    formatVersion: PAID_REPORT_FORMAT_VERSION,
    chapters,
  };
}

const FEATURE_DOMAIN = {
  性格: ["core"],
  做事: ["core", "work"],
  工作: ["work"],
  金錢: ["money"],
  感情: ["relationship"],
  人際: ["peers"],
  成長: ["learning", "family"],
  學習: ["learning"],
  家庭: ["family"],
  同儕: ["peers"],
};

const IMPORTANCE_RANK = { HIGH: 3, MEDIUM: 2, LOW: 1 };
const LEVEL_RANK = { CURRENT_TRIGGER: 4, DISTINCTIVE: 3, ENHANCED: 2, BASE: 1 };

function copyClauses(text) {
  return String(text || "")
    .split(/(?<=[。！？])|；|，但|，卻/)
    .map((item) => item.trim().replace(/^[，；]/, ""))
    .filter(Boolean);
}

function finishSentence(text) {
  if (!text) return "";
  return /[。！？]$/.test(text) ? text : `${text}。`;
}

function featurePlainCopies(feature) {
  const clauses = copyClauses(feature.body);
  const riskPattern = /容易|卡點|缺點|問題|消耗|壓力|不適合|拖|摩擦|反覆|失去|留不住|錯過|受影響|硬撐|牽制|分散/;
  const strengthPattern = /擅長|優點|發揮|更容易|能夠|能把|適合|表現|進步|效率|收入|進帳|主導|可靠|帶領|累積|看見|願意承擔/;
  const strength = clauses.find((item) => strengthPattern.test(item) && !/^最容易/.test(item))
    || clauses.find((item) => !riskPattern.test(item))
    || clauses[0]
    || feature.title;
  const risk = clauses.find((item) => {
    const positiveContrast = /不是.+而是/.test(item) && /可靠|取勝|優勢|發揮|更有利|成果/.test(item);
    return riskPattern.test(item) && item !== strength && !positiveContrast;
  }) || "";
  return {
    freeSummary: feature.body,
    strengthSummary: finishSentence(strength),
    riskSummary: finishSentence(risk),
  };
}

function normalizeNatalFeatures(chart, structure, rawFeatures, yearAnalysis, targetYear) {
  const counts = countNatalGods(chart, structure);
  const companionCount = counts.比肩 + counts.劫財;
  const outputCount = counts.食神 + counts.傷官;
  const wealthCount = counts.偏財 + counts.正財;
  const officerCount = counts.七殺 + counts.正官;
  const resourceCount = counts.偏印 + counts.正印;
  const repeatedSelfBranch = ["辰", "午", "酉", "亥"].some((branch) => structure.branches.filter((item) => item === branch).length >= 2);
  const spouseBranch = chart.dayPillar[1];
  const otherBranches = structure.branches.filter((_, index) => index !== 2);
  const relationshipClash = otherBranches.some((branch) => CLASHES[spouseBranch] === branch);
  const relationshipCombine = otherBranches.some((branch) => COMBINES[spouseBranch] === branch);
  const currentThemes = yearAnalysis.candidates.slice(0, 2).map((item) => item.domain);

  return rawFeatures.map((feature, index) => {
    const domains = FEATURE_DOMAIN[feature.category] || ["core"];
    const copies = featurePlainCopies(feature);
    const ruleIds = [
      `FORMAL:DAY_MASTER:${chart.dayMaster}`,
      `FORMAL:MONTH_MAIN:${structure.monthMainGod}`,
      `FORMAL:STRENGTH:${structure.strength.toUpperCase()}`,
    ];
    let level = "BASE";
    let importance = "LOW";

    if (index === 0) {
      importance = "MEDIUM";
      if (structure.isKuiGang) {
        level = "DISTINCTIVE";
        importance = "HIGH";
        ruleIds.push("FORMAL:STRUCTURE:KUI_GANG");
      } else if (structure.isJianLu) {
        level = "DISTINCTIVE";
        importance = "HIGH";
        ruleIds.push("FORMAL:STRUCTURE:JIAN_LU");
      } else {
        level = "ENHANCED";
      }
    }

    if (feature.category === "做事" && (structure.thickResource || repeatedSelfBranch || outputCount >= 3)) {
      level = "DISTINCTIVE";
      importance = "HIGH";
      if (structure.thickResource) ruleIds.push("FORMAL:STRUCTURE:THICK_RESOURCE");
      else if (repeatedSelfBranch) ruleIds.push("FORMAL:BRANCH:SUPPORTED_SELF_PATTERN");
      else ruleIds.push("FORMAL:TEN_GOD:OUTPUT_PROMINENT");
    }
    if (feature.category === "工作" && Math.max(outputCount, officerCount, resourceCount) >= 3) {
      level = "DISTINCTIVE";
      importance = "HIGH";
      ruleIds.push(outputCount >= Math.max(officerCount, resourceCount)
        ? "FORMAL:TEN_GOD:OUTPUT_PROMINENT"
        : officerCount >= resourceCount
          ? "FORMAL:TEN_GOD:OFFICER_PROMINENT"
          : "FORMAL:TEN_GOD:RESOURCE_PROMINENT");
    }
    if (feature.category === "金錢" && (wealthCount >= 3 || companionCount >= 3)) {
      level = "DISTINCTIVE";
      importance = "HIGH";
      ruleIds.push(wealthCount >= 3 ? "FORMAL:TEN_GOD:WEALTH_PROMINENT" : "FORMAL:TEN_GOD:COMPANION_PROMINENT");
    }
    if (feature.category === "感情" && (relationshipClash || relationshipCombine)) {
      level = "DISTINCTIVE";
      importance = "HIGH";
      ruleIds.push(relationshipClash ? "FORMAL:BRANCH:DAY_CLASH" : "FORMAL:BRANCH:DAY_COMBINE");
    }
    if (["學習", "成長", "家庭", "同儕"].includes(feature.category)) {
      level = index <= 2 ? "ENHANCED" : "BASE";
      importance = index <= 2 ? "MEDIUM" : "LOW";
      ruleIds.push(`FORMAL:LIFE_STAGE:${yearAnalysis.lifeStage.kind.toUpperCase()}`);
    }

    const currentItem = yearAnalysis.candidates.find((item) => currentThemes.includes(item.domain) && domains.includes(item.domain));
    const currentTrigger = currentItem ? {
      year: targetYear,
      pillar: yearAnalysis.pillar,
      theme: currentItem.headline,
    } : null;
    if (currentTrigger && importance === "LOW") importance = "MEDIUM";

    const paidDomain = domains.find((domain) => FREE_PAID_CAPABILITY_MAP[domain]) || "core";
    const paidCapabilityId = FREE_PAID_CAPABILITY_MAP[paidDomain];
    return {
      feature_id: `NATAL-${index + 1}-${feature.category}`,
      pattern_template_key: patternKeyForTitle(feature.title),
      ...(feature.title==='收入與實際成果綁得很緊'?{template_key:'results_to_income_conversion'}:{}),
      feature_type: feature.category,
      display_name: feature.title,
      level,
      importance,
      triggered_rule_ids: [...new Set(ruleIds)],
      life_domains: domains,
      strength_summary: copies.strengthSummary,
      risk_summary: copies.riskSummary,
      current_trigger: currentTrigger,
      free_eligible: importance !== "LOW",
      paid_capability_id: isPaidCapabilityAvailable(paidCapabilityId) ? paidCapabilityId : null,
      free_summary: copies.freeSummary,
      source_category: feature.category,
      source_index: index,
    };
  });
}

function selectFreeFeatures(features) {
  const eligible = features.filter((feature) => feature.free_eligible);
  const ranked = [...eligible].sort((a, b) => {
    const importance = IMPORTANCE_RANK[b.importance] - IMPORTANCE_RANK[a.importance];
    if (importance) return importance;
    const level = LEVEL_RANK[b.level] - LEVEL_RANK[a.level];
    if (level) return level;
    if (Boolean(a.current_trigger) !== Boolean(b.current_trigger)) return a.current_trigger ? -1 : 1;
    return a.source_index - b.source_index;
  });
  return (ranked.length ? ranked : features.slice(0, 1)).slice(0, 3);
}

function reportPointRank(a, b) {
  const importance = IMPORTANCE_RANK[b.importance] - IMPORTANCE_RANK[a.importance];
  if (importance) return importance;
  const level = LEVEL_RANK[b.level] - LEVEL_RANK[a.level];
  if (level) return level;
  return a.source_index - b.source_index;
}

function selectDistinctReportPoints(natalFeatures, selectedFeatures) {
  const usedFeatureIds = new Set(selectedFeatures.map((feature) => feature.feature_id));
  const remaining = [...natalFeatures]
    .filter((feature) => !usedFeatureIds.has(feature.feature_id))
    .sort(reportPointRank);
  const risks = remaining
    .filter((feature) => feature.risk_summary)
    .slice(0, 1)
    .map((feature) => ({ feature_id: feature.feature_id, title: feature.display_name, summary: feature.risk_summary }));
  risks.forEach((point) => usedFeatureIds.add(point.feature_id));
  const usedSummaries = new Set(risks.map((point) => point.summary));
  const advantages = remaining
    .filter((feature) => !usedFeatureIds.has(feature.feature_id) && feature.strength_summary && !usedSummaries.has(feature.strength_summary))
    .sort(reportPointRank)
    .slice(0, 2)
    .map((feature) => ({ feature_id: feature.feature_id, title: feature.display_name, summary: feature.strength_summary }));
  return { advantages, risks };
}

function currentTriggerFeatures(currentYear) {
  return currentYear.themes.map((theme, index) => ({
    feature_id: theme.id,
    feature_type: "歲運",
    display_name: theme.title,
    level: "CURRENT_TRIGGER",
    importance: index === 0 ? "HIGH" : "MEDIUM",
    triggered_rule_ids: [`FORMAL:CURRENT_YEAR:${currentYear.pillar}:${theme.domain}`],
    life_domains: [theme.domain],
    strength_summary: theme.positive ? theme.summary : "",
    risk_summary: theme.positive ? "" : theme.summary,
    current_trigger: { year: currentYear.year, pillar: currentYear.pillar, theme: theme.title },
    free_eligible: true,
    paid_capability_id: FREE_PAID_CAPABILITY_MAP.current_year,
    free_summary: theme.summary,
  }));
}

function coreReading(chart, structure) {
  const rootText = structure.roots.length === 0
    ? "原局沒有明顯同類根氣"
    : structure.roots.length === 1
      ? `原局有一處根氣（${structure.roots[0]}）`
      : `原局有${structure.roots.length}處根氣（${structure.roots.join("、")}）`;
  const strengthText = structure.strength === "strong" ? "日元偏強" : structure.strength === "weak" ? "日元偏弱" : "日元力量較平衡";
  const structureName = structure.isJianLu
    ? "建祿格"
    : structure.isKuiGang
      ? "魁罡日結構"
      : `月令主氣為${structure.monthMainGod}`;
  const favorable = structure.favorable.map((element) => ELEMENT_LABEL[element]).join("、");
  const adverse = structure.adverse.map((element) => ELEMENT_LABEL[element]).join("、");
  return {
    title: `${chart.dayMaster}日元，${chart.monthPillar[1]}月月令主氣為${structure.monthMainGod}`,
    structure_name: structureName,
    summary: `${rootText}，整體判斷為${strengthText}。現有正式規則以${favorable}作為較能疏通全局的力量；${adverse}過多時，原有壓力會被放大。`,
    basis: [
      `日元：${chart.dayMaster}`,
      `月令主氣：${structure.monthMainGod}`,
      `根氣：${structure.roots.length}處`,
      `強弱：${strengthText}`,
      `主要結構：${structureName}`,
    ],
    triggered_rule_ids: [
      `FORMAL:DAY_MASTER:${chart.dayMaster}`,
      `FORMAL:MONTH_MAIN:${structure.monthMainGod}`,
      `FORMAL:STRENGTH:${structure.strength.toUpperCase()}`,
      ...(structure.isJianLu ? ["FORMAL:STRUCTURE:JIAN_LU"] : []),
      ...(structure.isKuiGang ? ["FORMAL:STRUCTURE:KUI_GANG"] : []),
    ],
  };
}

function selectPastReviews(chart, structure, years) {
  const ranked = years.map((year) => {
    const analysis = annualCandidates(chart, structure, year);
    return { year, priority: analysis.candidates[0]?.score || 0, domain: analysis.candidates[0]?.domain || "steady", review: publicYearReview(chart, structure, year) };
  }).sort((a, b) => b.priority - a.priority);
  const distinct = ranked.filter((item, index, values) => values.findIndex((candidate) => candidate.review.headline === item.review.headline) === index);
  const pool = distinct.length >= 2 ? distinct : ranked;
  const chosen = pool.slice(0, Math.min(2, pool.length));
  if (pool[2] && pool[2].priority >= 7.5) chosen.push(pool[2]);
  return chosen
    .sort((a, b) => b.year - a.year)
    .map(({ review, domain }) => ({ ...review, triggered_rule_ids: [`FORMAL:PAST_YEAR:${review.pillar}:${domain}`] }));
}

function followUpPrompt(selectedFeatures, currentYear, lifeStage) {
  const distinctive = selectedFeatures.find((feature) => feature.level === "DISTINCTIVE");
  let capabilityId;
  let question;
  if (lifeStage.isMinor) {
    capabilityId = FREE_PAID_CAPABILITY_MAP.learning;
    question = `這項「${selectedFeatures[0]?.display_name || "成長特質"}」在不同成長階段，會怎樣影響學習、家庭與同儕？`;
  } else if (distinctive) {
    capabilityId = FREE_PAID_CAPABILITY_MAP.luck;
    question = `「${distinctive.display_name}」在每一步大運中，什麼時候容易發揮成優勢，什麼時候會轉成壓力？`;
  } else {
    const theme = currentYear.themes[0];
    capabilityId = FREE_PAID_CAPABILITY_MAP.current_year;
    question = `今年的「${theme?.label || "主要主題"}」放進目前大運後，接下來每一年會怎麼發展？`;
  }
  if (!isPaidCapabilityAvailable(capabilityId)) {
    capabilityId = FREE_PAID_CAPABILITY_MAP.core;
    question = "這張命盤的核心結構，放進全部大運後會怎麼變化？";
  }
  const capability = paidCapability(capabilityId);
  return {
    question,
    paid_capability_id: capabilityId,
    paid_available: Boolean(capability?.paid_available),
    answer_promise: capability?.promise || "",
  };
}

function currentStageReading(chart, currentYear, luckOutlooks) {
  const luck = chart.currentMajorLuck;
  const outlook = luck ? luckOutlooks.find((item) => item.index === luck.index) : null;
  const lifeStage = lifeStageForYear(chart, currentYear.year);
  return {
    major_luck: luck ? {
      pillar: luck.pillar,
      start_date: luck.startDate,
      end_date: luck.endDate,
      summary: identitySafeText(outlook?.summary || "目前大運主題已納入今年流年的整體判斷。", "work", lifeStage),
    } : null,
    annual_cycle: { year: currentYear.year, pillar: currentYear.pillar },
    overall: currentYear.overall,
    themes: currentYear.themes,
  };
}

function validateChart(chart) {
  if (!chart || typeof chart !== "object") throw new Error("缺少命盤資料。");
  const pillarPattern = /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/;
  for (const key of ["yearPillar", "monthPillar", "dayPillar", "hourPillar"]) {
    if (!pillarPattern.test(chart[key])) throw new Error("命盤格式不正確。");
  }
  if (!chart.input || !["male", "female"].includes(chart.input.gender)) throw new Error("性別資料不正確。");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(chart.input.birthDate || "") || !/^\d{2}:\d{2}$/.test(chart.input.birthTime || "")) throw new Error("出生日期或時間格式不正確。");
  if (!String(chart.input.birthLocation || "").trim() || String(chart.input.birthLocation).length > 120) throw new Error("出生地資料不正確。");
  if (!String(chart.input.timezone || "").trim() || String(chart.input.timezone).length > 80) throw new Error("時區資料不正確。");
  if (!Number.isFinite(chart.input.latitude) || !Number.isFinite(chart.input.longitude)) throw new Error("出生地座標不正確。");
  if (!Array.isArray(chart.majorLuckCycles) || chart.majorLuckCycles.length < 8) throw new Error("大運資料不完整。");
  if (chart.calculationStatus !== "verified" || chart.dayMaster !== chart.dayPillar[0]) throw new Error("命盤驗證狀態不正確。");
}

export function validatePrivateChart(chart) {
  validateChart(chart);
  return true;
}

function freeUiLanguage(value) {
  if (typeof value === "string") {
    return value
      .replace(/吃虧/g, "受到阻礙")
      .replace(/形成辨識度/g, "形成清楚特色")
      .replace(/辨識度/g, "明確特色")
      .replace(/能夠真正落地/g, "能夠真正做出成果")
      .replace(/正式落地/g, "正式確認")
      .replace(/對外落地/g, "對外形成成果")
      .replace(/落地/g, "實際完成")
      .replace(/底子/g, "基礎");
  }
  if (Array.isArray(value)) return value.map((item) => freeUiLanguage(item));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, freeUiLanguage(item)]));
  }
  return value;
}

export function analyzePrivateChart(chart, targetYear = new Date().getFullYear()) {
  validateChart(chart);
  const structure = calculateStructure(chart);
  const birthYear = Number(chart.input.birthDate.slice(0, 4));
  const pastYears = Array.from({ length: 5 }, (_, index) => targetYear - 5 + index).filter((year) => year >= birthYear);
  const lifeStage = lifeStageForYear(chart, targetYear);
  const rawFeatures = buildFeaturesForYear(chart, structure, targetYear);
  const yearAnalysis = annualCandidates(chart, structure, targetYear);
  const currentYear = buildCurrentYear(chart, structure, targetYear);
  const luckOutlooks = buildLuckOutlooks(chart, structure);
  const natalFeatures = normalizeNatalFeatures(chart, structure, rawFeatures, yearAnalysis, targetYear);
  const selectedFeatures = selectFreeFeatures(natalFeatures);
  const triggerFeatures = currentTriggerFeatures(currentYear);
  const distinctPoints = selectDistinctReportPoints(natalFeatures, selectedFeatures);
  const interpretationAudit = resolveInterpretationLayers({
    formalEntries: [
      { sourceId: "CANGYIGE:FORMAL:CORE", scope: "core", conclusion: coreReading(chart, structure).summary },
      ...selectedFeatures.map((feature) => ({ sourceId: feature.triggered_rule_ids[0], scope: feature.feature_id, conclusion: feature.free_summary })),
    ],
    supplementaryEntries: [],
    requiredScopes: ["core", ...selectedFeatures.map((feature) => feature.feature_id), "BRANCH:TRINE", "BRANCH:MEETING", "BRANCH:PUNISHMENT", "BRANCH:SELF_PUNISHMENT", "BRANCH:DESTRUCTION"],
  });
  return freeUiLanguage({
    version: "FREE_REPORT_V2",
    elementProfile: buildElementProfile(structure, usefulElementReading(structure), lifeStage),
    lifeStage,
    core: coreReading(chart, structure),
    allFeatures: [...natalFeatures, ...triggerFeatures],
    selectedFeatures,
    advantages: distinctPoints.advantages,
    risks: distinctPoints.risks,
    currentStage: currentStageReading(chart, currentYear, luckOutlooks),
    pastReviews: selectPastReviews(chart, structure, pastYears),
    currentYear,
    followUp: followUpPrompt(selectedFeatures, currentYear, lifeStage),
    interpretationAudit: {
      sourcePriority: ["CANGYIGE_FORMAL", "VERIFIED_SUPPLEMENTARY", "GENERAL_REFERENCE"],
      supplementaryApplied: interpretationAudit.appliedSupplementary.map((item) => item.source_id),
      ruleGaps: interpretationAudit.ruleGaps.map((item) => item.id),
      ruleConflicts: interpretationAudit.ruleConflicts.map((item) => item.id),
    },
    paidCapabilities: Object.values(FREE_PAID_CAPABILITY_MAP)
      .filter((id, index, values) => values.indexOf(id) === index && isPaidCapabilityAvailable(id))
      .map((id) => paidCapability(id)),
  });
}

// Read-only adapter input for the separate administrator-only V2 renderer.
// Existing V1 generation, format version and persisted reports remain untouched.
export function paidReportSource(chart, targetYear) {
  validateChart(chart);
  const structure=calculateStructure(chart);
  const window=futureWindow(chart,targetYear);
  const asOfDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const calendarYear=Number(asOfDate.slice(0,4));
  const lichun=chart.annualCycles.find(c=>c.year===calendarYear)?.startAtLichun?.slice(0,10);
  const rollingYear=lichun&&asOfDate<lichun?calendarYear-1:calendarYear;
  return {
    structure: structuredClone(structure),
    v1:analyzePaidChart(chart,targetYear),free:analyzePrivateChart(chart,targetYear),
    currentLuck:window.activeLuck,nextLuck:window.nextLuck,
    luck:paidLuckSections(chart,structure,targetYear),
    luckGods:chart.majorLuckCycles.map(c=>({index:c.index,god:tenGod(chart.dayMaster,c.pillar[0])})),
    rolling:{asOfDate,years:[rollingYear,rollingYear+1].map(year=>{const analysis=annualCandidates(chart,structure,year);return {year,analysis,context:yearContext(analysis)};})},
    years:Array.from({length:5},(_,i)=>{const analysis=annualCandidates(chart,structure,targetYear+i);return {year:targetYear+i,analysis,context:yearContext(analysis),reading:detailedYearSection(chart,structure,targetYear+i)};}),
    useful:usefulElementReading(structure),relationship:relationshipLanguage(chart,structure),
    workAndMoney:careerWealthReading(chart,structure),
  };
}
export const __privateTestOnly = { calculateStructure, annualCandidates, ageInYear, lifeStageForYear, lifeStageForLuckCycle };
