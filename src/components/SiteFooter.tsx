export function SiteFooter() {
  return (
    <footer className="site-footer" id="site-footer">
      <div className="brand footer-brand">
        <span className="brand-mark">藏</span>
        <span><strong>藏易閣</strong><small>個人八字命書</small></span>
      </div>

      <div className="footer-business">
        <div className="footer-product">
          <strong>藏易閣｜個人八字命書</strong>
          <b>個人八字命書 NT$399</b>
          <p>本服務提供個人化命理數位內容，付款完成後可於網站查看完整命書，無實體商品及物流配送。</p>
        </div>

        <address className="footer-contact">
          <span>客服 Email：<a href="mailto:xukeen001@gmail.com">xukeen001@gmail.com</a></span>
          <span>客服電話：<a href="tel:+886901163811">0901-163-811</a></span>
          <span>客服時間：每日 10:00-20:00</span>
        </address>

        <p className="footer-policies" aria-label="網站政策">
          <a href="/privacy">隱私權政策</a><i aria-hidden="true">｜</i><a href="/terms">服務條款</a><i aria-hidden="true">｜</i><a href="/refund-policy">退款政策</a>
        </p>
      </div>

      <p className="footer-disclaimer">本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。</p>
      <small className="footer-copyright">© 2026 藏易閣 All Rights Reserved.</small>
    </footer>
  );
}
