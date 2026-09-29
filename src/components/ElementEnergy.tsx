import { useEffect, useRef, useState } from "react";
import type { ElementProfile, FiveElement } from "../lib/report/types";
import "./element-energy.css";
const labels:Record<FiveElement,string>={wood:"木",fire:"火",earth:"土",metal:"金",water:"水"};
export function ElementEnergy({profile,showCta=true}:{profile:ElementProfile | null | undefined;showCta?:boolean}) {
  const ref=useRef<HTMLElement>(null);
  const [entered,setEntered]=useState(false);
  useEffect(()=>{
    if(!ref.current)return;
    if(!("IntersectionObserver" in window)||matchMedia("(prefers-reduced-motion: reduce)").matches){setEntered(true);return;}
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setEntered(true);observer.disconnect();}},{threshold:.12});
    observer.observe(ref.current);return()=>observer.disconnect();
  },[]);
  return <section ref={ref} className={`report-section element-energy ${entered?"energy-entered":""}`} id="element-energy" aria-labelledby="energy-title">
    <header className="energy-heading"><span className="section-kicker">五行氣勢</span><h2 id="energy-title">你的五行能量分布</h2><p>先看懂你的五行強弱，再看什麼力量最支持你、什麼力量容易讓你感到壓力。</p></header>
    {!profile?<p role="status">這份命盤的五行資料尚未準備好，請重新排盤取得完整結果；不以猜測代替判斷。</p>:<>
      <div className="energy-bars" aria-label="五行相對強弱，不是百分比">{profile.elements.map(e=><div className={`energy-row energy-${e.key}`} key={e.key}>
        <span className="energy-name">{e.label}</span><div className="energy-track" role="meter" aria-label={`${e.label}的相對強弱`} aria-valuemin={1} aria-valuemax={5} aria-valuenow={e.level} aria-valuetext={e.levelLabel}><i style={{width:`${e.level*20}%`}} /></div><strong>{e.levelLabel}</strong>
      </div>)}</div>
      <p className="energy-method">{profile.method}</p>
      <div className="energy-focus"><h3>你的五行重點</h3><dl>
        {([{title:"最能幫助你的力量",key:profile.primary,term:"第一用神"},{title:"對你有利的力量",key:profile.secondary,term:"第二喜神"},{title:"需要節制的力量",key:profile.avoid,term:"最需節制"}] as const).map(item=><div key={item.title}><dt>{item.title}</dt><dd><b className={`energy-token energy-${item.key}`}>{labels[item.key]}</b><small>{item.term}</small></dd></div>)}
        <div><dt>{profile.heavy.length?"目前偏重的力量":"目前相對突出"}</dt><dd>{(profile.heavy.length?profile.heavy:profile.dominant).map(key=><b key={key} className={`energy-token energy-${key}`}>{labels[key]}</b>)}</dd></div>
      </dl><p className="energy-reminder">{profile.reminder}</p></div>
      <div className="energy-reading"><h3>一句話看懂</h3><p>{profile.summary}</p></div>
      {profile.special.length>0&&<aside className="energy-special"><h3>特殊命局</h3>{profile.special.map(s=><p key={s.name}><strong>{s.name}</strong> · {s.summary}</p>)}</aside>}
      {showCta&&<div className="energy-cta"><h3>這些五行，會怎麼影響你的人生？</h3><p>五行強弱只是第一步。完整八字命書會進一步告訴你，這些力量如何影響你的財運、工作、感情，以及未來幾年的運勢變化。</p><a href="/product?v=flow-20260811">查看完整八字命書</a></div>}
    </>}
  </section>;
}
