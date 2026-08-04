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
const FEATURE_CATEGORY = ["性格", "做事", "工作", "金钱", "感情", "人际"];

function previousElement(element) {
  return Object.keys(GENERATES).find((key) => GENERATES[key] === element);
}

function tenGod(dayStem, otherStem) {
  if (dayStem === otherStem) return "比肩";
  const [dayElement, dayPolarity] = STEM_META[dayStem];
  const [otherElement, otherPolarity] = STEM_META[otherStem];
  const samePolarity = dayPolarity === otherPolarity;
  if (dayElement === otherElement) return samePolarity ? "比肩" : "劫财";
  if (GENERATES[dayElement] === otherElement) return samePolarity ? "食神" : "伤官";
  if (CONTROLS[dayElement] === otherElement) return samePolarity ? "偏财" : "正财";
  if (CONTROLS[otherElement] === dayElement) return samePolarity ? "七杀" : "正官";
  return samePolarity ? "偏印" : "正印";
}

function annualPillar(year) {
  const stems = "甲乙丙丁戊己庚辛壬癸";
  const branches = "子丑寅卯辰巳午未申酉戌亥";
  const index = ((year - 1984) % 60 + 60) % 60;
  return `${stems[index % 10]}${branches[index % 12]}`;
}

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
  if (["七杀", "正官"].includes(monthMainGod) && roots.length === 0 && supportRatio < 0.47) strength = "weak";

  const dominantElement = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
  const isKuiGang = KUI_GANG.has(chart.dayPillar);
  const isMetalKuiGang = METAL_KUI_GANG.has(chart.dayPillar);
  const thickResource = dominantElement === resourceElement && scores[resourceElement] / total >= 0.38;
  let favorable;
  let adverse;

  if (strength === "weak") {
    favorable = [resourceElement, dayElement];
    adverse = [officerElement, wealthElement];
    if (["食神", "伤官"].includes(monthMainGod)) favorable = [dayElement, resourceElement];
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
    luBranch, luPositions,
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

function candidate(domain, score, positive, headline, detail) {
  return { domain, score, positive, headline, detail };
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
  const combinedEffect = annualEffect + luckEffect;
  const candidates = [];
  const clashesLuckLu = Boolean(luck && CLASHES[annualBranch] === luck.pillar[1] && luck.pillar[1] === structure.luBranch);
  const positive = combinedEffect > 0 && !clashesLuckLu;
  const sameAsLuck = luck && (annualElement === luckStemElement || branchElement === luckBranchElement);
  const amplifier = sameAsLuck ? 1.5 : 0;

  const wealthGods = new Set(["偏财", "正财"]);
  const companionGods = new Set(["比肩", "劫财"]);
  const outputGods = new Set(["食神", "伤官"]);
  const officerGods = new Set(["七杀", "正官"]);
  const resourceGods = new Set(["偏印", "正印"]);

  if (wealthGods.has(annualGod) || wealthGods.has(branchGod)) {
    candidates.push(positive
      ? candidate("money", 6 + annualEffect + amplifier, true, "财运转好，收入明显增加", "财运转好，事业创作、新项目或额外收入开始有成果，赚到的钱比前一年明显多。")
      : candidate("money", 6 + Math.abs(annualEffect) + amplifier, false, "财运不好，钱留不下来", "这一年钱进得慢、出得快，支出和投入都增加，最后真正留在手上的钱不多。"));
    const isRelationshipStar = chart.input.gender === "male";
    if (isRelationshipStar) candidates.push(positive
      ? candidate("relationship", 4.8 + amplifier, true, "感情机会增加", "这一年认识对象、确认关系或把感情往前推进的机会明显增加。")
      : candidate("relationship", 4.8 + Math.abs(annualEffect), false, "感情牵扯增多", "感情里会谈到现实条件、金钱或责任，关系压力比甜蜜感更突出。"));
  }

  if (companionGods.has(annualGod) || companionGods.has(branchGod)) {
    const isAdverse = structure.strength === "strong" || annualEffect < 0;
    candidates.push(isAdverse
      ? candidate("money", 5.6 + Math.abs(annualEffect) + amplifier, false, "赚得到钱，但大部分留不住", "合作分账、人情支出和同业竞争一起增加。不是赚不到钱，而是钱很难留在自己手上。")
      : candidate("work", 4 + annualEffect, true, "合作力量增加", "这一年靠团队、朋友或同业资源推进事情，比单独处理更快。"));
  }

  if (outputGods.has(annualGod) || outputGods.has(branchGod)) {
    candidates.push(positive
      ? candidate("work", 5.3 + annualEffect + amplifier, true, "事业成果变多", "作品、方案、专业表达或新项目更容易做出成绩，并带动后续收入。")
      : candidate("work", 4.7 + Math.abs(annualEffect), false, "付出多、成果慢", "事情做得不少，但反复修改和沟通增加，成果兑现速度低于预期。"));
  }

  if (officerGods.has(annualGod) || officerGods.has(branchGod)) {
    candidates.push(positive
      ? candidate("career", 5.5 + annualEffect + amplifier, true, "事业位置提升", "工作责任和可见度上升，适合争取职位、正式合作或更大的项目。")
      : candidate("career", 6 + Math.abs(annualEffect) + amplifier, false, "工作压力明显增加", "任务、期限和管理要求一起变重，容易出现被催、被管或必须硬扛的情况。"));
  }

  if (resourceGods.has(annualGod) || resourceGods.has(branchGod)) {
    candidates.push(positive
      ? candidate("support", 4.5 + annualEffect, true, "学习与贵人运较好", "有人提供资源、方法或机会，进修、证照和长期准备能够真正落地。")
      : candidate("stagnation", 4.8 + Math.abs(annualEffect), false, "事情推进变慢", "顾虑和准备工作增加，容易卡在流程、文件或反复确认，行动速度下降。"));
  }

  const positions = ["family", "work", "relationship", "plans"];
  structure.branches.forEach((branch, index) => {
    if (CLASHES[annualBranch] === branch) {
      if (index === 0) candidates.push(candidate("family", 7, false, "家庭或居住安排有变化", "家中责任、居住环境或与长辈有关的安排需要重新处理。"));
      if (index === 1) candidates.push(candidate("work", 8, false, "工作出现明显变动", "团队、职位、工作内容或办公环境发生调整，不会只是维持原状。"));
      if (index === 2) candidates.push(candidate("relationship", 8.5, false, "感情关系有一次大变动", "这一年感情会有一次大的分合或重谈：不稳定的关系容易结束，稳定关系也会把现实问题正面谈开。"));
      if (index === 3) candidates.push(candidate("plans", 6.5, false, "原定计划被重新安排", "未来规划、副业、搬迁或子女相关安排出现临时改变。"));
    }
    if (COMBINES[annualBranch] === branch) {
      if (index === 2) candidates.push(positive
        ? candidate("relationship", 7, true, "感情关系明显靠近", "这一年更容易确认关系、谈婚论嫁，或遇到愿意稳定相处的人。")
        : candidate("relationship", 6, false, "感情关系变得黏着", "关系会加深，但现实责任和牵制也增加，处理不好会有进退两难。"));
      if (index === 1) candidates.push(positive
        ? candidate("work", 5.5, true, "工作合作正式落地", "新的合作、客户或职位安排得到确认，事情从讨论进入执行。")
        : candidate("work", 5, false, "工作被合作关系牵制", "表面有合作机会，但条件、责任或资源分配限制较多。"));
    }
    if (HARMS[annualBranch] === branch) {
      const label = positions[index];
      if (label === "relationship") candidates.push(candidate("relationship", 5.8, false, "感情里出现暗耗", "表面没有大冲突，但信任、沟通或现实安排持续消耗关系。"));
      if (label === "work") candidates.push(candidate("work", 5.5, false, "工作推进受到暗中阻力", "沟通看似顺利，执行时却反复受阻，需要防止责任不清。"));
    }
  });

  if (luck && CLASHES[annualBranch] === luck.pillar[1]) {
    const clashesLu = luck.pillar[1] === structure.luBranch;
    if (clashesLu) {
      candidates.push(candidate("money", 15, false, "财运明显回落，容易破财", "这是明显破财的一年。收入起伏大，大额支出多，投资或扩张最容易把钱亏掉。"));
      candidates.push(candidate("mobility", 8.5, false, "生活与工作变动很大", "工作地点、团队、合作方式或居住环境出现明显调整，整年较为奔波。"));
    } else {
      candidates.push(candidate("mobility", 7.5, false, "这一年变动幅度较大", "原本稳定的安排被打破，工作、环境或长期计划需要重新选择。"));
    }
  }

  if (structure.luPositions.length && CLASHES[annualBranch] === structure.luBranch) {
    candidates.push(candidate("money", 9.5, false, "财运出现明显损耗", "原局的财富根基被冲动，容易出现收入下降、投资失误或持续性支出。"));
  }

  const earthStorageClash = (annualBranch === "辰" && structure.branches.includes("戌"))
    || (annualBranch === "戌" && structure.branches.includes("辰"))
    || (annualBranch === "丑" && structure.branches.includes("未"))
    || (annualBranch === "未" && structure.branches.includes("丑"));
  if (earthStorageClash) {
    candidates.push(positive
      ? candidate("money", 7.2, true, "资金与资产被明显调动", "这一年会处理一笔较大的钱、资产、项目投入或长期财务安排，结果总体有利。")
      : candidate("money", 7.4, false, "资金压力明显增加", "一笔较大的支出、投资或家庭财务安排被启动，现金留存明显减少。"));
  }

  if (STEM_COMBINES[annualStem] && structure.stems.includes(STEM_COMBINES[annualStem])) {
    if (wealthGods.has(annualGod)) candidates.push(candidate("money", 6.5, false, "有赚钱机会，但钱不容易落袋", "项目和合作谈得不少，但条件多、分账多、到账慢，表面金额会比最后真正拿到的多。"));
    if ((chart.input.gender === "male" && wealthGods.has(annualGod)) || (chart.input.gender === "female" && officerGods.has(annualGod))) {
      candidates.push(candidate("relationship", 6.2, true, "感情关系被明显引动", "这一年会把关系确定、现实条件和未来安排谈得更具体。"));
    }
  }

  if (chart.input.gender === "female" && (officerGods.has(annualGod) || officerGods.has(branchGod))) {
    candidates.push(positive
      ? candidate("relationship", 5.5, true, "感情机会增加", "这一年更容易遇到明确对象、确定关系，伴侣也能带来实际帮助。")
      : candidate("relationship", 5.5, false, "感情压力增加", "关系里控制、责任和现实压力变重，不适合勉强维持表面稳定。"));
  }

  if (!candidates.length) {
    const fallbackPositive = combinedEffect >= 0;
    candidates.push(fallbackPositive
      ? candidate("steady", 3, true, "整体发展平稳", "这一年没有特别大的破坏，按原有方向持续推进，成果以累积为主。")
      : candidate("steady", 3, false, "整体进展偏慢", "这一年主要是处理旧问题和控制消耗，不适合同时开启太多新计划。"));
  }

  const unique = [];
  for (const item of candidates.sort((a, b) => b.score - a.score)) {
    if (!unique.some((existing) => existing.domain === item.domain && existing.headline === item.headline)) unique.push(item);
  }
  return { pillar, combinedEffect, candidates: unique };
}

function publicYearReview(chart, structure, year) {
  const analysis = annualCandidates(chart, structure, year);
  const primary = analysis.candidates[0];
  const secondary = analysis.candidates.find((item) => item.domain !== primary.domain) || analysis.candidates[1];
  const details = secondary ? [secondary.detail] : [];
  const summary = `${year} 年，${primary.detail}`;
  return { year, pillar: analysis.pillar, headline: primary.headline, summary, details };
}

function buildFeatures(chart, structure) {
  const features = [];
  if (structure.isKuiGang) {
    features.push({
      category: "性格",
      title: "主见很强，不喜欢被人替你做决定",
      body: "你认定目标后会持续推进，面对压力也不容易退让。工作和关系里最在意的是能力、效率和实际结果，遇到反复或含糊的人会明显失去耐心。",
    });
  } else if (structure.strength === "strong") {
    features.push({ category: "性格", title: "抗压能力强，习惯自己掌握节奏", body: "你遇到问题通常先自己处理，不喜欢过度依赖别人。优点是可靠，缺点是容易把别人的责任也接到自己身上。" });
  } else if (structure.strength === "weak") {
    features.push({ category: "性格", title: "观察力强，但环境会明显影响状态", body: "你很快能看懂别人和局势，选择合适团队时表现很好；长期处在压力大、支持少的环境里，行动力会明显下降。" });
  } else {
    features.push({ category: "性格", title: "做事能进能退，重视实际条件", body: "你不会只凭情绪作决定，会先看资源和后果。真正决定之后执行稳定，但前期比较需要确认方向。" });
  }

  if (structure.thickResource) {
    features.push({ category: "做事", title: "想得周全，但容易准备过头", body: "你擅长吸收资料、整理方法和处理复杂问题，别人会觉得你可靠。不过考虑过多时，行动会变慢，最需要的是设定期限后直接执行。" });
    features.push({ category: "工作", title: "适合靠专业能力、作品或项目变现", body: "你不是只靠每天拿时间换钱的类型。把知识做成作品、项目、顾问方案或产品，更容易一次拿到一笔比较明显的收入。" });
  } else if (structure.strength === "strong") {
    features.push({ category: "工作", title: "适合负责结果，不适合长期只做配合", body: "你在目标明确、可以主导执行的工作里发挥更好。职位没有决定权却要承担全部责任时，消耗会很快。" });
  } else {
    features.push({ category: "工作", title: "需要稳定支持，才容易持续做大", body: "你不是没有能力，而是资源、团队和工作制度对结果影响很大。有人补足执行或资源后，发展速度会明显提升。" });
  }

  if (structure.strength === "strong") {
    features.push({ category: "金钱", title: "你的收入更偏项目型，不是单靠固定工资", body: "有作品、项目或业务成果时，收入会一次进来一笔；事情没有推出去时，收入起伏也会比一般人明显。" });
  } else {
    features.push({ category: "金钱", title: "赚钱机会不少，但承接能力决定结果", body: "面对大项目时，合作、现金流和执行资源比机会本身更重要。规模扩得太快，反而容易让收入变成压力。" });
  }

  const spouseGod = tenGod(chart.dayMaster, HIDDEN[chart.dayPillar[1]][0]);
  if (["七杀", "正官"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情里容易遇到强势、有要求的对象", body: "你会被能力强、行动明确的人吸引，但关系稳定后，谁做决定、谁承担责任会成为重点。界限不清时，压力感会越来越明显。" });
  } else if (["偏印", "正印"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情表达偏实际，重视可靠和照顾", body: "你不会只靠浪漫判断关系，更看重对方能不能理解你、处理现实问题。心里在意时会主动承担，但不一定经常说出来。" });
  } else if (["偏财", "正财"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情和现实生活结合得很紧", body: "你确认关系时会直接考虑生活安排、经济和未来规划。对方是否愿意一起建设生活，比一时的情绪更重要。" });
  } else {
    features.push({ category: "感情", title: "感情需要清楚沟通，最怕长期猜测", body: "你在关系里重视真实反应和行动一致。话没有说明白时容易各自坚持，越早讲清需求，关系越稳定。" });
  }

  const current = chart.currentMajorLuck;
  if (current) {
    const stemEffect = elementEffect(structure, STEM_META[current.pillar[0]][0]);
    const branchEffect = elementEffect(structure, BRANCH_ELEMENT[current.pillar[1]]);
    const currentPositive = stemEffect + branchEffect > 0;
    features.push(currentPositive
      ? { category: "岁运", title: `${current.startDate.slice(0, 4)} 至 ${current.endDate.slice(0, 4)} 是整体上升期`, body: "这十年更适合扩大专业成果、建立事业位置和增加收入来源。主动推出作品或项目，比等待别人安排更有利。" }
      : { category: "岁运", title: `${current.startDate.slice(0, 4)} 至 ${current.endDate.slice(0, 4)} 要先稳住基础`, body: "这十年责任和消耗偏大，扩张速度不宜过快。先控制成本、关系负担和长期承诺，结果会比硬撑更好。" });
  }
  return features.slice(0, 5).map(({ category, title, body }) => ({ category, title, body }));
}

function buildLuckOutlooks(chart, structure) {
  return chart.majorLuckCycles.map((cycle) => {
    const stemElement = STEM_META[cycle.pillar[0]][0];
    const branchElement = BRANCH_ELEMENT[cycle.pillar[1]];
    const effect = elementEffect(structure, stemElement) + elementEffect(structure, branchElement) * 1.3;
    const clashesNatalLu = CLASHES[cycle.pillar[1]] === structure.luBranch && structure.luPositions.length > 0;
    const stemGod = tenGod(chart.dayMaster, cycle.pillar[0]);
    let summary;
    if (clashesNatalLu) {
      summary = "这十年的财务消耗明显，容易经历收入回落、投资失误或资产持续减少，不适合高风险扩张。";
    } else if (effect >= 2.5) {
      summary = ["偏财", "正财"].includes(stemGod)
        ? "这十年财运明显走强，适合发展业务、增加收入来源和累积资产。"
        : "这十年事业和收入往上走，做项目、推作品、扩大业务都比以前容易见到成果。";
    } else if (effect <= -2.5) {
      summary = ["七杀", "正官"].includes(stemGod)
        ? "这十年工作压力和责任明显加重，职位可能提高，但身体与关系消耗也会变大。"
        : "这十年阻力多，钱和精力会被长期事务占住，扩张过快就容易把已经赚到的再花出去。";
    } else {
      summary = effect >= 0
        ? "这十年前半段先换方向，后半段开始见到成果，收入会随着新方向稳定下来。"
        : "这十年前半段还能维持，后半段消耗会加重，事业和资金都不适合同时扩大。";
    }
    return { index: cycle.index, pillar: cycle.pillar, summary };
  });
}

function buildCurrentYear(chart, structure, year) {
  const analysis = annualCandidates(chart, structure, year);
  const positive = analysis.candidates.find((item) => item.positive);
  const negative = analysis.candidates.find((item) => !item.positive);
  const primary = analysis.candidates[0];
  const opportunityFallback = {
    career: "工作职责和曝光度会上升，可以借重要任务建立位置，但要同步争取相应权限与回报。",
    work: "把现有专业成果做成明确项目或服务，能在压力中保住实际产出。",
    money: "先收回分散资金、控制大额投入，现金留存会比盲目扩张更好。",
    relationship: "把关系中的现实条件和未来安排一次谈清，能结束长期反复。",
    mobility: "主动选择要保留的方向，能把被动变化转成新的发展路径。",
  };
  return {
    year,
    pillar: analysis.pillar,
    opportunity: positive?.detail || opportunityFallback[primary.domain] || "集中完成一件最重要的事，成果会比同时铺开多个计划更明显。",
    risk: negative?.detail || "发展速度加快后，最大的风险是同时答应太多事情，造成时间和资金分散。",
    attention: primary.domain === "money" ? "现金流与大额支出" : primary.domain === "relationship" ? "感情关系与现实安排" : primary.domain === "career" || primary.domain === "work" ? "工作责任与选择" : "长期计划与执行节奏",
    trend: `${primary.headline}。${primary.detail}`,
  };
}

function validateChart(chart) {
  if (!chart || typeof chart !== "object") throw new Error("缺少命盘资料。");
  const pillarPattern = /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/;
  for (const key of ["yearPillar", "monthPillar", "dayPillar", "hourPillar"]) {
    if (!pillarPattern.test(chart[key])) throw new Error("命盘格式不正确。");
  }
  if (!chart.input || !["male", "female"].includes(chart.input.gender)) throw new Error("性别资料不正确。");
  if (!Array.isArray(chart.majorLuckCycles) || chart.majorLuckCycles.length < 8) throw new Error("大运资料不完整。");
}

export function analyzePrivateChart(chart, targetYear = new Date().getFullYear()) {
  validateChart(chart);
  const structure = calculateStructure(chart);
  return {
    features: buildFeatures(chart, structure),
    pastReviews: Array.from({ length: 5 }, (_, index) => targetYear - 5 + index).map((year) => publicYearReview(chart, structure, year)),
    currentYear: buildCurrentYear(chart, structure, targetYear),
    luckOutlooks: buildLuckOutlooks(chart, structure),
  };
}

export const __privateTestOnly = { calculateStructure, annualCandidates };
