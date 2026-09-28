# 藏易閣管理中心

## 入口與登入
- 正式入口：https://bazi-mingshu-app.xukeen001.chatgpt.site/admin
- 兌換碼：https://bazi-mingshu-app.xukeen001.chatgpt.site/admin/redeem
- 舊 /admin/redemptions 會重新導向 /admin/redeem。
- 使用原本已綁定的 ChatGPT 帳號登入即可；未綁定帳號仍需首次管理密碼。密碼不存前端。
- 日常不必複製 Secret；登出使用平台登出。登入狀態與舊管理員綁定資料沿用。

## 產生兌換碼
進入「兌換碼管理」，選 1–20 組、填備註、按「產生兌換碼」。
完整代碼僅在建立當次顯示，可逐筆或整批複製。關閉後只能看到末四碼，不提供反查完整碼。
未使用的碼可以作廢或補發；補發會在同一資料庫交易中作廢舊碼及建立新碼。
搜尋備註、末四碼或紀錄編號，每頁 25 筆，統計包含全部歷史資料，不再限制前 100 筆。
沒有新增兌換碼到期規則，避免改變既有客戶權益；命書原有 30 天保留規則不變。

## 數據定義
- 獨立訪客：隨機瀏覽器識別，30 天有效；不是跨裝置或真實身分的人數。
- 工作階段：閒置 30 分鐘或換 UTM 活動後建立新 session。
- 事件：造訪、開始排盤、完成排盤、查看結果及三類服務點擊。
- 每次點擊計入事件次數；里程碑同一 session 僅記一次。
- 漏斗依同 session 的事件順序計算。直接進入 399 的客戶不會被當作完成全部步驟。
- 點擊不等於 LINE 加好友、匯款、付款或成交。不同來源／活動表的轉換率為 LINE 點擊工作階段／全部工作階段。
- 日期以 Asia/Taipei（UTC+8）計算，支援今天、昨天、7 天、30 天、全部。
- 來源支援 YouTube、Instagram、Facebook、Google、LINE、Direct、Other；來源不確定時不自行推測。
- 匿名事件與兌換／命盤資料不做個人對應，不收出生資料、LINE ID、姓名、電話、IP 原文或完整來源 URL。
- UTM 標籤限英文字母開頭及英數、底線、連字號。請勿在活動名稱放客戶個資。
- 本輪以前沒有 analytics，不能補回過往流量；瀏覽器封鎖、清除儲存、跨裝置或離站時可能漏記。

## Shorts
在「Shorts 活動分析」輸入 shorts_test_01，即可複製：
https://bazi-mingshu-app.xukeen001.chatgpt.site/?utm_source=youtube&utm_medium=shorts&utm_campaign=shorts_test_01&utm_content=link_bio
每支影片換獨立 campaign；同影片不同位置可換 content。後台活動表顯示流量最高的 200 組。
驗證：用一般瀏覽器打開上述連結，完成排盤、點服務入口，再登入後台重新整理。無須新增付費分析工具。

## 架構與資料
- 原有 React/Vite 前台及 Cloudflare Worker 不替換。
- D1 DB 沿用；analytics_events 保存事件；admin_rate_limits 保存雜湊限速視窗。
- 新 migration：0004_admin_analytics.sql；新增上述兩表、索引，以及 redemption_codes.claim_id。
- claim_id 用不可猜測操作 ID 取代時間碰撞判定，確保競態下只有同一兌換交易可授權命書。
- 無 DROP、TRUNCATE、舊資料回填或改寫 hash；不修改已部署的 0001–0003。
- 保留 REDEMPTION_PEPPER、REDEMPTION_ADMIN_SECRET 和所有 LINE 設定。更換 PEPPER 會使舊碼失效，禁止為本次升級輪替。
- 沒有新正式 Secret，DB 綁定沿用；Sites 發布會套用 SQL migration。
- LOCAL_DB_PATH 僅本機測試使用，不要放在正式環境。

## 測試
執行原有 vitest 全套，加 server/admin-upgrade.test.mjs 的真實 SQLite prepared/batch 與交易測試。
scripts/admin-e2e.mjs 只允許 localhost/127.0.0.1，使用假帳號與獨立測試資料庫。
需設定 PLAYWRIGHT_MODULE_PATH、CHROME_PATH；正式網站不提供測試登入或測試 API。
舊樣本測試需先建立 docs/review/free-report-v2 輸出資料夾。

## 已知界線
- 自訂日期目前未加入，避免把非必要功能延長至後續階段。
- 無真實 LINE 加好友或付款歸因；僅記錄點擊。
- 防灌水限速不能證明真實人數，也不能完全排除自動化流量。
- 本次不增加新退款、付款、價格或服務承諾。
