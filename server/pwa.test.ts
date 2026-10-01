import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("可安裝 PWA", () => {
  const manifest = JSON.parse(readFileSync(resolve("public/manifest.webmanifest"), "utf8"));
  const serviceWorker = readFileSync(resolve("public/sw.js"), "utf8");
  const sitesWorker = readFileSync(resolve("server/sites-worker-entry.mjs"), "utf8");
  const html = readFileSync(resolve("index.html"), "utf8");
  const mainSource = readFileSync(resolve("src/main.tsx"), "utf8");
  const appSource = readFileSync(resolve("src/App.tsx"), "utf8");
  const commerceSource = readFileSync(resolve("src/pages/CommercePages.tsx"), "utf8");
  const policySource = readFileSync(resolve("src/pages/PolicyPages.tsx"), "utf8");
  const footerSource = readFileSync(resolve("src/components/SiteFooter.tsx"), "utf8");
  const pdfSource = readFileSync(resolve("src/lib/report-pdf.ts"), "utf8");
  const styles = readFileSync(resolve("src/styles.css"), "utf8");
  const customerCopy = [
    appSource,
    readFileSync(resolve("src/components/BirthChartForm.tsx"), "utf8"),
    commerceSource,
    policySource,
    footerSource,
    readFileSync(resolve("src/lib/chart-session.ts"), "utf8"),
    readFileSync(resolve("src/pages/AdminRedemptionsPage.tsx"), "utf8"),
    readFileSync(resolve("src/components/InstallAppButton.tsx"), "utf8"),
    readFileSync(resolve("src/lib/report/consultation.ts"), "utf8"),
    readFileSync(resolve("server/private-analysis.mjs"), "utf8"),
    html,
    JSON.stringify(manifest),
  ].join("\n");

  it("提供獨立顯示模式、主題色和應用圖標", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.theme_color).toBe("#123f46");
    expect(manifest.background_color).toBe("#f7f3e8");
    expect(manifest.icons).toHaveLength(2);
    expect(manifest.icons.some((icon: { purpose?: string }) => icon.purpose === "maskable")).toBe(true);
  });

  it("註冊應用清單並提供離線殼", () => {
    expect(html).toContain('rel="manifest"');
    expect(serviceWorker).toContain("APP_SHELL");
    expect(serviceWorker).toContain('url.pathname.startsWith("/api/")');
    expect(serviceWorker).toContain('fetch(request, { cache: "no-store" })');
    expect(serviceWorker).toContain('url.hostname === "localhost"');
    expect(mainSource).toContain('import.meta.env.PROD');
    expect(mainSource).toContain("registration.unregister()");
    expect(sitesWorker).toContain('isAppRoute || requestedPath === "/sw.js"');
  });

  it("所有客戶文案與分享封面都使用繁體中文", () => {
    expect(html).toContain('<html lang="zh-Hant">');
    expect(manifest.lang).toBe("zh-Hant");
    expect(html).toContain('/og-traditional.png');
    expect(existsSync(resolve("public/og-traditional.png"))).toBe(true);
    expect(customerCopy).not.toMatch(/[书费盘运势师国时发后这问题当现进个与门录页应医疗隐护网联财钱岁气节惊]/);
    expect(customerCopy).not.toMatch(/咨詢|關系|反饋|復制|注冊|采用|坐標|備注|范圍|并/);
  });

  it("免費排盤使用 V2 專業盤面與標準化內容", () => {
    expect(appSource).toContain('id="chart-confirmation-title">命盤確認</h2>');
    expect(appSource).toContain('<h2 id="professional-chart-title">專業四柱排盤</h2>');
    expect(appSource).toContain('<strong id="chart-relations-title">進階命盤關係</strong>');
    expect(appSource).toContain('<h2>你的命局核心</h2>');
    expect(appSource).toContain('<h2>你的命局特色</h2>');
    expect(appSource).toContain('title="你的發展優勢"');
    expect(appSource).toContain('title="你需要留意的地方"');
    expect(appSource).toContain('<h2>你目前的運勢階段</h2>');
    expect(appSource).toContain('<strong>過往年份驗證</strong>');
    expect(appSource).toContain('<h2>進一步看懂你的命盤</h2>');
    expect(appSource).not.toContain("先看最容易被你驗證的部分");
    expect(appSource).not.toContain("不展示規則名稱、十神標籤或內部推導過程");
    expect(appSource).not.toContain("feature-number");
  });

  it("399 命書使用緊湊卷首與連續列印版面", () => {
    expect(commerceSource).toContain('className="book-preface"');
    expect(commerceSource).toContain('data-chapter={chapter.number}');
    expect(commerceSource).not.toMatch(/過去三年驗證|未來三年精批/);
    expect(styles).not.toContain("min-height: 260mm");
    expect(styles).toContain("page-break-after: auto");
  });

  it("399 命書可直接下載繁體中文 PDF，並保留列印備援", () => {
    expect(commerceSource).toContain("createReportPdfDownload");
    expect(commerceSource).toContain("下載 PDF");
    expect(commerceSource).toContain("開啟 PDF");
    expect(commerceSource).toContain("window.print()");
    expect(pdfSource).toContain('type: "application/pdf"');
    expect(existsSync(resolve("public/fonts/NotoSansTC-VF.ttf"))).toBe(true);
    expect(existsSync(resolve("public/fonts/OFL.txt"))).toBe(true);
  });

  it("所有主要客戶頁面共用完整營運與客服 Footer", () => {
    expect(appSource).toContain("<SiteFooter />");
    expect(commerceSource).toContain("<SiteFooter />");
    expect(footerSource).toContain("藏易閣｜個人八字命書");
    expect(footerSource).toContain("個人八字命書 NT$399");
    expect(footerSource).toContain("xukeen001@gmail.com");
    expect(footerSource).toContain("0901-163-811");
    expect(footerSource).toContain("每日 10:00-20:00");
    expect(footerSource).toContain("隱私權政策");
    expect(footerSource).toContain("服務條款");
    expect(footerSource).toContain("退款政策");
    expect(footerSource).toContain('href="/privacy"');
    expect(footerSource).toContain('href="/terms"');
    expect(footerSource).toContain('href="/refund-policy"');
    expect(footerSource).toContain("© 2026 藏易閣 All Rights Reserved.");
  });

  it("LINE 購買使用圖文選單相同關鍵字，完成命盤後會接到兌換碼欄位", () => {
    expect(commerceSource).toContain("開啟 LINE 取得匯款資料");
    expect(commerceSource).toContain('BOOK_PAYMENT_KEYWORD = "兌換碼／真人客服"');
    expect(commerceSource).not.toContain('BOOK_PAYMENT_KEYWORD = "兌換真人客服"');
    expect(commerceSource).not.toContain('BOOK_PAYMENT_KEYWORD = "兌換碼客服"');
    expect(commerceSource).toContain("lineMessageUrl(BOOK_PAYMENT_KEYWORD)");
    expect(commerceSource).toContain('id="redeem-code-panel"');
    expect(commerceSource).toContain("redeemPanelRef.current?.scrollIntoView");
    expect(commerceSource).toContain("redeemInputRef.current?.focus");
    expect(commerceSource).toContain("RedeemChartPicker");
    expect(commerceSource).not.toContain("多份命盤，分開管理");
  });

  it("真人解盤保留獨立預約資料交接，不使用兌換碼關鍵字取代", () => {
    expect(commerceSource).toContain("openLine(result.summary)");
    expect(commerceSource).toContain("【藏易閣真人解盤／真人客服】");
    expect(commerceSource).toContain("請真人客服接續確認服務內容、費用與可預約時段");
    expect(commerceSource).toContain("傳送預約資料並取得匯款說明");
  });

  it("提供三個正式政策路由，退款條件清楚保留產品確認", () => {
    expect(appSource).toContain('path === "/privacy"');
    expect(appSource).toContain('path === "/terms"');
    expect(appSource).toContain('path === "/refund-policy"');
    expect(policySource).toContain('title="隱私權政策"');
    expect(policySource).toContain('title="服務條款"');
    expect(policySource).toContain('title="退款政策"');
    expect(policySource).toContain("退款條件尚待產品方確認");
    expect(policySource).toContain("不代表一定可以退款，也不代表一定不能退款");
  });
});
