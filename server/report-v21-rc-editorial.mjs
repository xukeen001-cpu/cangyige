// Copy-only finishing pass. Match existing supported conclusions, not a birth
// chart or calendar year. Never alter evidence, scores, dates or missing domains.
export function finishAnnualCopy(chapters, source) {
  const years=chapters.find(c=>c.chapter_id==='years').sections;
  const modes={
    pressure:{headline:'先談清權限，再接下高壓任務',context:'長期累積仍能提供支持，但今年考驗的是能否在期限內承擔結果；壓力集中在任務與權責，不等於整個發展方向都失效。'},
    process:{headline:'整理制度與固定責任，才能把進度推向前',context:'這一步大運的支持沒有消失，真正拖慢今年的，是持續增加的制度要求與準備程序。先釐清流程，比因進度慢就放棄原有方向更切合這年的課題。',stagnation:'事情容易停在文件補齊、流程核對與重複確認；要留意的是長期責任占住時間，而不只是眼前某一次趕工。'},
    cooperation:{headline:'合作條件與分帳先釐清，交運前後分開安排',context:'原有專業仍有發揮空間，卻容易被合作條件與資源分配限制。收入留存和執行自主性需要一起看，不能把合作機會多直接當成回報多。',money:'合作收入要經過分帳，人情往來與同業競爭也會壓縮最後留下的金額；今年談合作，應把分配方式放在表面報價之前確認。',stagnation:'合作推進還可能被準備與反覆確認拉長；交接前先釐清未完成事項，避免把尚未談好的條件一路帶進下一階段。'},
    relationship:{headline:'新階段要留住收入，也別讓關係默默消耗',context:'進入新的大運階段，不代表收入增加就能自然留下。財務分配與關係中的信任、安排同時需要照顧；外在做法可以更新，彼此的負擔也要說清楚。',money:'帳面進帳之外，分配給合作方的部分、維持人情的支出，以及同業競爭的代價，仍會吃掉可留用的資金；新階段尤其要分清營收和真正可支配的錢。',stagnation:'想清楚再開始固然重要，但若每一步都要再確認一次，新的做法也會遲遲無法執行；先分清必要準備和可以試行後再調整的部分。'},
    capital:{headline:'先確認資金與條件，再安排未來計畫',context:'長期發展仍有支持。若當年已有較大的財務或生活規劃，容易因資金、條件或時程需要重新調整。',money:'分帳、人情往來和同業競爭仍會分走收入；若已有較大的財務安排，可動用的現金更需要事先盤點。',stagnation:'面對較大的安排，準備、文件與確認程序可能延長決策時間；既要核對條件，也要避免反覆猶豫，讓已承諾的事一直懸而未決。'},
  };
  for(const entry of source.years){
    const {analysis,year,reading,context}=entry;
    if(analysis.lifeStage.isMinor)continue;
    const has=h=>analysis.candidates.some(c=>c.headline===h);
    const mode=has('工作會出現一段高壓硬仗')?'pressure':has('工作責任與制度壓力加重')?'process':has('賺得到錢，但大部分留不住')&&has('資金壓力明顯增加')&&has('原定計畫被重新安排')?'capital':has('賺得到錢，但大部分留不住')&&has('感情裡出現暗耗')?'relationship':has('賺得到錢，但大部分留不住')&&has('工作被合作關係牽制')&&reading.bullets.some(x=>x.startsWith('交運節點'))?'cooperation':null;
    if(!mode)continue;
    const s=years.find(s=>s.section_id===`year-${year}`),copy=modes[mode];
    s.headline=copy.headline;
    // Only paraphrase this exact supported-dip conclusion; keep other tones.
    if(context.includes('這一年只是短暫減分')) s.summary='為什麼是這個主題：'+copy.context;
    if(copy.money)s.key_points=s.key_points.map(x=>x.replace('合作分帳、人情支出和同業競爭一起增加。不是賺不到錢，而是錢很難留在自己手上。',copy.money));
    if(copy.stagnation)s.life_manifestations=s.life_manifestations.map(x=>x.replace('顧慮和準備工作增加，容易卡在流程、文件或反覆確認，行動速度下降。',copy.stagnation));
    if(mode==='capital'){
      s.key_points=s.key_points.map(x=>x.replace('一筆較大的支出、投資或家庭財務安排被啟動，現金留存明顯減少。','若當年已有較大的財務或生活規劃，容易因資金、條件或時程需要重新調整。'));
      s.life_manifestations=s.life_manifestations.filter(x=>x!=='未來規劃、副業、搬遷或子女相關安排出現臨時改變。');
    }
  }
  for(const period of chapters.find(c=>c.chapter_id==='actions').sections.filter(s=>s.section_id.startsWith('actions-period'))){
    const index=Number(period.section_id.slice(-1));
    const data=source.rolling.years[index];
    if(data.analysis.lifeStage.isMinor)continue;
    const headline=data.analysis.candidates[0].headline;
    if(headline==='工作會出現一段高壓硬仗')period.suggestions=['先列出眼前最急的任務、期限與所需資源，確認哪些決定由你作主、哪些需要他人核准，再答應交付。'];
    if(headline==='工作責任與制度壓力加重')period.suggestions=['接著盤點固定責任、流程與合約，把重複確認的環節、決策窗口和調整條件寫清楚，避免新增責任一直延續卻無人檢討。'];
    if(headline==='工作會出現一段高壓硬仗')period.summary='前段要先處理高壓任務與緊迫期限。責任增加時，確認手上的權限、可用資源與支援是否足夠，不要只答應結果卻沒有相應的決定空間。';
    if(headline==='工作責任與制度壓力加重')period.summary='後段重點轉向流程、合約與制度要求。固定責任容易持續占用時間，應釐清誰負責、誰核准，以及哪些條件可以重新協調，減少反覆確認造成的停滯。';
  }
}
