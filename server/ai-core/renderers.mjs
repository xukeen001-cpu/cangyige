// Server-only projections. Never return a Master Judgment or rule library to FREE clients.
function readable(master,allowPreview){if(master.status!=='validated'&&!allowPreview)throw new Error('JUDGMENT_NOT_RELEASED');if(master.validation.errors.length)throw new Error('JUDGMENT_INVALID');}
function grouped(master,domain){const ids=new Set(master.fusion.filter(f=>f.domain===domain).map(f=>f.topic_id));return master.judgments.topics.filter(t=>ids.has(t.topic_id)).sort((a,b)=>b.priority-a.priority||a.topic_id.localeCompare(b.topic_id));}
const publicText=t=>({title:t.headline.text,text:t.explanation.text});
const publicElements=m=>({elements:m.five_elements.elements,primary:m.useful_elements.primary,secondary:m.useful_elements.secondary,avoid:m.useful_elements.avoid,heavy:m.five_elements.heavy,dominant:m.five_elements.dominant,special:m.five_elements.special});
export function renderFree(master,{allowPreview=false}={}){
 readable(master,allowPreview);
 const domains=['career','wealth','relationships'].map(domain=>({domain,topic:grouped(master,domain)[0]})).filter(x=>x.topic).sort((a,b)=>b.topic.priority-a.topic.priority);
 const traits=grouped(master,'personality').slice(0,3),stage=grouped(master,'current-luck')[0];
 const available=master.judgments.topics;
 return {judgment_id:master.id,preview:master.status!=='validated',pillars:['yearPillar','monthPillar','dayPillar','hourPillar'].map(k=>master.chart_facts[k]),five_elements:structuredClone(publicElements(master)),traits:traits.map(t=>({text:t.headline.text})),domains:domains.map(({domain,topic})=>({domain,text:topic.headline.text,unlock_reason:'完整命書將展開原因、歲運變化與行動建議。'})),current_dayun:{name:master.structure.currentLuck?.pillar??null,start:master.structure.currentLuck?.startDate??null,end:master.structure.currentLuck?.endDate??null,theme:stage?.headline.text??'目前尚無足夠依據。'},attention:available.flatMap(t=>t.cautions).slice(0,1).map(c=>c.text),action:available.flatMap(t=>t.actions).slice(0,1).map(c=>c.text),cta:{label:'查看 NT$399 完整八字命書',amount:399}};
}
export function renderPaid(master,{allowPreview=false}={}){
 readable(master,allowPreview);
 const order=['overview','elements','useful','personality','career','wealth','relationships','current-luck','next-luck','years','patterns','actions','luck-table','technical','tradition'];
 return {judgment_id:master.id,preview:master.status!=='validated',five_elements:structuredClone(publicElements(master)),chapters:order.map(domain=>({domain,sections:grouped(master,domain).map(t=>({...publicText(t),manifestations:t.life_manifestations.map(c=>c.text),actions:t.actions.map(c=>c.text),cautions:t.cautions.map(c=>c.text)}))})),classical_references:master.classical_evidence.filter(c=>master.judgments.topics.some(t=>[t.headline,t.explanation,...t.life_manifestations,...t.actions,...t.cautions].some(s=>s.evidence_ids.includes(c.id)))).map(c=>({title:c.source_title,chapter:c.chapter,original_text:c.original_text,source_url:c.source_url})),disclaimer:'本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。'};
}
