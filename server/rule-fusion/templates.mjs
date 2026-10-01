// Grammatical composition, not a new astrology rule. Variables are evidence text.
import {EXTRA_VARIANTS} from './copy-variants.mjs';
export const TEMPLATE_VERSION='SLOT-RENDERER-2.2';
export const SLOT_TYPES=Object.freeze(Object.fromEntries(['TITLE','LABEL','DATE','FACT','SUMMARY','NARRATIVE','ADVICE','CAUTION','TRANSITION'].map(x=>[x,x])));
export const TEMPLATES = Object.freeze({
  title:['{{title}}'], conclusion:['{{main_conclusion}}'], reason:['{{supporting_reason}}'],
  manifestation:['{{manifestation}}'],action:['{{action}}'],risk:['{{risk}}'],transition:['{{transition}}'],
  'topic-composition':['{{main_conclusion}}'], 'luck-composition':['{{main_conclusion}}'], 'annual-composition':['{{supporting_reason}}'],
});
// Actual semantic variants: each means the same supported claim; no added event.
export const CLAIM_VARIANTS = [
 ...EXTRA_VARIANTS,
 ['合作分帳、人情支出和同業競爭一起增加。不是賺不到錢，而是錢很難留在自己手上。',
  '收入之外，合作分配、人情往來與同業競爭會壓縮留存；進帳多，不代表最後能留下的錢也多。',
  '金錢重點在留存：分帳、人情成本與競爭需要一起計入，不能只看收入金額。'],
 ['顧慮和準備工作增加，容易卡在流程、文件或反覆確認，行動速度下降。',
  '推進較容易被準備程序拖住。文件、流程與重複核對會占去時間，讓真正開始的速度慢下來。',
  '做事前需要確認的環節增加；若一直停在流程和文件，行動就容易被延後。'],
 ['今年此領域不是主要引動重點。',
  '這一年的主要變化不集中在此領域。',
  '就目前可確認的訊號，這不是此年的主要課題。'],
 ['不要把尚未收到的款項，當成已經能用的預算。',
  '預算先以實際入帳為準，尚未收回的款項另列。',
  '待收款還不是可動用資金，承諾支出前先分開計算。'],
 ['不要把準備得更完整，當成一直延後開始的理由。',
  '需要準備，也要有開始的期限，別讓補細節成為持續延後的原因。',
  '準備與執行應分開安排，不必等到每個細節都齊全才開始。'],
];
const normal=s=>String(s).replace(/[\s，。；：！？、（）「」『』]/g,'');
const gramCache=new Map();
function grams(s){
 if(gramCache.has(s))return gramCache.get(s);
 const value=new Set(Array.from({length:Math.max(0,s.length-1)},(_,i)=>s.slice(i,i+2)));
 gramCache.set(s,value);if(gramCache.size>2500)gramCache.delete(gramCache.keys().next().value);
 return value;
}
export function similarity(a,b) {
  a=normal(a);b=normal(b);
  if(!a||!b)return 0;
  if(a===b)return 1;
  const x=grams(a),y=grams(b);
  return 2*[...x].filter(g=>y.has(g)).length/(x.size+y.size||1);
}
export class CopyContext {
  constructor(seed=0){this.seed=seed;this.used=[];this.scopes=new Map();this.changes=[];this.unresolved=[];}
  select(text, scope, threshold=.88) {
    if(!text)return text;
    // Preserve year/domain labels, compose only the supported sentence within.
    const prefix=String(text).match(/^(?:為什麼是這個主題：|工作：|財務：|感情與家庭：|同儕與互動：|放在.{2}階段來看，|\d{4} 年最(?:值得做|需要避免)的一件事：)/u)?.[0]||'';
    if(prefix)return prefix+this.select(text.slice(prefix.length),scope,threshold);
    const parts=String(text).match(/[^。！？]+[。！？]?/gu)||[];
    if(parts.length>1)return parts.map(p=>this.select(p,scope,threshold)).join('');
    // Preserve a natural first occurrence. No seeded rotation or decoration.
    const duplicate=this.used.some(s=>similarity(s,text)>=threshold);
    if(!duplicate){this.used.push(text);const local=this.scopes.get(scope)||[];local.push(text);this.scopes.set(scope,local);return text;}
    const group=CLAIM_VARIANTS.find(xs=>xs.includes(text));
    const candidates=group||[text];
    const local=this.scopes.get(scope)||[];
    const ranked=candidates.map((candidate,index)=>({candidate,index,local:Math.max(0,...local.map(s=>similarity(s,candidate))),score:Math.max(0,...this.used.map(s=>similarity(s,candidate)))}))
      .sort((a,b)=>a.local-b.local||a.score-b.score||a.index-b.index);
    const choice=ranked[0];
    if(choice.candidate!==text)this.changes.push({scope,original:text,replacement:choice.candidate});
    if(choice.score>=threshold&&normal(text).length>=16)this.unresolved.push({scope,text:choice.candidate,similarity:choice.score,reason:group?'ALL_SUPPORTED_VARIANTS_SIMILAR':'NO_REVIEWED_SEMANTIC_VARIANT'});
    if(text)this.used.push(choice.candidate);
    local.push(choice.candidate);this.scopes.set(scope,local);
    return choice.candidate;
  }
  slot(type,text,scope) {
    if(!Object.hasOwn(SLOT_TYPES,type))throw new Error('UNKNOWN_SLOT:'+type);
    return type==='NARRATIVE'?this.select(text,scope):text;
  }
  compose(key,variables,index=0) {
    if(!Object.hasOwn(TEMPLATES,key))throw new Error('UNKNOWN_TEMPLATE');
    return TEMPLATES[key][0].replace(/{{(\w+)}}/g,(_,k)=>{
      if(!Object.hasOwn(variables,k))throw new Error('TEMPLATE_VARIABLE_MISSING:'+k);
      return variables[k]||'';
    });
  }
}
export function sentenceAudit(chapters, free=null) {
  const entries=chapters.flatMap(c=>c.sections.flatMap(s=>[s.headline,s.summary,...s.key_points,...s.life_manifestations,...s.suggestions,...s.cautions]
    .flatMap(t=>String(t||'').split(/(?<=[。！？])/u).map(text=>({chapter:c.chapter_id,section:s.section_id,text:text.trim()}))).filter(x=>normal(x.text).length>=16)));
  const duplicates=[];
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
    const a=entries[i],b=entries[j],score=similarity(a.text,b.text);
    if(score<.88)continue;
    let kind='cross-chapter';
    if(a.section===b.section)kind='same-section';
    else if(a.chapter===b.chapter)kind=a.chapter==='years'?'annual-years':a.chapter==='actions'?'twelve-months':a.chapter==='patterns'?'patterns':'same-chapter';
    duplicates.push({kind,score:Number(score.toFixed(3)),first:a.section,second:b.section,text:a.text});
  }
  const freeSentences=free?JSON.stringify(free).match(/[^"。！？]+[。！？]/g)||[]:[];
  const overlap=entries.filter(e=>freeSentences.some(s=>similarity(s,e.text)>=.88)).map(e=>({section:e.section,text:e.text}));
  return {threshold:.88,checkedSentences:entries.length,duplicates,free_paid_overlap:overlap,
    note:'共享命局事實與五行答案允許一致；無已核對替代表達時保留結論並揭露，不為去重刪除或編造事件。'};
}
