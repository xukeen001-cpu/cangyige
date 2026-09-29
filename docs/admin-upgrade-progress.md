# 藏易閣管理中心升級進度

## 2026-09-28
- 階段：Phase 1 審計完成，Phase 2 架構確認，正在實作。
- 起始版本：d156995772add4b6e4bd0996df2555e517c393dd（正式版本 34）。
- 技術：React 18 / Vite / TypeScript；Cloudflare Worker；既有 DB 綁定 Cloudflare D1；Sites 部署。
- 舊後台：/admin/redemptions；客戶：/redeem；API：/api/admin/redemptions、/api/redeem。
- 舊系統評級 B：保留資料與安全雜湊、既有 ChatGPT 帳號綁定；修正列表只取 100 筆、缺乏批次建立、缺乏登入節流、兌換批次以時間判定所有權與補發非原子操作。
- 正式資料基線：redemption_codes 共 4 筆，全部 redeemed。識別與狀態快照只保留驗證記憶體，不寫公開文件。
- 不變：PEPPER、既有 hash 格式、所有舊 migration、命書規則、價格、LINE、付款與主要視覺。
- 方案：同一 /admin 登入；新增 analytics_events / admin_rate_limits；匿名 ID、路徑白名單與 UTM 標籤，拒收出生資料、姓名等欄位；統計儲存在 D1。
- 訪客定義：同瀏覽器匿名 ID（30 天），非真實跨裝置人數；session 30 分鐘閒置到期；漏斗使用同 session 且依事件時間排序。
- 兌換碼完整內容只在建立當次顯示，維持舊系統安全原則；可搜尋全部歷史紀錄並分頁。
- Migration：0004_admin_analytics.sql；只新增表、索引與 nullable claim_id，不刪改舊資料。
- Secrets：沿用 REDEMPTION_ADMIN_SECRET、REDEMPTION_PEPPER；不要求使用者貼出。
- 已完成測試：16 個測試檔、87 項測試通過；TypeScript 與正式 build 通過。包含真實 SQLite 舊資料遷移、併發兌換、原子補發、分頁、權限及統計漏斗。
- 下一步：無待辦開發或部署；使用者可用原管理帳號驗收正式登入。
- 2026-09-29 續作：Phase 3–6 程式已完成，進度文件先前未即時同步。0004 migration 已建立，新增統計／節流表及 claim_id 欄位，不刪除舊資料。
- Phase 7 完成：88 項測試（16 個檔案）通過、12 項 Chrome 端到端流程通過、TypeScript／正式建置通過。手機 390×844、桌機 1440×1000 已留圖。
- 續作必要修正：測試選取手機可見入口；新增升級前舊雜湊碼 migration 後兌換測試；測試資料唯一備註避免重跑干擾；管理頁補 20px 閱讀邊距。
- 舊碼驗證：本機升級前建立 issued 舊碼，升級後成功產生命書；第二次拒絕。正式 4 筆已用碼不消耗、不改寫。
- Phase 8 完成：正式 v35，部署 succeeded；程式 SHA f7896e5f030d0ed53fca1534fd093ba655b3b285。網址不變，環境設定 revision 10 沿用。
- 發布後 read-only 比對：4 筆兌換碼全部原欄位完全相同；2 筆管理員綁定完全相同；orders／book_reports／report_sessions 皆與發布前同為 0。新增兩個資料表可讀，migration 成功。
- 正式 ChatGPT OAuth 與實體手機 LINE 需本人驗收，本輪未代替本人登入，也未消耗正式兌換碼。
- Windows 打包 helper 缺 bash：保留已成功推送的精確來源，使用同版官方 prepare-site-build 與原生 tar 完成封裝；只移除封裝暫存的重複 migration 副本，未刪除專案或客戶資料。
