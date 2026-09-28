import { PageShell } from "./CommercePages";

export type PolicyKind = "privacy" | "terms" | "refund";

const UPDATED_AT = "2026 年 9 月 28 日";
const PRIVACY_REFERENCE = "https://www.pdpc.gov.tw/News_Content/100/295/";
const CONSUMER_REFERENCE = "https://cpc.ey.gov.tw/Page/1D52E592E7C79A99";

function PolicyHeader({ title, summary }: { title: string; summary: string }) {
  return (
    <header className="policy-heading">
      <a href="/">返回藏易閣首頁</a>
      <h1>{title}</h1>
      <p>{summary}</p>
      <small>最後更新：{UPDATED_AT}</small>
    </header>
  );
}

function PrivacyPolicy() {
  return (
    <article className="policy-page">
      <PolicyHeader title="隱私權政策" summary="說明藏易閣在免費排盤、NT$399 命書、兌換與客服流程中，如何處理您主動提供的資料。" />
      <section><h2>匿名網站使用統計</h2><p>為了解排盤操作與服務入口的使用情形，本站記錄造訪、排盤完成與服務連結點擊，並保存來源類別、活動標籤、裝置類型及時間。統計資料不包含姓名、電話、LINE ID、出生資料或命盤內容。瀏覽器的隨機識別有效 30 天，30 分鐘未操作後重新計算造訪工作階段。事件保存在本站資料庫，僅供已授權管理員查看；不與命盤或兌換資料串接辨識個人。</p></section>
      <section><h2>資料蒐集者與聯絡方式</h2><p>資料蒐集者為藏易閣。若您要查詢、補充、更正或申請刪除資料，可寄信至 <a href="mailto:xukeen001@gmail.com">xukeen001@gmail.com</a>，或致電 <a href="tel:+886901163811">0901-163-811</a>。</p></section>
      <section><h2>蒐集目的</h2><ul><li>依出生資料完成八字排盤與真太陽時修正。</li><li>保存同一份結構化命盤，接續免費結果與 NT$399 命書。</li><li>管理兌換碼、已解鎖命書與必要的客服查詢。</li><li>在您主動送出時，整理真人解盤的問題與聯絡內容。</li></ul></section>
      <section><h2>資料類別</h2><ul><li>出生日期、出生時間、性別、出生國家或地區、城市與時區資料。</li><li>系統計算完成的四柱、大運、流年與結構化命盤。</li><li>隨機命盤存取憑證、兌換狀態、兌換時間與命書存取憑證。</li><li>您主動提交的近年回饋、諮詢主題、問題與希望時段。</li></ul></section>
      <section><h2>利用期間、地區、對象與方式</h2><p>命盤與命書資料目前在同站伺服器保存最多 30 天，用於排盤接續、兌換與命書開啟。瀏覽器只保存隨機存取憑證與本機清單。資料主要在提供本服務所需的系統與服務人員範圍內處理，不出售個人資料。</p><p>若您自行開啟 LINE、電子郵件或銀行服務，該平台會依其自身政策處理資料。藏易閣只在付款核對、客服或您主動提出的服務需求範圍內使用收到的內容。</p></section>
      <section><h2>您的權利與不提供資料的影響</h2><p>您可以聯絡藏易閣，申請查詢、閱覽、複製、補充、更正、停止處理或刪除依法可處理的資料。若不提供必要出生資料，系統將無法排盤或產生命書；若不提供付款核對資料，客服可能無法確認款項與發放兌換碼。</p></section>
      <section><h2>安全與資料最小化</h2><p>公開網址不包含出生資料。系統使用隨機憑證識別命盤，並只在完成服務所需範圍內處理資料。請勿把自己的命盤存取連結、兌換碼或命書憑證轉交他人。</p></section>
      <section className="policy-reference"><h2>法規參考</h2><p>個人資料告知事項可參考個人資料保護委員會籌備處公布的個人資料保護法第 8 條。</p><a href={PRIVACY_REFERENCE} target="_blank" rel="noopener noreferrer">查看政府官方法規說明</a></section>
    </article>
  );
}

function TermsPolicy() {
  return (
    <article className="policy-page">
      <PolicyHeader title="服務條款" summary="使用藏易閣免費排盤、NT$399 個人八字命書與真人解盤聯絡服務前，請先閱讀以下說明。" />
      <section><h2>服務內容</h2><p>藏易閣提供傳統八字排盤、命理文化分析、個人化數位命書及真人解盤聯絡入口。免費內容與 NT$399 命書的範圍，以各商品頁當時顯示的內容為準。</p></section>
      <section><h2>資料正確性</h2><p>排盤結果依您提供的出生日期、時間、性別與地點計算。請在購買或兌換前確認命盤資料。若出生資料不確定，應先聯絡客服，不要把推測資料當作確定資料送出。</p></section>
      <section><h2>付款、兌換與命盤綁定</h2><ul><li>NT$399 命書目前採人工匯款與人工對帳。</li><li>一個兌換碼只能使用一次，並綁定送出時選中的一份命盤。</li><li>兌換前頁面會再次顯示出生資料與四柱，請確認無誤後再送出。</li><li>兌換碼遺失、無法使用或付款核對有疑問時，請聯絡官方 LINE 或客服 Email。</li></ul></section>
      <section><h2>數位內容與使用限制</h2><p>完整命書是依選中命盤產生的個人化數位內容，供購買者本人閱讀與保存。未經藏易閣同意，不得大量複製、公開販售、轉售兌換碼、嘗試繞過驗證或干擾網站服務。</p></section>
      <section><h2>服務可用性</h2><p>系統維護、網路中斷、第三方平台故障或不可抗力可能造成暫時無法開啟。若已付款但無法完成兌換，請保留匯款與客服紀錄，藏易閣將協助核對與恢復服務。</p></section>
      <section><h2>命理服務界線</h2><p>本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。涉及健康、安全、法律或財務風險時，請另向合格專業人員尋求意見。</p></section>
      <section><h2>條款更新與聯絡</h2><p>條款有重大變更時，會更新本頁日期。若您對服務內容或權益有疑問，請先寄信至 <a href="mailto:xukeen001@gmail.com">xukeen001@gmail.com</a>，或致電 <a href="tel:+886901163811">0901-163-811</a>。</p></section>
    </article>
  );
}

function RefundPolicy() {
  return (
    <article className="policy-page">
      <PolicyHeader title="退款政策" summary="藏易閣正在確認個人化數位命書的正式退款條件。本頁先公開現況、申請方式與尚待確認的項目。" />
      <div className="policy-pending" role="note"><strong>退款條件尚待產品方確認</strong><p>下列內容不是最終退款承諾，不代表一定可以退款，也不代表一定不能退款。正式條件確認後，本頁會更新生效範圍與處理時程。</p></div>
      <section><h2>目前已確認的服務型態</h2><ul><li>NT$399 八字命書是依客戶選中命盤產生的個人化數位內容。</li><li>付款目前採人工匯款與人工對帳，確認後由客服發放一次性兌換碼。</li><li>兌換碼使用後會綁定一份命盤，並產生可於網站查看的完整命書。</li><li>本商品沒有實體商品與物流配送。</li></ul></section>
      <section><h2>仍待產品方確認</h2><ul className="policy-open-items"><li>完成匯款但尚未發放兌換碼時，取消申請的條件與期限。</li><li>兌換碼已發放但尚未使用時，退款申請的處理方式。</li><li>兌換碼已使用且命書已產生後，是否有可退款情形。</li><li>重複匯款、金額錯誤或系統無法交付時的處理方式。</li><li>退款所需資料、處理天數、手續費與款項退回方式。</li></ul></section>
      <section><h2>正式規則確認前如何申請</h2><p>請透過官方 LINE 或 <a href="mailto:xukeen001@gmail.com">xukeen001@gmail.com</a> 提供匯款帳號末五碼、匯款時間、金額、兌換碼使用狀態與問題說明。客服會先核對紀錄，再個別回覆是否受理、可處理金額與預計時程。</p><p>在正式政策公布前，個案回覆不等於對其他訂單作出相同承諾。</p></section>
      <section className="policy-reference"><h2>法規參考</h2><p>通訊交易的解除權與合理例外，需要依實際商品、告知內容及同意流程判斷。本專案尚未把任何法規例外設定為藏易閣的正式退款條件。</p><a href={CONSUMER_REFERENCE} target="_blank" rel="noopener noreferrer">查看行政院消費者保護會官方說明</a></section>
    </article>
  );
}

export function PolicyPage({ kind }: { kind: PolicyKind }) {
  return <PageShell>{kind === "privacy" ? <PrivacyPolicy /> : kind === "terms" ? <TermsPolicy /> : <RefundPolicy />}</PageShell>;
}
