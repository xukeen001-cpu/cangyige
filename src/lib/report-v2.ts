import type { BaziResult, MajorLuckCycle } from "./bazi/types";
import type { ElementProfile } from "./report/types";
export interface ReportV2Section {
  section_id:string; title:string; headline:string; summary:string;
  key_points:string[]; rule_basis:string[]; life_manifestations:string[];
  current_luck_effect:string; year_effect:string; suggestions:string[]; cautions:string[];
  source_rule_ids:string[]; source_refs:string[]; gaps:string[];
  related_readings?:Array<{section_id:string;title:string}>;
}
export interface ReportV2Chapter {
  chapter_id:string;number:string;title:string;headline:string;sections:ReportV2Section[];
}
export interface ReportV2 {
  report_version:2;status:"admin-preview";generatedAt:string;ruleVersion:string;
  targetYear:number;chart:BaziResult;elementProfile:ElementProfile;
  currentLuck:MajorLuckCycle|null;nextLuck:MajorLuckCycle|null;
  chapters:ReportV2Chapter[];gaps:string[];audit:{warnings:string[];duplicateSentences:string[]};
}
// The PDF projection never generates new conclusions.
export function reportV2ForPdf(report:ReportV2) {
  const chart=report.chart;
  return {chart:{reference:"V2.1-PREVIEW",birthDate:chart.input.birthDate,birthTime:chart.input.birthTime,birthLocation:chart.input.birthLocation,
    yearPillar:chart.yearPillar,monthPillar:chart.monthPillar,dayPillar:chart.dayPillar,hourPillar:chart.hourPillar},
    report:{readingEdition:true,generatedAt:report.generatedAt,ruleVersion:report.ruleVersion,chapters:report.chapters.map(c=>({
      number:c.number,title:c.title,lead:c.headline,elementProfile:c.chapter_id==='elements'?report.elementProfile:undefined,sections:c.sections.map(s=>({
        heading:s.title,body:[s.headline,s.summary].filter(Boolean).join("\n"),bullets:[
          ...s.key_points.filter(x=>c.chapter_id!=='elements'||!/[（(][1-5][／/][5][）)]/.test(x)),...s.life_manifestations,
          ...[s.current_luck_effect,s.year_effect].filter(Boolean),
          ...s.suggestions.map(x=>"建議："+x),...s.cautions.map(x=>"留意："+x),
        ]
      })).concat(c.chapter_id==='technical'?report.chapters.flatMap(ch=>ch.sections.filter(s=>s.rule_basis.length).map(s=>({heading:ch.number+' '+s.title+'｜解讀依據',body:s.rule_basis.join('\n'),bullets:[]}))):c.chapter_id==='tradition'?[{heading:'閱讀提醒',body:'本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。',bullets:[]}]:[])
    }))}};
}
