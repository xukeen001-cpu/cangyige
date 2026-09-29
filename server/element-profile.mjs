// Presentation adapter only. Never recomputes natal scores or useful elements.
const LABELS={wood:"木",fire:"火",earth:"土",metal:"金",water:"水"};
const LEVELS=["弱","偏弱","中等","偏強","強"];
export function buildElementProfile(structure,useful,{isMinor=false}={}) {
  const keys=Object.keys(LABELS);
  if(!keys.every(k=>Number.isFinite(structure.scores[k])&&structure.scores[k]>=0)||!(structure.total>0))return null;
  const mean=structure.total/5;
  // Display bands relative to this chart's mean; not new favourable/strength rules.
  const elements=keys.map(key=>{
    const ratio=structure.scores[key]/mean;
    const level=ratio<.5?1:ratio<.85?2:ratio<1.15?3:ratio<1.5?4:5;
    return {key,label:LABELS[key],level,levelLabel:LEVELS[level-1]};
  });
  const primary=useful.primary,secondary=useful.secondary,avoid=useful.avoid;
  if(![primary,secondary,avoid].every(k=>LABELS[k]))return null;
  const dominant=elements.filter(e=>structure.scores[e.key]===Math.max(...Object.values(structure.scores))).map(e=>e.key);
  const focus=structure.thickResource
    ? (isMinor?"你在思考、準備與學習上容易花比較多心力。比起一直增加要求，更重要的是讓學到的東西有機會實際運用。":"你容易把心力放在思考、準備與承擔。比起一直累積，更重要的是讓自己的能力有機會實際發揮。")
    : structure.strength==="weak"?"環境和責任比較容易影響你的狀態。先找到合適的支持，再增加要承擔的事情。"
    : structure.strength==="strong"?"你比較能承擔事情，也有自己的主見。重點不是再多撐一點，而是把力氣用在能做出成果的地方。"
    : "你的承擔能力與外在壓力相對平衡。重點是讓力氣用得順，而不是每一種力量都繼續增加。";
  const special=[];
  if(structure.isJianLu)special.push({name:"建祿",summary:"你比較重視自主，也願意承擔；與人合作時，先把責任與分工說清楚。"});
  if(structure.isKuiGang)special.push({name:"魁罡",summary:"你有主見，遇事比較不服輸。方向選對，比一味堅持更重要。"});
  return {version:"ELEMENT_PROFILE_V1",basis:"existing-weighted-scores",elements,primary,secondary,avoid,
    favorable:[...structure.favorable],adverse:[...structure.adverse],dominant,
    heavy:elements.filter(e=>e.level>=4).map(e=>e.key),special,
    summary:`${dominant.map(k=>LABELS[k]).join("、")}的力量在你的命盤裡最明顯。${focus}對你來說，先用${LABELS[primary]}的力量打開方向，再由${LABELS[secondary]}提供支持；${LABELS[avoid]}過多時則需要節制。`,
    reminder:"五行不是缺什麼就補什麼，真正重要的是整張命盤的平衡。",
    method:"能量條是同一命盤內的相對比較，依既有天干、藏干及月令加權轉為五級，不是百分比，也不等於喜忌。"};
}
