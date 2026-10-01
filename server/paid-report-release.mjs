import {generateReportV2} from './report-v2.mjs';
import {analyzePaidChart} from './private-analysis.mjs';
import {enabled,getCompatibleMaster,renderPaidV2} from './rule-fusion/core.mjs';

export const RELEASE_FORMAT='V2.1';
// Existing commerce report envelope. Exclude administrator audit/source metadata.
export function generateReleasedReport(chart,env={}){
  if(env.PAID_REPORT_EDITION==='V1')return analyzePaidChart(chart);
  if(enabled(env))return generateFusionReleasedReport(chart,env);
  const r=generateReportV2(chart);
  return projectReleasedReport(r);
}
export async function generateFusionReleasedReport(chart,env={},savedMaster=null){
  const master=await getCompatibleMaster(chart,savedMaster,{secret:env.REDEMPTION_PEPPER});
  return projectReleasedReport(renderPaidV2(master));
}
export function projectReleasedReport(r){
  return {formatVersion:RELEASE_FORMAT,readingEdition:true,generatedAt:r.generatedAt,ruleVersion:r.ruleVersion,
    ...(r.judgment_id?{judgment_id:r.judgment_id}:{}),
    chapters:r.chapters.map(c=>({number:c.number,title:c.title,lead:c.headline,
      ...(c.chapter_id==='elements'?{elementProfile:r.elementProfile}:{}),
      sections:c.sections.map(s=>({heading:s.title,body:[s.headline,s.summary].filter(Boolean).join('\n'),bullets:[
        ...s.key_points.filter(x=>c.chapter_id!=='elements'||!/[（(][1-5][／/][5][）)]/.test(x)),...s.life_manifestations,
        ...[s.current_luck_effect,s.year_effect].filter(Boolean),...s.suggestions.map(x=>'建議：'+x),...s.cautions.map(x=>'留意：'+x),
      ]})).concat(c.chapter_id==='technical'?r.chapters.flatMap(ch=>ch.sections.filter(s=>s.rule_basis.length).map(s=>({heading:ch.number+' '+s.title+'｜解讀依據',body:s.rule_basis.join('\n'),bullets:[]}))):c.chapter_id==='tradition'?[{heading:'閱讀提醒',body:'本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。',bullets:[]}]:[])
    }))};
}
