import { useEffect, useRef, useState } from 'react';
import { BirthChartForm } from '../components/BirthChartForm';
import { ElementEnergy } from '../components/ElementEnergy';
import type { BaziResult } from '../lib/bazi/types';
import { reportV2ForPdf, type ReportV2, type ReportV2Section } from '../lib/report-v2';
import './admin-report-preview.css';

interface LegacyReport {generatedAt:string;ruleVersion:string;chapters:Array<{number:string;title:string;lead:string;sections:Array<{heading:string;body:string;bullets?:string[]}>}>}
interface Preview {v1:LegacyReport;v2:ReportV2}
function Lines({items,label}:{items:string[];label?:string}) {
  return items.length?<div className="v2-lines">{label&&<h4>{label}</h4>}<ul>{items.map((text,i)=><li key={i}>{text}</li>)}</ul></div>:null;
}
function ReadingSection({section:s}:{section:ReportV2Section}){
  return <section className="v2-reading-section" id={s.section_id}>
    <h3>{s.title}</h3>{s.headline&&<p className="v2-answer">{s.headline}</p>}{s.summary&&<p>{s.summary}</p>}
    {s.current_luck_effect&&<p className="v2-context">{s.current_luck_effect}</p>}
    {s.year_effect&&<p className="v2-context">{s.year_effect}</p>}
    <Lines items={s.key_points}/><Lines items={s.life_manifestations} label="生活中怎麼看"/>
    <Lines items={s.suggestions} label="可以怎麼做"/><Lines items={s.cautions} label="需要留意"/>
    {!!s.related_readings?.length&&<div className="v2-related"><p>相同的重點在這裡仍然適用，不重複展開：</p>{s.related_readings.map(r=><a key={r.section_id} href={'#'+r.section_id}>{r.title}</a>)}</div>}
    {!!s.rule_basis.length&&<details className="v2-basis"><summary>想了解原因：查看解讀依據</summary><Lines items={s.rule_basis}/></details>}
  </section>;
}
export function AdminReportPreview(){
  const [preview,setPreview]=useState<Preview|null>(null),[version,setVersion]=useState<1|2>(2);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[pdfBusy,setPdfBusy]=useState(false);
  const [download,setDownload]=useState<{url:string;filename:string}|null>(null);
  const reportRef=useRef<HTMLDivElement>(null);
  useEffect(()=>()=>{if(download)URL.revokeObjectURL(download.url);},[download]);
  async function generate(chart:BaziResult){
    setBusy(true);setError('');setPreview(null);setDownload(null);
    try{
      const response=await fetch('/api/admin/report-v2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chart})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'暫時無法產生命書。');
      setPreview(result);setVersion(2);
      requestAnimationFrame(()=>{reportRef.current?.scrollIntoView({block:'start',behavior:'auto'});reportRef.current?.focus({preventScroll:true});});
    }catch(cause){setError(cause instanceof Error?cause.message:'產生失敗，請重試。');}
    finally{setBusy(false);}
  }
  async function pdf(){
    if(!preview)return;setPdfBusy(true);setError('');
    try{const {createReportPdfDownload}=await import('../lib/report-pdf');setDownload(await createReportPdfDownload(reportV2ForPdf(preview.v2)));}
    catch(cause){setError(cause instanceof Error?cause.message:'PDF 產生失敗。');}finally{setPdfBusy(false);}
  }
  return <div className="admin-report-preview">
    <header className="v2-admin-heading"><span className="section-kicker">管理員專用 · 不消耗兌換碼</span><h1>NT$399 命書 V2.1 預覽</h1><p>同一份出生資料，同時比較 V1 與 V2.1。此處不保存測試命盤，也不改寫客戶已解鎖的命書。</p></header>
    <BirthChartForm sectionId="admin-preview-form" resultScrollId="admin-preview-result" kicker="輸入測試資料" title="選一份命盤開始比較" description="沿用正式排盤。一般付費客戶仍使用 V1，V2 僅供管理員驗收。" privacyNotice="管理預覽不保存出生資料、不消耗兌換碼；重新整理或離開頁面後，請重新輸入。" submitLabel="產生 V1／V2 預覽" compact onResult={generate}/>
    {busy&&<p role="status">正在整理這份命盤的兩個版本…</p>}{error&&<p className="form-error" role="alert">{error}</p>}
    {preview&&<div id="admin-preview-result" ref={reportRef} tabIndex={-1}>
      <div className="v2-tools" aria-label="命書版本比較"><div role="group" aria-label="版本"><button aria-pressed={version===1} onClick={()=>setVersion(1)}>V1 原版</button><button aria-pressed={version===2} onClick={()=>setVersion(2)}>V2 新版</button></div><button disabled={pdfBusy} onClick={()=>void pdf()}>{pdfBusy?'正在製作 PDF…':'製作 V2 PDF'}</button>{download&&<a href={download.url} download={download.filename}>下載 V2 PDF</a>}</div>
      <div className="v2-chart-summary"><strong>{preview.v2.chart.yearPillar}　{preview.v2.chart.monthPillar}　{preview.v2.chart.dayPillar}　{preview.v2.chart.hourPillar}</strong><p>{preview.v2.chart.input.birthDate}　{preview.v2.chart.input.birthTime}　{preview.v2.chart.input.birthLocation}　{preview.v2.chart.input.gender==='male'?'男':'女'}</p><p>解讀年份：{preview.v2.targetYear} · 日主：{preview.v2.chart.dayMaster}（命盤中代表自己的天干）</p></div>
      {version===2?<>
        <nav className="v2-toc" aria-label="V2 命書目錄">{preview.v2.chapters.map(c=><a key={c.chapter_id} href={`#v2-${c.chapter_id}`}>{c.number} {c.title}</a>)}</nav>
        <article className="v2-book"><header className="v2-book-title"><span>藏易閣・個人八字命書</span><h2>看懂自己的節奏<br/>把下一步走得更清楚</h2><p>NT$399 命書 V2.1 · 管理員驗收版</p></header>
          {preview.v2.chapters.map(c=><section key={c.chapter_id} id={`v2-${c.chapter_id}`} className="v2-chapter"><header><span>{c.number}</span><h2>{c.title}</h2></header>{c.headline&&<p>{c.headline}</p>}{c.chapter_id==='elements'?<ElementEnergy profile={preview.v2.elementProfile} showCta={false}/>:c.sections.map(s=><ReadingSection key={s.section_id} section={s}/>)}</section>)}
          <p className="v2-disclaimer">本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。</p>
        </article>
        <details className="v2-admin-audit"><summary>管理員驗收紀錄：來源、缺口與重複檢查</summary><Lines items={preview.v2.audit.warnings}/><p>尚待人工確認的項目：</p><Lines items={preview.v2.gaps}/><p>完全相同段落：{preview.v2.audit.duplicateSentences.length} 段（含行動摘要的必要重述）。</p><Lines items={preview.v2.audit.duplicateSentences}/>{preview.v2.chapters.map(c=><details key={c.chapter_id}><summary>{c.title} · 來源追溯</summary>{c.sections.map(s=><p key={s.section_id}>{s.title}：{[...s.source_rule_ids,...s.source_refs].join('；')}</p>)}</details>)}</details>
      </>:<article className="v2-book v1-comparison">{preview.v1.chapters.map(c=><section key={c.number} className="v2-chapter"><header><span>{c.number}</span><h2>{c.title}</h2></header><p>{c.lead}</p>{c.sections.map((s,i)=><section className="v2-reading-section" key={i}><h3>{s.heading}</h3><p>{s.body}</p><Lines items={s.bullets||[]}/></section>)}</section>)}</article>}
    </div>}
  </div>;
}
