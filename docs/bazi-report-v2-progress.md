# NT$399 八字命書 V2 續作進度

## 最新續作狀態｜2026-09-30（優先閱讀）
- Phase 5–11：已完成可預覽的內容編排，保留既有判斷不增加命理條件。答案／生活表現／做法先呈現，專業原因 Web 折疊、PDF 移附錄。當前／下一大運含優勢代價、生活安排、交接差異；未來 5 年引用既有 annualCandidates 與 yearContext，不用單一五行取代綜合判斷。3 個反覆問題與 3 做／3 避／3 提醒已有內容；來源不足的領域不硬補。
- Phase 12：管理員入口 /admin/report-v2；POST /api/admin/report-v2 沿用現有 adminAuthorized。無需兌換碼；生成 V1/V2 後記憶體閱讀，不建立 chart_session／book_report／order。僅既有登入驗證會更新管理員 last_seen_at。
- Phase 13：沿用上一輪 10 組 chart，不重建測試資料；scripts/check-report-v2.mjs 已確認 V1 章節與 cf969cc 原始正式程式逐章完全一致、五行與免費版完全一致、5 年／15 章結構正確。沒有重跑上一輪 40 項測試。
- 10 組實際差異：五行分布 10 種，性格主段 4 種、事業主段 4 種、財務 6 種、感情 6 種、大運主段 7 種、當年主題 8 種。這是現有規則輸出的實測，不宣稱每一段都完全不同；相似命盤可共享結論。
- 去重：完整相同內容改為可點選的前段引用，保留必要的年度延續與最後行動總結。每份精確重複段落剩 4–7 段，主要是總結重述，沒有用換字偽裝多樣性。
- 本機 Chrome：1440×1000、390×844 通過；完成填寫臺南命例 → 生成 → V1/V2 切換 → 五行 → 大運 → 年度 → PDF 實際下載。無 JS 錯誤、無手機橫向溢出；匿名及未綁定管理員 401、跨站 403。
- PDF 共用相同 schema 轉換，V2 閱讀字級提高；V1 預設排版不變。已生成完整 PDF，目前臺南樣本 11 頁；未為達到原先 12–20 頁目標灌水，頁數與圖表呈現仍供人工驗收。
- Phase 14：正在發布管理員預覽。普通客戶仍為 V1；部署結果待本節尾端補記。

### 本輪實際修改
- server/report-v2-editorial.mjs：新增呈現編輯層，只整理既有命理結論與實用行動，不改喜忌／衝合等判斷。
- server/report-v2.mjs：接上編輯層與稽核資料。
- server/private-analysis.mjs：只擴充 paidReportSource，暴露既有 yearContext 輸出；原 V1 函式與常數不變。
- server/commerce.mjs：增加獨立管理預覽 endpoint；原兌換、保存、作廢與補發分支未改。
- src/pages/AdminReportPreview.tsx、admin-report-preview.css：管理預覽、章節目錄、比較、PDF、折疊依據與管理稽核。
- src/pages/AdminRedemptionsPage.tsx：加入單一導覽及對應頁面。
- src/components/ElementEnergy.tsx：新增 showCta 選項，免費預設不變；V2 直接共用。
- src/components/BirthChartForm.tsx：新增 privacyNotice 選項，免費預設不變，避免管理預覽誤稱保存 30 天。
- src/lib/report-v2.ts、report-pdf.ts：V2 專業依據移附錄、可讀字級；V1 未開啟 readingEdition 時完全沿用原值。
- scripts/check-report-v2.mjs、browser-report-v2.mjs：必要的一致性、權限與瀏覽器驗收；既有 report-v2.test.ts 只同步 PDF 依據移附錄的欄位檢查，未重跑舊 40 項。

### 交付與仍需人工驗收
- 完整樣本：docs/review/bazi-report-v2/COMPLETE_V2_F01.md；PDF：output/pdf/藏易閣-V2-臺南驗收命書.pdf。
- 3 組對照：docs/review/bazi-report-v2/BEFORE_AFTER.md。
- 10 組資料：docs/review/bazi-report-v2/samples/F01.json—F10.json；比較：REPRESENTATIVE_COMPARISON.json。
- 截圖：docs/review/bazi-report-v2/screenshots；瀏覽器結果：BROWSER_RESULT.json。
- 原文件規則 ID 對照、三合／三會／刑等既有正式缺口仍保留，未自行補寫；管理員稽核區可見。
- 流年缺乏獨立引動的財務／感情領域放在折疊依據，沒有用單一十神套話填滿；是否符合 NT$399 內容深度，需產品方驗收。
- 大運仍按既有年度基準（7 月 1 日）取值，交接年保留日期，不假裝逐日斷事。
- 非全面命理正確性認證；資料一致不等同預測真實人生。正文語氣、相似命盤差異、未成年／退休情境與 PDF 頁數仍需真人驗收。
- 本地使用一次性測試身份及測試 Secret，未接觸正式客戶資料。正式登入仍由既有 Sites／已綁定管理員機制處理。
- 普通客戶切 V2 未授權，禁止自動切換或改 PAID_REPORT_FORMAT_VERSION。

---
以下保留上一輪紀錄，非最新待辦。

## 任務界線
- 最高優先：只做付費命書 V2。普通客戶仍使用 V1；V2 僅管理員預覽。不得更改規則、價格、付款、LINE、兌換權益。
- 基線：正式 v36，cf969cc0a64d3cb8a0fc016abe1ceb59c3f2cd3a。
- 工作區：本檔所在 release-inkwash-20260913；勿重新審計其他 E 槽專案。
- 用戶原指令：附件 cf8117ac-c121-481e-8279-dd55cd78c15b。

## Phase 1｜已完成主要生成／儲存鏈審計
- 排盤：src/lib/bazi/engine.ts；原輸入、真太陽時、十神、藏干、交運日期沿用。
- 判斷／V1：server/private-analysis.mjs；analyzePaidChart → chapters。
- 保存：server/commerce.mjs；兌換時產生 report_json 並綁定命盤；開啟時 currentPaidReport 檢查 formatVersion，若改常數會更新舊 report_json。因此本次絕不改 PAID_REPORT_FORMAT_VERSION，也不將 V2 接上普通兌換流程。
- 閱讀：CommercePages.tsx BookWorkspace；PDF：src/lib/report-pdf.ts，兩者均消費 chapters。
- V1 問題：4 大章混合推導與結論；遠期大運太長；年度用相同備援句；時間以年度取大運，交運年不等於逐日精算。
- 正式規則文件逐條可追溯稽核尚未全面完成；不可把程式定位假稱 Word 規則 ID。

## Phase 2｜已完成
- 共用 server/element-profile.mjs，五級僅為既有分數展示分帶；喜忌取 usefulElementReading。
- V2 必須與同年免費 elementProfile 完全相同，禁止另建判斷。

## Phase 3–4｜進行中
- 已建立獨立 V2 schema／adapter，保留有來源的內容與明確缺口；目前屬內容資料層草稿，不是完成的 V2 產品。
- server/report-v2.mjs：12 主章＋3 附錄、5 年年度輸出、當前／下一大運、年齡分流、來源標記、缺口與精確重複段落稽核。
- server/private-analysis.mjs：僅增加 paidReportSource 讀取適配器，沒有更改既有判斷、V1 版本常數或輸出函式。
- src/lib/report-v2.ts：獨立型別及 PDF 資料轉換。正文欄位保留有測試；尚未實際渲染 PDF，未驗證頁數、分頁或圖表。
- server/report-v2.test.ts：10 組命盤、V1 前後一致、免費／付費五行完全一致、章節識別、年份、未成年標題、錯誤年份與 PDF 欄位完整性。
- DB schema：無 migration；預覽不保存、不寫入 book_reports、不消耗兌換碼。
- 正式規則變化：無。

## 本輪驗證與留存｜2026-09-29
- V2 測試 13 項＋排盤驗收 4 項：17／17 通過。
- 既有 commerce 13 項＋element-profile 5 項＋free-report-v1-5 5 項：23／23 通過。
- 總計 40 項不同測試通過；重跑的 17 項不重複計數。
- tsc -b 通過。尚未跑完整 production build、瀏覽器或 PDF 排版驗收。
- 首次 Vitest 因 esbuild 沙箱父目錄讀取權限未能啟動；授權後重跑通過，非產品測試失敗。
- 真實測試輸出：docs/review/bazi-report-v2/samples/F01.json 至 F10.json。沿用既有測試出生資料，不是正式客戶資料。這些是資料層草稿，不是最終前台樣本。
- 每份 15 章；精確相同段落偵測：F01 9、F02 11、F03 11、F04 11、F05 13、F06 16、F07 13、F08 11、F09 11、F10 11。沒有為了掩蓋重複而直接刪掉不同上下文的結論。
- 管理預覽 API／UI 尚未串接，因此未聲稱登入權限測試完成，也没有任何對外可用 V2 API。
- 本輪未連線寫入正式 DB、未提交兌換碼、未改付款／LINE、未部署。

## 明確缺口（不可自行補規則）
- SOURCE_DOCUMENT_RULE_MAPPING_PENDING：程式輸出來源已定位；原始 Word 規則逐條對照未完成。既有 source_rule_ids 不是本輪重新認證過的原文件編號。
- LUCK_DOMAIN_DEPTH_PENDING：當前／下一大運目前沿用既有概況與優缺點，尚非逐領域深入分析／差異解說。
- YEAR_SEPARATE_DOMAINS_PENDING：既有年度把工作與金錢合併，尚未可靠拆成所有要求的獨立領域。
- PATTERN_SITUATION_AND_ACTION_PENDING：反覆模式已有風險來源，情境與調整方法尚需有依據的編輯整理。
- TWELVE_MONTH_ACTION_EDITORIAL_PENDING：目前只承接當年行動建議，尚未完成 3 做／3 避／3 關鍵字，不冒充逐月預測。
- 若資料不足，FEWER_THAN_THREE_SUPPORTED_PATTERNS／LUCK_DATA_UNAVAILABLE 明確保留，不能臆造補齊。
- 原免費分析已有的合局等 ruleGaps 一併保留，未自行補寫。
- 原 V1 偏技術／斷語式的句子仍有沿用，尚需進一步白話、語氣、敏感結論與重複度審核。

## 未完成
- Phase 5–11：深度白話、當前／下一大運分領域、逐年、三大問題、12 個月建議、去重與一致性驗收。
- Phase 12：管理員 V1/V2 比較入口。
- Phase 13：10 組代表命盤與 Web/PDF 實測。
- Phase 14：只在主要功能與最低安全檢查通過後發布管理預覽，普通客戶不切 V2。
- 尚未部署 V2。下一步：先從上述樣本的重複與來源缺口改善內容，再接獨立且受既有管理登入保護的預覽 API／UI；不要重做 Phase 1，也不要把 adapter 接到普通兌換流程。
- docs/ 目前被專案 Git 忽略規則排除；檔案已在本機保存。若後續需要 commit，須明確 force-add 本任務進度與審核資料，不能假稱目前已推送到遠端。
