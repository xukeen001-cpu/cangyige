# 臺南 V2.1 驗收

出生：1994-05-24 08:35 臺南，男，真太陽時；沿用既有驗收命盤。

- TAINAN_V21.json：完整實際輸出，含來源與缺口。
- PDF_QA.json：最終 PDF 的頁數、五行圖同頁與禁句掃描結果。
- screenshots：桌機／390×844 截圖與每頁 PDF PNG。
- 完整 PDF：專案 output/pdf/藏易閣-臺南-V2.1-驗收命書.pdf。

沒有重新認定原 Word 全部規則已實作。既有規則沒有可靠區分的領域直接標示非主要引動，不補造判斷。

字型來源：https://github.com/google/fonts/tree/main/ofl/notosanstc 。由官方完整可變字型使用 fontTools 4.66.1 轉為靜態 wght=400；網站不需要 fontTools。授權見 public/fonts/NotoSansTC-V21-OFL.txt。下載只在製作 V2 PDF 時進行，不替換 V1 字型。

驗證命令：node scripts/check-report-v21.mjs；node scripts/check-report-v2.mjs；pnpm run build；node scripts/browser-report-v2.mjs；python scripts/check-report-v21-pdf.py。

PDF QA 日期針對本次已留存的 2026-09-30 驗收快照；未來重新產出的滚動日期需同步更新快照斷言，不應固定產品日期。
