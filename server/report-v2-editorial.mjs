// Editorial guidance applied AFTER the existing formal engine. These are practical
// suggestions, never new divination conditions, auspicious dates or event claims.
import { finishAnnualCopy } from './report-v21-rc-editorial.mjs';
const uniq = xs => [...new Set(xs.filter(Boolean))];
const sentences = text => String(text || '').split(/(?<=[。！？])/u).map(x => x.trim()).filter(Boolean);
const plain = text => String(text || '')
  .replace(/整體不是突然暴起，而是靠方向收斂後逐步見到成果。/g, '')
  .replace(/；這是能把命盤優勢真正做出成果的一步運。/g, '。')
  .replace(/落地/g, '實際完成').replace(/底盤/g, '長期基礎').replace(/暗耗/g, '持續消耗')
  .replace(/正財重點/g, '穩定收入').replace(/偏財重點/g, '額外收入')
  .replace(/原局承接力/g, '你原本的能力與承擔範圍').replace(/原局的財富根基/g, '原本的收入與資源基礎')
  .replace(/財運明顯回落，容易破財/g, '收入起伏與大額支出值得優先留意')
  .replace(/這是明顯破財的一年。/g, '這一年要特別留意資金流失。')
  .replace(/收入自然會跟上/g, '收入較有機會跟上')
  .replace(/賺到的錢比前一年明顯多/g, '收入有改善的空間')
  .replace(/夫妻宮在原局受到沖動，/g, '在親密關係中，')
  .replace(/夫妻宮在原局沒有被明顯沖動，/g, '')
  .replace(/夫妻宮在原局有相合，/g, '在親密關係中，')
  .replace(/歲運/g, '這個階段與今年的變化');

const advice = {
  work: {scene:'遇到新的任務或合作時，先分清「要做什麼」和「誰能決定」。', action:'把交付成果、期限和可用資源寫在同一張清單，再答應新增工作。', avoid:'不要只因為能做，就把別人的責任一起接過來。', keyword:'工作安排'},
  money: {scene:'有新收入、合作分帳或較大支出時，先看最後能留下多少，不只看表面金額。', action:'列出已入帳、待收款和已承諾支出，分開核對；新增投入先訂可承擔上限。', avoid:'不要把尚未收到的款項，當成已經能用的預算。', keyword:'資金留存'},
  relationship: {scene:'若有固定對象，可從時間、金錢與生活分工開始談；目前單身，則觀察對方說法和行動是否一致。', action:'挑一件最近反覆出現的小事，說清自己的需要，和對方約定一個可執行的做法。', avoid:'不要用猜測、冷處理或替對方做決定來代替溝通。', keyword:'關係溝通'},
  family: {scene:'家庭安排變多時，先列出每個人的時間、需要和能承擔的範圍。', action:'把照顧與生活安排具體分工，定期確認是否需要調整。', avoid:'不要把所有家庭責任默默集中到同一個人。', keyword:'家庭支持'},
  learning: {scene:'面對作業、課程或新技能時，先觀察哪個步驟最容易停住。', action:'選一項可觀察的小目標，每週記錄做法和變化，再調整下一步。', avoid:'不要同時加上太多課程，也不要以短期表現替孩子定型。', keyword:'學習節奏'},
  peers: {scene:'和朋友、同學一起做事時，留意自己是否為了融入而答應過多。', action:'練習清楚說出願意做和不願意做的事，必要時請可信任的大人協助。', avoid:'不要用比較、貼標籤或強迫配合來處理人際問題。', keyword:'同儕界線'},
  mobility: {scene:'若要調整住居、工作地點或長期安排，把一次性成本和後續負擔分開看。', action:'先列出不能犧牲的條件，保留一個可退回的替代方案，再決定變動幅度。', avoid:'不要在條件尚未確認前，一次放棄所有原有安排。', keyword:'變動準備'},
  growth: {scene:'日常反應、作息與適應需要一起觀察，不以單次表現判定長期能力。', action:'固定一個可持續的生活節奏，讓照顧者使用一致、清楚的回應方式。', avoid:'不要把短暫的不適應解讀成孩子未來一定如此。', keyword:'穩定成長'},
  method: {scene:'開始新計畫之前，留意自己是否又停在找資料、反覆確認或等待更好的方法。', action:'先做一個可交付的小版本，訂下回看成果的日期，再決定要補哪些細節。', avoid:'不要把準備得更完整，當成一直延後開始的理由。', keyword:'具體成果'},
};
const featureDomain = f => ({性格:'method',做事:'method',工作:'work',金錢:'money',感情:'relationship',人際:'peers',學習:'learning',成長:'growth',家庭:'family',同儕:'peers'})[f.feature_type] || ({性格:'method',做事:'method',工作:'work',金錢:'money',感情:'relationship',學習:'learning',成長:'growth',家庭:'family',同儕:'peers'})[f.life_domains?.[0]] || 'method';
const domainAdvice = (domain, minor) => advice[minor ? ({money:'family',work:'learning',career:'learning',relationship:'peers',mobility:'growth',plans:'learning'})[domain] || domain : domain === 'career' ? 'work' : domain === 'plans' ? 'method' : domain] || advice[minor ? 'growth' : 'method'];
const focusedAction = (text, fallback) => {
  if(/分帳|合夥|人情|同業/.test(text))return ['合作開始前先確認分帳方式、支出由誰核准，以及結束合作時怎麼處理。','不要為了維持交情，接受自己無法承擔的投入或保證。'];
  if(/期限|高壓|責任|權限/.test(text))return ['先和相關的人確認優先順序、可用資源與決策權，再承諾完成時間。','不要在責任不斷增加時，仍把期限和回報當成不能談的事。'];
  if(/作品|成果|專業|服務|產出/.test(text))return ['選出一項最成熟的成果，安排交付、收集回饋與收款的時間，把做完和得到回報接在一起。','不要不停增加新項目，卻沒有追蹤原有成果是否真正被採用。'];
  if(/修改|溝通|制度|意見/.test(text))return ['重要意見先寫成具體方案，列出影響、取捨和可測試的做法，再進入討論。','不要在情緒最高時用否定對方來表達不同看法。'];
  if(/資金|資產|支出|投資|收入/.test(text))return ['先核對支出的時間與可動用資金，再比較不同選項；不把預期收入視為已入帳。','不要讓一筆新的長期支出擠掉必要生活預算。'];
  if(/感情|關係|黏著|信任/.test(text))return ['若有固定對象，具體談一次時間與責任分工；若沒有對象，先觀察互動是否穩定一致，不急著承諾。','不要因為怕失去關係，就略過自己真正介意的條件。'];
  if(/準備|研究|方法|細節/.test(text))return ['替正在準備的事訂一個試行日期，先讓小範圍成果接受回饋，再補足必要細節。','不要每次遇到疑問就全部重來，先確認哪一部分確實需要改。'];
  return [fallback.action,fallback.avoid];
};
const fresh = (id, title, summary, extra = {}) => ({section_id:id,title,headline:'',summary,key_points:[],rule_basis:[],life_manifestations:[],current_luck_effect:'',year_effect:'',suggestions:[],cautions:[],source_rule_ids:[],source_refs:['report-v2-editorial.mjs:editorial-only'],gaps:[],...extra});

export function editReportV2(chapters, source, chart, targetYear) {
  const {free}=source;
  const minor=free.lifeStage.isMinor;
  const natal=free.allFeatures.filter(f=>f.level!=='CURRENT_TRIGGER');
  const find=id=>chapters.find(c=>c.chapter_id===id);
  const life=source.v1.chapters.find(c=>c.number==='02').sections;
  const technical=source.v1.chapters.find(c=>c.number==='01').sections;
  const summary=free.selectedFeatures.slice(0,3);
  find('overview').sections[0].summary='這份命書先從你最明顯的特點開始，再把現在到未來五年的重點連起來。它不是替你決定人生，而是幫你看清哪些做法值得保留、哪些地方需要調整。';
  find('overview').sections[0].title='先記住這三個重點';
  find('overview').sections[0].key_points=summary.map(f=>plain(f.display_name));
  find('overview').sections[1].current_luck_effect=source.currentLuck?`目前在${source.currentLuck.pillar}大運（${source.currentLuck.startDate}—${source.currentLuck.endDate}）。大運是約十年的階段背景，不代表十年每一年都相同。`:'目前尚未進入第一步大運，先看實際成長階段，不套用成人的工作與財務情境。';

  const e=free.elementProfile;
  const labels={wood:'木',fire:'火',earth:'土',metal:'金',water:'水'};
  find('elements').sections[0].key_points.push(`第一用神：${labels[e.primary]}；第二喜神：${labels[e.secondary]}；需要節制：${labels[e.avoid]}。`,
    `${e.heavy.length?'偏重元素':'相對突出元素'}：${(e.heavy.length?e.heavy:e.dominant).map(x=>labels[x]).join('、')}。`,
    ...e.special.map(x=>`${x.name}：${x.summary}`));
  find('useful').sections=[fresh('useful-priority','先支持哪一種力量',`最能支持你的力量是${labels[e.primary]}，其次是${labels[e.secondary]}；${labels[e.avoid]}則需要節制。這不是缺什麼就補什麼，而是看整張命盤如何配合。`,{
    key_points:[`第一用神：最優先幫助整體運作的力量，是${labels[e.primary]}。`,`第二喜神：在第一項之外，能帶來支持的力量，是${labels[e.secondary]}。`,`需要節制：${labels[e.avoid]}並非生活中完全不能出現，而是不要把同類壓力繼續加重。`],
    rule_basis:[source.useful.reason],source_refs:['private-analysis.mjs:usefulElementReading','element-profile.mjs:buildElementProfile'],
    suggestions:minor?['先改善生活與學習安排，再談顏色或其他文化偏好。']:['先把這份解讀用在工作方式、資源配置和關係安排，不靠購買物品代替改變。'],
  })];
  // Character chapter owns the fuller feature text; overview only carries titles.
  find('personality').sections=natal.filter(f=>['性格','做事','人際','成長','學習','同儕'].some(x=>f.feature_id.includes(x))).slice(0,3).map(f=>fresh(`trait-${f.feature_id}`,f.display_name,plain(f.free_summary),{
    source_rule_ids:f.triggered_rule_ids,source_refs:['private-analysis.mjs:normalizeNatalFeatures'],
  }));
  if(!find('personality').sections.length) find('personality').sections=[fresh('trait-core','你的做事方式',plain(free.core.summary),{source_rule_ids:free.core.triggered_rule_ids})];

  for(const [id,index,domain] of [['wealth',1,minor?'family':'money'],['career',0,minor?'learning':'work'],['relationships',2,minor?'peers':'relationship']]) {
    const s=find(id).sections[0], a=advice[domain];
    s.title=minor?life[index].heading.split('｜')[0]:({wealth:'賺得進來，也要留得下來',career:'把能力放在適合的位置',relationships:'你在關係裡需要什麼'})[id];
    s.summary=plain(life[index].body);
    if(id==='relationships'&&!minor){s.summary=plain(source.relationship.style);s.life_manifestations=[plain(source.relationship.interaction)];s.rule_basis=[life[index].body.split('。').slice(0,2).join('。')+'。'];}
    else s.life_manifestations=[a.scene];
    s.key_points=uniq(life[index].bullets||[]).map(plain);
    s.suggestions=[a.action];s.cautions=[a.avoid];
  }

  const current=find('current-luck').sections[0], next=find('next-luck').sections[0];
  for(const [s,cycle] of [[current,source.currentLuck],[next,source.nextLuck]]){
    if(!cycle)continue;
    const stageMinor=Number(cycle.endAge)<20;
    const risk=s.cautions[0]||'';
    const domain=/學習|課業|學校/.test(risk)?'learning':/家庭|照顧/.test(risk)?'family':/感情|關係/.test(risk)?'relationship':/財|收入|支出|分帳|現金/.test(risk)?'money':/工作|職場/.test(risk)?'work':'method';
    const a=domainAdvice(domain,stageMinor);
    const rawSummary=s.summary;
    const advantage=s.key_points[0]?.replace(/^能凸顯的優勢：/,'').replace(/。$/,'');
    const god=source.luckGods.find(x=>x.index===cycle.index)?.god;
    const focus=!stageMinor&&({食神:{answer:'把拿手的事做成穩定、能被信任的成果。',scene:'比起不斷換題目，這個階段更值得把專業整理成作品、服務流程或固定交付，讓品質可以被重複驗證。能否換成收入，仍要看實際需求、定價與收款，不是做得好就一定有人買單。',action:'挑一項已成熟的服務或作品，寫下品質標準、交付週期與收款條件；先完成一輪，再根據客戶回饋改善。',avoid:'不要只顧把東西做得更完整，卻一直沒有交付、報價或確認對方是否需要。'},傷官:{answer:'讓別人看見你與原有做法不同的價值。',scene:'這個階段不只問能不能穩定完成，更要問：你的觀點、內容或方法，和別人有什麼不同？創新的空間增加時，也要讓合作的人理解改變的理由，避免有了好點子，卻在表達方式上增加阻力。',action:'把一個新觀點做成小型提案或內容測試，先讓明確的受眾使用與回饋，再決定是否擴大或改變原有方法。',avoid:'不要為了顯得不同就推翻所有舊做法，也不要把直接否定別人當成展現能力。'}})[god];
    s.summary=focus?focus.answer:advantage?`這一步可運用的優勢是${advantage}。`:plain(s.summary);
    s.key_points=s.key_points.slice(1).map(plain);s.cautions=s.cautions.map(plain);
    s.life_manifestations=[...(focus?[focus.scene]:[]),plain(rawSummary)];
    const [action,avoid]=stageMinor?[a.action,a.avoid]:focusedAction(rawSummary+' '+risk,a);
    s.suggestions=[focus?.action||action];s.cautions.push(focus?.avoid||avoid);
    s.rule_basis=[`此階段採用${cycle.pillar}大運，並沿用原命盤喜忌與既有衝合判斷；不是單看大運的一個五行。`];
    s.gaps=s.gaps.filter(g=>g!=='LUCK_DOMAIN_DEPTH_PENDING');
  }
  // Layer natal domains beside the decade's strongest issue; do not manufacture
  // separate auspicious/adverse labels for domains the source did not evaluate.
  find('current-luck').sections.push(fresh('current-priorities',minor?'這個階段怎麼陪伴':'把階段重點放回生活',minor?'這段時間的安排，仍要回到學習、家庭支持與真實適應情況，不用成人收入或婚姻標準衡量。':'你原本的做事方式不會因換運就消失。先看這一步最明顯的機會與代價，再調整承擔範圍，而不是同時重啟所有計畫。',{
    key_points:[`${minor?'學習':'工作'}：${plain(sentences(life[0].body)[0])}`,`${minor?'家庭':'金錢'}：${plain(sentences(life[1].body)[0])}`,`${minor?'互動':'感情'}：${plain(minor?sentences(life[2].body)[0]:source.relationship.style)}`],
    rule_basis:['以上三項是原命盤的長期傾向；本章上段才是目前大運帶來的增減，沒有另造分領域吉凶分數。'],
    source_refs:['private-analysis.mjs:paidLifeSections','private-analysis.mjs:paidLuckSections'],
  }));
  if(source.nextLuck){
    find('next-luck').sections.push(fresh('luck-difference','從現在，走向下一個階段',`${source.nextLuck.startDate} 是下一步大運的交接日期，不代表當天所有生活事件都同時改變。`,{
      key_points:[`現在先處理：${plain(current.cautions[0]||current.summary)}`,`下一步更要留意：${plain(next.cautions[0]||next.summary)}`],
      suggestions:[`交接前先盤點仍在持續的${minor?'學習、家庭與生活安排':'工作、合作與固定支出'}，分清哪些值得延續、哪些需要重新談條件。`],
      rule_basis:['差異取自兩步大運各自既有的優勢與風險，不把交運日期當成單一事件的保證。'],source_refs:['private-analysis.mjs:paidLuckSections'],
    }));
  }

  find('years').sections=source.years.map(({year,analysis,reading,context})=>{
    const top=analysis.candidates[0], isMinor=analysis.lifeStage.isMinor;
    const domains=isMinor?[['學習與成長',['learning','growth','work','career']],['家庭與資源',['family','money']],['同儕與互動',['peers','relationship']]]:[['工作',['work','career']],['財務',['money']],['感情與家庭',['relationship','family']]];
    const domainTexts=domains.map(([label,keys])=>{
      const matches=analysis.candidates.filter(c=>keys.includes(c.domain));
      return `${label}：${matches.length?uniq(matches.map(c=>plain(c.detail))).join(' '):'今年此領域不是主要引動重點。'}`;
    });
    const untriggered=domains.filter(([,keys])=>!analysis.candidates.some(c=>keys.includes(c.domain))).map(([label])=>label);
    const a=domainAdvice(top.domain,isMinor);
    const transition=reading.bullets.find(x=>x.startsWith('交運節點'));
    const yearReason=isMinor?reading.body.replace(top.headline+'。','').replace(top.detail,'').trim():context;
    const [action,avoid]=isMinor?[a.action,a.avoid]:focusedAction(top.headline+' '+top.detail,a);
    const secondary=analysis.candidates.find(c=>c!==top&&c.domain!=='stagnation')||analysis.candidates[1];
    const distinctive=secondary?`；也要留意${plain(secondary.headline)}`:'';
    const luckIndex=chart.majorLuckCycles.findIndex(c=>c.index===analysis.luck?.index);
    const luckSupport=luckIndex>=0?plain(sentences(source.luck[luckIndex].body)[0]):'';
    let annualAction=action,annualAvoid=avoid;
    if(!isMinor&&analysis.candidates.some(c=>c.headline==='資金壓力明顯增加')){
      annualAction='把合作分帳與可能的大筆支出放進同一份資金表，先保留必要生活預算，再決定能承擔多少新計畫。';
      annualAvoid='不要在原有支出尚未釐清時，又同時答應新的投入與長期付款。';
    }else if(!isMinor&&top.domain==='money'&&analysis.candidates.some(c=>c.domain==='relationship')){
      annualAction='先核對一筆最容易產生爭議的共同支出或分帳；涉及伴侶時，一起把金錢、時間和責任安排說清楚。';
      annualAvoid='不要因為金額或分工不好意思談，就默默承擔，最後把不滿留在關係裡。';
    }else if(!isMinor&&analysis.annualGod==='正官'&&top.domain==='career'){
      annualAction='檢查正在承擔的固定責任、合約與流程，找出一項反覆卡住的步驟，和有決定權的人確認可調整的範圍。';
      annualAvoid='不要把流程變多當成只能忍耐；也不要未確認條件，就答應長期增加責任。';
    }
    return fresh(`year-${year}`,`${year} 年・${analysis.pillar}`,`為什麼是這個主題：${plain(yearReason||reading.body)}${luckSupport?`放在${analysis.luck.pillar}階段來看，${luckSupport}`:''}${secondary?`本年還同時出現「${plain(secondary.headline)}」的訊號，所以不能只看單一好壞。`:''}`,{
      headline:plain(top.headline)+distinctive,key_points:domainTexts,
      life_manifestations:analysis.candidates.filter(c=>!domains.some(([,keys])=>keys.includes(c.domain))).map(c=>plain(c.detail)),
      current_luck_effect:`階段背景：${analysis.luck?`${analysis.luck.pillar}大運（${analysis.luck.startDate}—${analysis.luck.endDate}）`:'尚未起運，以成長階段為主'}。`,
      year_effect:transition?plain(transition):'',
      suggestions:[`${year} 年最值得做的一件事：${annualAction}`],cautions:[`${year} 年最需要避免的一件事：${annualAvoid}`],
      rule_basis:[`本年${analysis.pillar}，天干與地支主氣對應${analysis.annualGod}、${analysis.branchGod}（描述力量與日主的關係）。`,
        `先以原命盤喜忌為基礎，加入所處大運與流年的共同影響；${analysis.reinforcesLuck?'今年會加強原有階段主題。':'今年與大運並非單純同向放大。'}`,
        ...analysis.candidates.slice(0,3).map(c=>`既有判斷：${c.headline}`),
        ...(untriggered.length?[`${untriggered.join('、')}：目前沒有足夠依據列為本年主要變動；沒有列出，不等於保證沒有變化。`]:[])],
      source_refs:['private-analysis.mjs:annualCandidates','private-analysis.mjs:yearContext'],
      gaps:['SOURCE_DOCUMENT_RULE_MAPPING_PENDING',...domains.filter(([,keys])=>!analysis.candidates.some(c=>keys.includes(c.domain))).map(([label])=>`YEAR_${year}_${label}_NO_DISTINCT_TRIGGER`)],
    });
  });

  const choices=natal.filter(f=>f.risk_summary).slice(0,3);
  find('patterns').sections=choices.map((f,i)=>{
    const domain=featureDomain(f), a=domainAdvice(domain,minor);
    const [action,avoid]=minor?[a.action,a.avoid]:focusedAction(f.free_summary,a);
    return fresh(`pattern-${f.feature_id}`,`問題 ${i+1}｜${f.display_name}`,plain(f.risk_summary),{
      life_manifestations:[a.scene],suggestions:[action],cautions:[avoid],
      rule_basis:[f.strength_summary],source_rule_ids:f.triggered_rule_ids,source_refs:['private-analysis.mjs:normalizeNatalFeatures'],
    });
  });
  if(choices.length<3){
    const candidates=minor?[life[1].body,life[2].body]:[source.workAndMoney.money,source.relationship.interaction];
    for(const text of candidates){
      if(find('patterns').sections.length>=3)break;
      const a=domainAdvice(/關係|感情|互動/.test(text)?'relationship':'money',minor);
      find('patterns').sections.push(fresh(`pattern-existing-${find('patterns').sections.length}`,'日常中值得持續觀察的課題',plain(text),{
        suggestions:[minor?a.action:focusedAction(text,a)[0]],source_refs:['private-analysis.mjs:paidLifeSections'],
        rule_basis:['這一項沿用既有生活領域解讀，作為觀察題目，不宣稱某件事情必然反覆發生。'],
      }));
    }
  }
  const actions=uniq(source.rolling.years.flatMap(y=>y.analysis.candidates.map(c=>c.domain))).map(d=>domainAdvice(d,minor));
  for(const f of choices)actions.push(domainAdvice(featureDomain(f),minor));
  const selected=[...new Map(actions.map(a=>[a.keyword,a])).values()].slice(0,3);
  for(const key of minor?['learning','family','growth']:['work','money','relationship'])if(selected.length<3&&!selected.includes(advice[key]))selected.push(advice[key]);
  find('actions').sections=[fresh('actions-do','三件值得開始的事','把年度方向換成可以執行的小步驟。以下是行動整理，不是新增加的事件預測。',{suggestions:selected.map(a=>a.action)}),
    fresh('actions-avoid','三件先不要做的事','先減少最容易反覆消耗自己的做法。',{cautions:selected.map(a=>a.avoid)}),
    fresh('actions-keywords','接下來十二個月的三個提醒',selected.map(a=>a.keyword).join('・'),{key_points:['每隔一段時間，回看實際成果與負擔，再決定是否加碼或調整。'],cautions:['以本次解讀年份及下一年度方向作行動參考，不推定逐月吉凶或保證事件發生時間。']})];
  const start=source.rolling.asOfDate;
  const [sy,sm,sd]=start.split('-').map(Number);
  const anniversaryDay=Math.min(sd,new Date(Date.UTC(sy+1,sm,0)).getUTCDate());
  const end=new Date(Date.UTC(sy+1,sm-1,anniversaryDay)-86400000).toISOString().slice(0,10);
  const boundary=chart.annualCycles.find(c=>c.year===source.rolling.years[1].year)?.startAtLichun?.slice(0,10);
  find('actions').headline=`從 ${start} 到 ${end}，以產生命書當天起算十二個月。年度交接以立春為準，不將國曆元旦當成命理換年，也不推定逐月吉凶。`;
  const periods=source.rolling.years.map(({year,analysis,context},i)=>{
    const top=analysis.candidates[0],a=domainAdvice(top.domain,analysis.lifeStage.isMinor);
    const dates=i===0?`${start} 起，至下一次立春前`:`${boundary||'下一年度立春'} 起，至 ${end}`;
    return fresh(`actions-period-${i}`,`${i===0?'前段':'後段'}主要課題｜${dates}`,`${plain(top.headline)}。${plain(top.detail)}${plain(context)}`,{
      current_luck_effect:`${year} 年的階段背景：${analysis.luck?analysis.luck.pillar+'大運':'尚未起運'}。`,
      suggestions:[`${i===0?'先完成一輪，再檢查結果':'接續前段成果，重新核對條件'}：${a.action}`],
      source_refs:['private-analysis.mjs:annualCandidates','private-analysis.mjs:yearContext'],
      rule_basis:[`本段取自${year}年既有綜合判斷；不是每月事件預言。`],
    });
  });
  find('actions').sections.push(...periods);
  find('actions').sections.sort((a,b)=>Number(!a.section_id.startsWith('actions-period'))-Number(!b.section_id.startsWith('actions-period')));
  find('actions').sections.find(s=>s.section_id==='actions-keywords').key_points=[`前段先看：${plain(source.rolling.years[0].analysis.candidates[0].headline)}。`,`立春後回看：${plain(source.rolling.years[1].analysis.candidates[0].headline)}。`,`十二個月內以${source.rolling.years[0].analysis.luck?.pillar||'實際成長'}階段為背景；擴大投入前，確認已有成果、資源與承擔能力。`];
  // Concise distant luck; retain original rule result, never infer new fate.
  for(let i=0;i<find('luck-table').sections.length;i++){
    const s=find('luck-table').sections[i],cycle=chart.majorLuckCycles[i];
    s.key_points=[plain(sentences(source.luck[i].body)[0])];
  }
  find('technical').sections.push(fresh('technical-glossary','閱讀用語','日主：用出生日天干代表命盤中的自己。大運：約十年的階段背景。流年：某一年的變化。十神：其他力量與日主的關係分類，不是神明。',{
    key_points:['月令：出生節氣月份的季節背景。通根：某種力量在地支中有支持。透干：地支中的力量也出現在天干。喜忌：此命盤較需要支持或節制的力量，不是現實生活的絕對好壞。'],
  }));
  find('technical').sections[1].rule_basis=[technical[2].body];
  find('technical').sections[1].summary='完整結構依據收錄在下方，供需要了解專業判斷的讀者查閱。';
  // Keep jargon-only judgments in their appendix, not in body chapters.
  for(const c of chapters)for(const s of c.sections){
    s.summary=plain(s.summary);s.key_points=uniq(s.key_points.map(plain));
    s.suggestions=uniq(s.suggestions.map(plain));s.cautions=uniq(s.cautions.map(plain));
    s.life_manifestations=uniq(s.life_manifestations.map(plain));
  }
  // Annual readings must stand alone. Only remove repetition inside a section;
  // never replace a supported conclusion with a reference to another year.
  finishAnnualCopy(chapters, source);
  return chapters;
}
