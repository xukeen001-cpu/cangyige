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
    candidates.push(positive
      ? candidate("career", 5.5 + annualEffect + amplifier, true, "事業位置提升", "工作責任和可見度上升，適合爭取職位、正式合作或更大的專案。")
      : candidate("career", 6 + Math.abs(annualEffect) + amplifier, false, "工作壓力明顯增加", "任務、期限和管理要求一起變重，容易出現被催、被管或必須硬扛的情況。"));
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

  if (structure.luPositions.length && CLASHES[annualBranch] === structure.luBranch) {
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
      title: "主見很強，不喜歡被人替你做決定",
      body: "你認定目標後會持續推進，面對壓力也不容易退讓。工作和關係裡最在意的是能力、效率和實際結果，遇到反覆或含糊的人會明顯失去耐心。",
    });
  } else if (structure.strength === "strong") {
    features.push({ category: "性格", title: "抗壓能力強，習慣自己掌握節奏", body: "你遇到問題通常先自己處理，不喜歡過度依賴別人。優點是可靠，缺點是容易把別人的責任也接到自己身上。" });
  } else if (structure.strength === "weak") {
    features.push({ category: "性格", title: "觀察力強，但環境會明顯影響狀態", body: "你很快能看懂別人和局勢，選擇合適團隊時表現很好；長期處在壓力大、支持少的環境裡，行動力會明顯下降。" });
  } else {
    features.push({ category: "性格", title: "做事能進能退，重視實際條件", body: "你不會只憑情緒作決定，會先看資源和後果。真正決定之後執行穩定，但前期比較需要確認方向。" });
  }

  if (structure.thickResource) {
    features.push({ category: "做事", title: "想得周全，但容易準備過頭", body: "你擅長吸收資料、整理方法和處理複雜問題，別人會覺得你可靠。不過考慮過多時，行動會變慢，最需要的是設定期限後直接執行。" });
    features.push({ category: "工作", title: "適合靠專業能力、作品或專案變現", body: "你不是只靠每天拿時間換錢的類型。把知識做成作品、專案、顧問方案或產品，更容易一次拿到一筆比較明顯的收入。" });
  } else if (structure.strength === "strong") {
    features.push({ category: "工作", title: "適合負責結果，不適合長期只做配合", body: "你在目標明確、可以主導執行的工作裡發揮更好。職位沒有決定權卻要承擔全部責任時，消耗會很快。" });
  } else {
    features.push({ category: "工作", title: "需要穩定支持，才容易持續做大", body: "你不是沒有能力，而是資源、團隊和工作制度對結果影響很大。有人補足執行或資源後，發展速度會明顯提升。" });
  }

  if (structure.strength === "strong") {
    features.push({ category: "金錢", title: "你的收入更偏專案型，不是單靠固定薪水", body: "有作品、專案或業務成果時，收入會一次進來一筆；事情沒有推出去時，收入起伏也會比一般人明顯。" });
  } else {
    features.push({ category: "金錢", title: "賺錢機會不少，但承接能力決定結果", body: "面對大專案時，合作、現金流和執行資源比機會本身更重要。規模擴得太快，反而容易讓收入變成壓力。" });
  }

  const spouseGod = tenGod(chart.dayMaster, HIDDEN[chart.dayPillar[1]][0]);
  if (["七殺", "正官"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情裡容易遇到強勢、有要求的對象", body: "你會被能力強、行動明確的人吸引，但關係穩定後，誰做決定、誰承擔責任會成為重點。界限不清時，壓力感會越來越明顯。" });
  } else if (["偏印", "正印"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情表達偏實際，重視可靠和照顧", body: "你不會只靠浪漫判斷關係，更看重對方能不能理解你、處理現實問題。心裡在意時會主動承擔，但不一定經常說出來。" });
  } else if (["偏財", "正財"].includes(spouseGod)) {
    features.push({ category: "感情", title: "感情和現實生活結合得很緊", body: "你確認關係時會直接考慮生活安排、經濟和未來規劃。對方是否願意一起建設生活，比一時的情緒更重要。" });
  } else {
    features.push({ category: "感情", title: "感情需要清楚溝通，最怕長期猜測", body: "你在關係裡重視真實反應和行動一致。話沒有說明白時容易各自堅持，越早講清需求，關係越穩定。" });
  }

  const current = chart.currentMajorLuck;
  if (current) {
    const stemEffect = elementEffect(structure, STEM_META[current.pillar[0]][0]);
    const branchEffect = elementEffect(structure, BRANCH_ELEMENT[current.pillar[1]]);
    const currentPositive = stemEffect + branchEffect > 0;
    features.push(currentPositive
      ? { category: "歲運", title: `${current.startDate.slice(0, 4)} 至 ${current.endDate.slice(0, 4)} 是整體上升期`, body: "這十年更適合擴大專業成果、建立事業位置和增加收入來源。主動推出作品或專案，比等待別人安排更有利。" }
      : { category: "歲運", title: `${current.startDate.slice(0, 4)} 至 ${current.endDate.slice(0, 4)} 要先穩住基礎`, body: "這十年責任和消耗偏大，擴張速度不宜過快。先控制成本、關係負擔和長期承諾，結果會比硬撐更好。" });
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
      summary = "這十年的財務消耗明顯，容易經歷收入回落、投資失誤或資產持續減少，不適合高風險擴張。";
    } else if (effect >= 2.5) {
      summary = ["偏財", "正財"].includes(stemGod)
        ? "這十年財運明顯走強，適合發展業務、增加收入來源和累積資產。"
        : "這十年事業和收入往上走，做專案、推作品、擴大業務都比以前容易見到成果。";
    } else if (effect <= -2.5) {
      summary = ["七殺", "正官"].includes(stemGod)
        ? "這十年工作壓力和責任明顯加重，職位可能提高，但身體與關係消耗也會變大。"
        : "這十年阻力多，錢和精力會被長期事務佔住，擴張過快就容易把已經賺到的再花出去。";
    } else {
      summary = effect >= 0
        ? "這十年前半段先換方向，後半段開始見到成果，收入會隨著新方向穩定下來。"
        : "這十年前半段還能維持，後半段消耗會加重，事業和資金都不適合同時擴大。";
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
    career: "工作職責和曝光度會上升，可以藉由重要任務建立位置，但要同步爭取相應權限與回報。",
    work: "把現有專業成果做成明確專案或服務，能在壓力中保住實際產出。",
    money: "先收回分散資金、控制大額投入，現金留存會比盲目擴張更好。",
    relationship: "把關係中的現實條件和未來安排一次談清，能結束長期反覆。",
    mobility: "主動選擇要保留的方向，能把被動變化轉成新的發展路徑。",
  };
  return {
    year,
    pillar: analysis.pillar,
    opportunity: positive?.detail || opportunityFallback[primary.domain] || "集中完成一件最重要的事，成果會比同時鋪開多個計畫更明顯。",
    risk: negative?.detail || "發展速度加快後，最大的風險是同時答應太多事情，造成時間和資金分散。",
    attention: primary.domain === "money" ? "現金流與大額支出" : primary.domain === "relationship" ? "感情關係與現實安排" : primary.domain === "career" || primary.domain === "work" ? "工作責任與選擇" : "長期計畫與執行節奏",
    trend: `${primary.headline}。${primary.detail}`,
  };
}

function paidChapter(number, title, lead, sections) {
  return { number, title, lead, sections: sections.filter((section) => section?.heading && section?.body) };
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

function yearSections(chart, structure, startYear, count) {
  return Array.from({ length: count }, (_, index) => publicYearReview(chart, structure, startYear + index))
    .map((year) => ({ heading: `${year.year} 年 · ${year.pillar}`, body: `${year.headline}。 ${year.summary.replace(`${year.year} 年，`, "")}${year.details.length ? ` ${year.details.join(" ")}` : ""}` }));
}

export function analyzePaidChart(chart, targetYear = new Date().getFullYear()) {
  validateChart(chart);
  const structure = calculateStructure(chart);
  const features = buildFeatures(chart, structure);
  const luckOutlooks = buildLuckOutlooks(chart, structure);
  const currentLuck = chart.currentMajorLuck;
  const currentLuckOutlook = currentLuck ? luckOutlooks.find((item) => item.index === currentLuck.index) : null;
  const currentYear = buildCurrentYear(chart, structure, targetYear);
  const relationship = relationshipLanguage(chart, structure);
  const futureAnalyses = Array.from({ length: 4 }, (_, index) => {
    const year = targetYear + index;
    return { year, ...annualCandidates(chart, structure, year) };
  });
  const moneyYears = futureAnalyses
    .map((item) => ({ year: item.year, candidate: item.candidates.find((candidateItem) => candidateItem.domain === "money") }))
    .filter((item) => item.candidate)
    .slice(0, 3);
  const relationshipYears = futureAnalyses
    .map((item) => ({ year: item.year, candidate: item.candidates.find((candidateItem) => candidateItem.domain === "relationship") }))
    .filter((item) => item.candidate)
    .slice(0, 3);
  const specialStructure = structure.isKuiGang
    ? `日柱${chart.dayPillar}屬於魁罡結構，主見、承擔與不服輸會比一般人突出。這種命格最怕力量被打散，工作與人生方向都需要明確主軸。`
    : structure.luPositions.length
      ? `命局帶有日主根氣，遇到合適的大運時，做事與累積成果的速度會明顯提高；根氣若受沖，則要優先守住事業與現金流基礎。`
      : "命局不靠單一特殊格局成立，重點在月令、通根與五行流通的整體配合。";

  const chapters = [
    paidChapter("01", "命盤總覽",
      `你的四柱是${chart.yearPillar}、${chart.monthPillar}、${chart.dayPillar}、${chart.hourPillar}，日主為${chart.dayMaster}。`,
      [
        { heading: "排盤資料", body: `出生資料為 ${chart.input.birthDate} ${chart.input.birthTime}，${chart.input.birthLocation}，${chart.input.gender === "male" ? "男命" : "女命"}。本次${chart.input.useTrueSolarTime ? `採用真太陽時 ${chart.trueSolarTime?.slice(11, 16) || ""}` : "未採用真太陽時"}；目前大運為${currentLuck?.pillar || "尚未起運"}，流年為${currentYear.pillar}。` },
        { heading: "命局核心", body: `${strengthLanguage(structure)}。${specialStructure}` },
        { heading: "五行流動", body: dominantLanguage(structure) },
      ]),
    paidChapter("02", "核心性格與命格特質",
      features[0]?.body || "你的性格與做事方式，需要放在整體命局與當前大運中一起看。",
      features.map((feature) => ({ heading: feature.title, body: feature.body }))),
    paidChapter("03", "事業與發展方向",
      structure.strength === "strong"
        ? "你適合對結果負責、能掌握方法與節奏的工作，不適合長期只有責任卻沒有決定權。"
        : "你的能力能不能放大，與團隊、制度、資源和合作方式高度相關；選對環境比單純硬撐更重要。",
      [
        { heading: "工作模式", body: structure.strength === "strong" ? "適合主導專案、專業服務、業務開發或能明確看見成果的職位。職責模糊、反覆配合卻無法決策的工作，最容易讓你消耗。" : "適合在規則清楚、資源能銜接的環境發展。與其同時扛下全部工作，不如讓專業、執行與資源各有負責人。" },
        { heading: "創業與合作", body: structure.strength === "strong" ? "若要創業，權責與分帳必須先寫清楚；不建議只因感情或交情就做五五合夥。你更適合自己掌握核心，再用合作補足資源。" : "若要創業，先確認團隊、現金流與執行支援是否到位。合適的合作能讓你承接更大機會，但不適合在資源不足時獨自硬撐。" },
        { heading: "目前發展階段", body: currentLuckOutlook?.summary || "目前仍在起運前，先建立能力與資源基礎，比急著擴大更重要。" },
        { heading: `${targetYear} 年工作重點`, body: `${currentYear.trend} 可把重心放在「${currentYear.attention}」，先完成最重要的一件事。` },
      ]),
    paidChapter("04", "財運與財富模式",
      moneyMode(chart, structure),
      [
        { heading: "主要賺錢方式", body: moneyMode(chart, structure) },
        { heading: "守財與風險", body: structure.strength === "strong" ? "收入增加時，最需要防的是合夥分帳、人情支出、重複投入與同時開太多項目。真正的財富差異在於最後能留下多少。" : "規模擴張前要先看現金流、時間與團隊承接能力。收入看起來增加，但如果成本、責任與週轉一起放大，最後仍可能留不住錢。" },
        ...(moneyYears.length ? moneyYears.map(({ year, candidate }) => ({ heading: `${year} 年財務訊號`, body: candidate.detail })) : [{ heading: "近四年財務節奏", body: "目前四年內沒有單獨被財星強烈引動的年份，收入仍以事業成果與原有方向的累積為主，不宜只等待一次性的偏財機會。" }]),
      ]),
    paidChapter("05", "感情、婚姻與伴侶",
      relationship.style,
      [
        { heading: "你的感情模式", body: relationship.style },
        { heading: "關係穩定度", body: relationship.interaction },
        { heading: "現實相處重點", body: "感情好壞不能只看一個桃花或一個夫妻宮。真正要確認的是：對方帶來的是支持還是壓力、生活安排能否落地，以及重要年份裡雙方是否願意把問題說清楚。" },
        ...(relationshipYears.length ? relationshipYears.map(({ year, candidate }) => ({ heading: `${year} 年感情訊號`, body: candidate.detail })) : [{ heading: "近期感情節奏", body: "近四年感情不是最強的主引動，關係變化更可能跟工作、居住安排或責任調整一起出現。" }]),
      ]),
    paidChapter("06", "大運人生走勢",
      currentLuck ? `你目前在${currentLuck.pillar}大運（${currentLuck.startDate} 至 ${currentLuck.endDate}）。${currentLuckOutlook?.summary || ""}` : "你目前尚未進入第一步大運。",
      chart.majorLuckCycles.map((cycle) => ({
        heading: `${cycle.startDate.slice(0, 4)}—${cycle.endDate.slice(0, 4)} · ${cycle.pillar}${cycle.isCurrent ? "（目前）" : ""}`,
        body: luckOutlooks.find((item) => item.index === cycle.index)?.summary || "這一步大運需要回到原局喜忌與實際生活階段判斷。",
      }))),
    paidChapter("07", "關鍵流年與近期機會",
      `大運決定十年環境，流年負責把具體事件引動出來。以下直接列出 ${targetYear - 3} 至 ${targetYear + 4} 年最明顯的主題。`,
      yearSections(chart, structure, targetYear - 3, 8)),
    paidChapter("08", "人生重點總結",
      `你的命盤重點不是單一吉凶，而是如何把「${features[0]?.title || "命局主軸"}」用在對的環境與時間。`,
      [
        { heading: "最能發揮的優勢", body: features.slice(0, 2).map((feature) => `${feature.title}：${feature.body}`).join(" ") },
        { heading: "最需要處理的課題", body: `${dominantLanguage(structure)} ${relationship.interaction}` },
        { heading: "目前最重要的選擇", body: `${currentYear.trend} 今年先處理${currentYear.attention}，不要讓次要事情分散資源。` },
        { heading: "接下來的方向", body: currentLuckOutlook?.summary || "先建立穩定基礎與清楚方向，等大運環境轉強時再放大成果。" },
      ]),
  ];

  return {
    generatedAt: new Date().toISOString(),
    ruleVersion: "藏易閣個人規則庫 V1.0",
    chapters,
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
