# 藏易閣免費排盤 V1.5｜免費／付費契約測試

## 自動測試範圍

| 測試檔 | 驗證內容 |
| --- | --- |
| `server/free-report-v1-5.test.ts` | 10 組虛構命盤的 A 判斷、B selector、C 白話與身份／年齡安全 |
| `server/free-report-v1-5-samples.test.ts` | 由同一組正式輸出重建 10 組人工審核樣本 |
| `src/lib/report-capabilities.test.ts` | 所有免費 CTA 都指向現行可用 capability；不可用能力沒有承諾文案 |
| `server/private-analysis.test.ts` | 1994 臺南規則結果、過往年份 selector、目前大運與 399 舊功能回歸 |
| `src/lib/chart-session.test.ts` | 命盤 token、命盤名稱本機保存、多命盤與刪除 |
| `server/pwa.test.ts` | V1.5 正式標題、繁體中文與 PWA 靜態契約 |
| `server/commerce.test.ts` | 399、兌換碼、多命盤與購買流程未被破壞 |
| `server/line-webhook.test.ts` | LINE Webhook 與既有訊息流程未被破壞 |
| `server/report-pdf.test.ts` | 399 PDF 輸出未被破壞 |
| `src/lib/bazi/acceptance.test.ts` | 1994 臺南固定命例 |

## A｜判得對不對

- 日元等於日柱天干。
- 月令主氣來自現行正式結構計算。
- 身強弱、魁罡、建祿沿用原本正式判斷。
- 目前大運與流年與排盤引擎一致。
- 月令七殺不得自動顯示為七殺格。

## B｜挑得對不對

- 每張命盤只選 1–3 個 natal feature。
- CURRENT_TRIGGER 留在目前運勢區，不混入命局特色湊數。
- 魁罡、建祿成立時，相關正式 feature 必須被選中。
- 今年只顯示 1–2 個主題。
- 過往驗證最多 3 年，重複主標題先去除。

## C｜說得對不對

- 禁止顧問腔與空泛心理句。
- 不暴露私人規則編號、分數、閾值或完整條件。
- 未成年不出現個人財運、換工作、創業、投資或婚姻結論。
- 身份未知時使用條件式工作與感情語境。
- CTA 的 `paid_capability_id` 必須存在且 `paid_available = true`。

## 驗收結果

- 2026-08-31 完整回歸：`11` 個測試檔、`61` 項測試全數通過。
- `npm run build` 已通過；只保留既有 Vite 大型 chunk 提示，沒有建置錯誤。
- 樣本文案文件由相同測試夾具自動生成，不另行手工改寫。
