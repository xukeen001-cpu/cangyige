# 藏易閣免費排盤 V1.5｜ChatGPT 專案審核摘要

## 1. Repository 與審核範圍

- GitHub repository：`xukeen001-cpu/bazi-mingshu-app`
- Remote：`https://github.com/xukeen001-cpu/bazi-mingshu-app.git`
- 本輪開始時工作 branch：`codex/home-inkwash-v3`
- 審核 branch：`review/free-report-v1.5`
- 本輪修改前 commit：`e0b40249adaeef54f97a3ae765f459b9cf293403`
- 本輪目的：免費排盤 V1.5 的規則輸出分層、前台資訊架構、白話文案、免費／付費能力契約與驗收資料。
- 本輪不包含：merge、正式部署、production 修改、價格調整、付款或 LINE 正式流程重做。

## 2. 本輪修改檔案

### UI 與手機版

- `src/App.tsx`
  - 免費結果順序改為：命盤確認、命局核心、命局特色、發展優勢、需要留意、目前運勢、過往驗證、進一步看懂、基礎命書、真人完整解盤。
  - 免費頁不再展開全部大運。
  - 今年流年改為 1～2 個正式成立的主要主題。
- `src/components/BirthChartForm.tsx`
  - 新增選填命盤名稱；名稱只用於辨識，不進入排盤或規則判斷。
- `src/styles.css`
  - 補齊 V1.5 區塊的手機閱讀、卡片、折疊與對比樣式；沿用既有明亮文人水墨視覺。
- `src/pages/CommercePages.tsx`
  - 399／兌換頁顯示同一份命盤名稱，並移除圖片屬性的 React 開發警告。
  - 未修改價格、付款指示、兌換碼判斷或 LINE 購買流程。

### Adapter、feature 與內容挑選

- `server/private-analysis.mjs`
  - 在既有正式規則結果與免費前台之間新增標準化 feature adapter。
  - 新增 `BASE`、`ENHANCED`、`DISTINCTIVE`、`CURRENT_TRIGGER` 四層深度。
  - 新增免費 selector：命局特色選 1～3 項、今年選 1～2 個主題、過往五年選 2～3 年並去除重複主標題。
  - 新增年齡與身份語境翻譯；未成年不輸出成人工作、投資或婚姻結論。
  - 免費回應只暴露 `FORMAL:` 結果識別碼，不暴露私人規則編號、分數、閾值與完整成立條件。
- `src/lib/report/types.ts`
  - 新增標準化 feature、核心、目前運勢、CTA 與 capability 型別。
- `src/lib/report-capabilities.js`
- `src/lib/report-capabilities.d.ts`
  - 建立免費 CTA 與 NT$399 現行能力的單一對應表。
- `src/lib/chart-session.ts`
  - 以命盤代號保存本機顯示名稱，不把名稱加入 `BaziInput`。
- `server/commerce.mjs`
  - 只修正 `localhost:5173` 經 Vite 代理到 `127.0.0.1:8787` 時的同源判斷，使本機免費排盤後可以保存同一份命盤。
  - 外部來源仍會回傳 403；正式付款、兌換與價格邏輯沒有改動。
- `src/main.tsx`、`public/sw.js`
  - 修正本機曾安裝 PWA 後可能讀取舊前端模組、造成排盤結果白屏的問題。
  - 正式環境仍保留 PWA 安裝與離線殼。

### 文案模板

- `server/private-analysis.mjs`
  - 優勢與風險改成具體行為和事件方向，不使用泛化顧問腔。
  - 身份未知時使用「如果目前是上班族／如果自己接案或經營事業」及「若目前有感情對象」。
  - 免費正式 UI 統一移除本輪指定禁用詞，例如「底子、吃虧、辨識度、落地、賽道、抓手」。
- `src/App.tsx`
  - 區塊標題與說明改為臺灣使用者容易理解的繁體中文。

### 測試

- `server/free-report-v1-5.fixtures.ts`
- `server/free-report-v1-5.test.ts`
- `server/free-report-v1-5-samples.test.ts`
- `src/lib/report-capabilities.test.ts`
- `server/private-analysis.test.ts`
- `server/commerce.test.ts`
- `server/pwa.test.ts`
- `src/lib/chart-session.test.ts`

## 3. 明確未修改的正式八字核心

以下核心檔案與成立條件沒有修改：

- `src/lib/bazi/engine.ts`
- `src/lib/bazi/constants.ts`
- `src/lib/bazi/types.ts`
- `src/lib/bazi/acceptance.ts`
- 專案內八字 Word／Excel 規則與萬年曆原始資料檔

因此本輪沒有修改：

- 排盤核心算法
- 真太陽時算法
- 喜用神算法
- 正式格局成立條件
- 十神正式判斷規則
- 大運算法
- 流年算法
- 八字核心規則庫

`server/private-analysis.mjs` 本輪確實有修改，但修改範圍是「既有正式結果轉成何種免費 feature、挑哪些內容、如何白話呈現」，不是改寫八字成立條件或用外部理論覆蓋規則庫。

## 4. 價格、付款與 LINE 核對

- NT$399 基礎命書價格：未修改。
- NT$3,600 真人解盤價格：未修改。
- 付款流程：未修改。
- LINE 正式流程：未修改；`server/line-webhook.mjs` 沒有本輪差異。
- 兌換碼狀態、作廢、補發與管理後台：未修改。
- `server/commerce.mjs` 有本輪差異，僅為本機 Vite 代理的 loopback 同源相容性，並有「本機允許、外站拒絕」自動測試。
- `src/pages/CommercePages.tsx` 有本輪差異，只接入命盤顯示名稱及移除 React 圖片警告，沒有更改價格或付款／LINE 動作。

## 5. 測試結果

- 完整回歸：11 個測試檔、61 項測試全部通過。
- 失敗測試：0。
- `npm run build`：通過。
- 建置只保留既有 Vite 大型 chunk 提示，沒有建置錯誤。
- Google Chrome 390 × 844 實際操作：通過。
- 1994 臺南固定命例：真太陽時 08:39；四柱甲戌、己巳、庚戌、庚辰；壬申大運；2026 丙午流年。
- Chrome 實測：命盤保存成功、可接續 NT$399、正式 UI 禁用詞為 0、主控台錯誤為 0。

詳細測試契約見：[FREE_PAID_CONTRACT_TEST.md](./FREE_PAID_CONTRACT_TEST.md)。

## 6. 尚有的 RULE_GAP

完整內容見：[FREE_REPORT_RULE_GAPS.md](./FREE_REPORT_RULE_GAPS.md)。目前包含：

1. 只有 BASE／ENHANCED 時，發展方向仍較寬。
2. 同一十神主題的成果型態仍缺少部分正式分流。
3. 跨越 20 歲的大運沒有「提早工作／提早收入」正式分支。
4. 過往年份能排序，但同類事件在不同年份的細分仍有限。
5. 刑、三合、三會尚未形成正式公開 feature。

遇到上述缺口時，免費前台不會自行補外部命理規則，只輸出現有正式能力。

## 7. 免費版與 NT$399 capability mapping 缺口

現行可用：

- `PAID_CHART_CORE`
- `PAID_ADULT_LIFE_DOMAINS`
- `PAID_MINOR_LIFE_DOMAINS`
- `PAID_ALL_LUCK_OVERVIEW`
- `PAID_CURRENT_LUCK_YEARLY`
- `PAID_TRANSITION_YEAR`
- `PAID_PDF_EXPORT`

目前不可承諾、固定為 `paid_available = false`：

- `PAID_PUBLIC_EVIDENCE_CHAIN`
- `PAID_NEXT_LUCK_FIXED_PREVIEW`
- `PAID_VISUAL_LUCK_TIMELINE`
- `PAID_FIXED_HUMAN_QUESTIONS`
- `PAID_TEEN_EARLY_INCOME_BRANCH`
- `PAID_UNSUPPORTED_COMBINATIONS`

完整邊界見：[FREE_PAID_CONTENT_CONTRACT.md](./FREE_PAID_CONTENT_CONTRACT.md)。

## 8. 手機版已知問題

- 實際結果內容較長；過往驗證已預設折疊，但完整閱讀仍需要向下捲動。
- 本輪實機視覺驗收使用 390 × 844；CSS 已涵蓋較小寬度，但 320px 裝置尚未逐頁人工截圖。
- 免費結果目前沒有章節浮動目錄；不影響功能，但長頁快速跳轉仍可再改善。
- 以上均不是排盤、命盤保存或 NT$399 接續的阻斷問題。

## 9. 尚未確認的產品決策

- 年滿 20 歲切換成人語境是否長期固定，或未來需要由產品方配置。
- 是否要在未來正式提供下一大運固定 2～3 年預覽。
- 是否要建立公開證據鏈、視覺大運時間軸與固定真人問題清單。
- 上述能力目前一律不在免費 CTA 中承諾，不阻擋本輪 V1.5 審核。

## 10. 手機版截圖索引

| 審核畫面 | 截圖 |
| --- | --- |
| 首頁／排盤頁 | [01-home-birth-form.png](./screenshots/01-home-birth-form.png) |
| 命盤確認 | [02-chart-confirmation.png](./screenshots/02-chart-confirmation.png) |
| 命局核心 | [03-core.png](./screenshots/03-core.png) |
| 命局特色 | [04-features.png](./screenshots/04-features.png) |
| 發展優勢 | [05-advantages.png](./screenshots/05-advantages.png) |
| 需要留意 | [06-risks.png](./screenshots/06-risks.png) |
| 目前運勢階段 | [07-current-stage.png](./screenshots/07-current-stage.png) |
| 過往年份驗證 | [08-past-reviews.png](./screenshots/08-past-reviews.png) |
| NT$399 CTA | [09-paid-cta.png](./screenshots/09-paid-cta.png) |
| 手機版完整結果頁 | [10-mobile-full-result.png](./screenshots/10-mobile-full-result.png) |

## 11. 建議審核順序

1. 先讀 [FREE_REPORT_V1_5_SAMPLE_OUTPUTS.md](./FREE_REPORT_V1_5_SAMPLE_OUTPUTS.md)，逐盤檢查「判得對不對、挑得對不對、說得像不像人話」。
2. 再讀 [FREE_REPORT_RULE_GAPS.md](./FREE_REPORT_RULE_GAPS.md)，確認未支援內容沒有被前台自行補寫。
3. 對照 [FREE_PAID_CONTENT_CONTRACT.md](./FREE_PAID_CONTENT_CONTRACT.md) 與 capability mapping，檢查免費／付費邊界。
4. 最後檢查本目錄截圖，確認手機資訊架構與 CTA。

本審核 branch 只供 ChatGPT 專案與產品方審核；沒有部署、沒有合併到正式 branch。
