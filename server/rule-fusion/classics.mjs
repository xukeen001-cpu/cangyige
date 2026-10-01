// Ancient original excerpts only. No modern translator/commentator text.
// Operational conditions below are deliberately narrower than the original.
// These records supplement explanations; they never recalculate useful elements.
export const CLASSIC_VERSION = 'CLASSICS-2026-10-01.2';
export const CLASSICAL_RULE_SCHEMA={
  $schema:'https://json-schema.org/draft/2020-12/schema',type:'object',
  required:['rule_id','source_title','author','chapter','original_text','modern_explanation','tags','domain','applicable_conditions','exclusions','priority','strength','source_confidence','source_url','review_status'],
  properties:{
    rule_id:{type:'string'},source_title:{type:'string'},author:{type:'string'},chapter:{type:'string'},
    original_text:{type:'string'},modern_explanation:{type:'string'},source_url:{type:'string',format:'uri'},
    tags:{type:'array',items:{type:'string'}},domain:{type:'array',items:{type:'string'}},
    applicable_conditions:{type:'array',minItems:1},exclusions:{type:'array'},
    priority:{type:'integer',minimum:0,maximum:100},strength:{type:'integer',minimum:1,maximum:5},
    source_confidence:{enum:['high','medium','low']},review_status:{enum:['verified-transcription','pending-edition']},
  },
};
const condition = (path, value, op = 'eq') => ({path, op, value});
const base = {
  source_confidence: 'medium', rights: 'public-domain-original',
  verified_at: '2026-10-01', verified_by: 'original-excerpt-web-check',
  priority: 40, strength: 2, review_status: 'verified-transcription',
  edition: '公開電子原文；未宣稱完成版本校勘',
  exclusions: [condition('unsupportedStructure', true)],
  effect: 'explanation-only', relation: 'supports',
};
export const CLASSICAL_RULES = [
  {...base, rule_id:'CL-SMT-RESOURCE-01', source_title:'三命通會', author:'萬民英',
    chapter:'卷六・論印綬', source_url:'https://zh.wikisource.org/zh-hant/三命通會/卷六',
    original_text:'金賴土生，土厚而金遭埋沒。',
    modern_explanation:'支持金的土過多時，不宜再把增加支持當成唯一方向；仍需依全局判斷如何讓力量發揮。',
    tags:['印重','土厚金埋'], domain:['overview','personality','career'],
    applicable_conditions:[condition('dayElement','metal'),condition('thickResource',true),condition('dominantElement','earth')],
    allowed_claims:['這張命盤的支持力量已較集中，重點不只是再增加準備，而是讓已有能力實際發揮。']},
  {...base, rule_id:'CL-YHZP-LUCK-01', source_title:'淵海子平', author:'傳徐大升編；本電子本編纂歸屬待核',
    chapter:'卷三・論大運', source_url:'https://sajumania.com/ebook/to01-06/to01-06-03-19.htm',
    corroborating_source_url:'https://zh.wikisource.org/zh-hant/淵海子平',
    original_text:'須隨格局喜忌推之，不可執一',
    modern_explanation:'大運不能只按某個干支一概論吉凶，須回到命局結構與喜忌。',
    tags:['大運','喜忌'], domain:['current-luck','next-luck','years'],
    applicable_conditions:[condition('hasLuck',true),condition('hasUseful',true)],
    source_confidence:'medium',
    edition:'兩處公開原文核對此短摘；尚未完成底本校勘',
    source_warning:'維基文庫全本明示來源與完整性待補；本條僅採另一本卷三論大運原文交叉核對的短摘，不以此推定全書均已核實。',
    effect:'method-guard',allowed_claims:[]},
  {...base, rule_id:'CL-ZPZQ-MONTH-01', source_title:'子平真詮', author:'沈孝瞻',
    chapter:'卷一・八、論用神', source_url:'https://donglishuzhai.net/chapter/3721.html',
    original_text:'八字用神，專求月令，以日干配月令地支，而生尅不同，格局分焉。',
    modern_explanation:'此處用神屬月令格局語境，不能直接等同於現代扶抑用神；只用於確認必須連同月令看全局。',
    tags:['月令','語義區分'], domain:['overview','useful','technical'],
    applicable_conditions:[condition('monthMainGod',['正官','七殺','正印','偏印','食神','傷官','正財','偏財','比肩','劫財'],'in'),condition('hasUseful',true)],
    effect:'method-guard',allowed_claims:[]},
  {...base, rule_id:'CL-DTS-STRENGTH-01', source_title:'滴天髓', author:'傳京圖、劉基；作者歸屬存異',
    chapter:'衰旺論', source_url:'https://zh.wikisource.org/zh-hant/滴天髓/12',
    original_text:'能知衰旺之真機，其於立命之奧，思過半矣。',
    modern_explanation:'不能只數五行個數便下判斷；本系統仍以既有月令、通根與整體強弱結果為準。',
    tags:['旺衰','整體結構'], domain:['elements','useful','technical'],
    applicable_conditions:[condition('strength',['strong','weak','balanced'],'in'),condition('hasUseful',true)],
    effect:'method-guard',allowed_claims:[]},
  {...base, rule_id:'CL-QTBJ-GENG-SI-01', source_title:'窮通寶鑑', author:'余春台整理；據公開電子本題名',
    chapter:'三夏庚金・四月庚金', source_url:'https://zh.wikisource.org/zh-hant/穷通宝鉴',
    original_text:'四月庚金，須用壬丙戊，但非拘執先後，宜分病用藥。',
    modern_explanation:'同樣是庚金生巳月，也不能把調候用法硬套成統一喜忌。本條保留不同語境，若與自有喜忌不同，列為待核而不覆蓋。',
    tags:['調候','庚金','巳月'], domain:['useful'],
    applicable_conditions:[condition('dayMaster','庚'),condition('monthBranch','巳'),condition('hasUseful',true)],
    relation:'context-difference',effect:'conflict-review',allowed_claims:[]},
  {...base, rule_id:'CL-SFTK-RESOURCE-01', source_title:'神峰通考', author:'張楠',
    chapter:'病藥說類', source_url:'https://zh.wikisource.org/zh-hant/神峰通考',
    original_text:'如金日干，則為土厚埋金',
    modern_explanation:'只在既有程式同時確認金日主、印重、土偏重且木為喜用時，補充疏通而非一味增加支持的說明；不以病藥比喻預測疾病。',
    tags:['病藥','印重'], domain:['overview','career','useful'],
    applicable_conditions:[condition('dayElement','metal'),condition('thickResource',true),condition('dominantElement','earth'),condition('favorable','wood','contains')],
    allowed_claims:['先把累積的想法轉成具體成果，比繼續增加準備更切合這張命盤的方向。']},
];
function at(value, path) {return path.split('.').reduce((x,k)=>x && Object.hasOwn(x,k)?x[k]:undefined,value);}
export function matches(facts, c) {
  const value=at(facts,c.path);
  if(value===null||value===undefined)return false;
  if(c.op==='eq')return JSON.stringify(value)===JSON.stringify(c.value);
  if(c.op==='in')return Array.isArray(c.value)&&c.value.includes(value);
  return c.op==='contains'&&Array.isArray(value)&&value.includes(c.value);
}
export function validateClassics(records=CLASSICAL_RULES) {
  const ids=new Set();
  for(const r of records) {
    for(const field of ['rule_id','source_title','author','chapter','original_text','modern_explanation','source_url','source_confidence'])
      if(typeof r[field]!=='string'||!r[field].trim())throw new Error('CLASSICAL_FIELD_REQUIRED:'+field);
    if(ids.has(r.rule_id))throw new Error('DUPLICATE_CLASSICAL_ID');
    ids.add(r.rule_id);
    if(!r.source_url.startsWith('https://')||!r.applicable_conditions.length||!Array.isArray(r.exclusions))throw new Error('CLASSICAL_CONDITIONS_REQUIRED');
    if(!Array.isArray(r.tags)||!r.domain?.length||!Number.isInteger(r.priority)||r.priority<0||r.priority>100||!Number.isInteger(r.strength)||r.strength<1||r.strength>5||!['high','medium','low'].includes(r.source_confidence))throw new Error('CLASSICAL_SCHEMA_INVALID');
    for(const c of [...r.applicable_conditions,...r.exclusions])
      if(!['eq','in','contains'].includes(c.op)||!c.path)throw new Error('CLASSICAL_OPERATOR_INVALID');
  }
  return records;
}
export function retrieveClassics(facts, records=CLASSICAL_RULES) {
  validateClassics(records);
  return records.filter(r=>r.review_status==='verified-transcription'&&r.applicable_conditions.every(c=>matches(facts,c))&&!r.exclusions.some(c=>matches(facts,c)));
}
