import {similarity,CLAIM_VARIANTS} from './templates.mjs';
const normal=s=>s.replace(/[\s，。；：！？、（）「」『』]/g,'');
const sentences=s=>String(s||'').match(/[^。！？]+[。！？]?/gu)||[];
const peel=s=>{const m=s.match(/^(?:為什麼是這個主題|工作|事業|財務|感情與家庭|感情|關係|建議|留意|\d+ 年最值得做的一件事|\d+ 年最需要避免的一件事)：/);return {label:m?.[0]||'',body:m?s.slice(m[0].length):s};};
const semanticGroup=s=>CLAIM_VARIANTS.find(xs=>xs.some(x=>normal(x)===normal(s)));
// Detect high similarity; remove only identical or reviewed same-Judgment
// sentences. Never turn changed numbers/events into an invented equivalence.
export function deduplicateAnnualSections(chapter,threshold=.88){
 const audit=[];
 for(const section of chapter.sections){
  const seen=[];
  const visit=(text,field)=>{
   const {label,body}=peel(text),original=sentences(body),kept=[];
   for(const sentence of original){
    const match=normal(sentence).length>=18?seen.find(x=>similarity(x.sentence,sentence)>=threshold):undefined;
    if(match){const group=semanticGroup(sentence),equivalent=normal(match.sentence)===normal(sentence)||(group&&group.some(x=>normal(x)===normal(match.sentence)));
     const status=/不是主要引動重點|不是.*主要課題|沒有足夠依據/.test(sentence);
     audit.push({section_id:section.section_id,firstField:match.field,field,sentence,similarity:similarity(match.sentence,sentence),action:equivalent&&!status?'remove-duplicate':'retain-distinct-or-domain-status'});
     if(equivalent&&!status)continue;
    }
    kept.push(sentence);seen.push({field,sentence});
   }
   if(!kept.length)return '';
   return label+kept.join('');
  };
  section.summary=visit(section.summary,'summary');
  section.key_points=section.key_points.map((s,i)=>visit(s,'key_points.'+i)).filter(Boolean);
  section.life_manifestations=section.life_manifestations.map((s,i)=>visit(s,'life_manifestations.'+i)).filter(Boolean);
  section.suggestions=section.suggestions.map((s,i)=>visit(s,'advice.'+i)).filter(Boolean);
  section.cautions=section.cautions.map((s,i)=>visit(s,'caution.'+i)).filter(Boolean);
 }
 return audit;
}
