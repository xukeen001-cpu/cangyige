# 藏易閣｜免費排盤與真人解盤

手機優先的獲客網頁 App：使用者輸入國曆出生資料後，瀏覽器完成確定性排盤，同站私人規則服務再依老師規則庫產生命盤特點、全部大運、近五年回看和當年概要，最後整理諮詢資料並引導使用者聯絡真人老師。

第一階段不使用 OpenAI API、不提供 AI 聊天、不要求註冊、不接線上支付。免費排盤成功後，同站 D1 會保存一份最長 30 天的結構化命盤，讓客戶從免費結果接續 NT$399 命書而不必重填；瀏覽器只保存隨機存取憑證，出生資料不會出現在公開網址。LINE 服務只保存不可逆雜湊的 LINE 使用者代碼與 Bot／人工服務狀態，不保存 LINE 顯示名稱或完整對話內容。

## 已完成范圍

- 公歷出生日期、時間、國家／地區、城市、性別、真太陽時表單
- 城市中心經緯度與 IANA 歷史時區自動映射
- 標準時間、真太陽時、前后節氣、四柱、藏干、十神
- 大運順逆、起運年齡、交運日期、十步大運、當前大運、流年
- 3–5 項公開命盤特點，綜合月令、十神、根氣、合沖與當前大運
- 最近五年逐年驗證及“很符合／部分符合／不太符合”反饋
- 當前年份的機會、風險、注意領域和整體趨勢
- 免費排盤到 NT$399 命書的同一份命盤接續、重新整理復原與更換命盤
- 兌換碼、命盤與「卷首語＋四大深度部分」規則命書的一對一關聯
- 真人咨詢主題、具體問題、咨詢摘要、復制和外部聯系方式
- 手機／平板／桌面響應式頁面、免責聲明和隱私說明
- 運行時固定命例安全閘門、自動化測試和生產構建

瀏覽器只接收最終中文結論，不包含 Rule ID、喜忌推導、規則權重或老師原始資料。私人判斷實現在 `server/private-analysis.mjs`，不會進入 `dist` 瀏覽器產物；Word、Excel 和臨時提取文件也不會進入部署。項目必須使用私有代碼倉庫，不能把服務端規則源碼上傳到公開倉庫。

## 1994 臺南固定驗收

引擎必須先通過以下命例，網頁才允許生成任何后續命書內容：

```text
輸入：1994-05-24 08:35，臺灣臺南，男，采用真太陽時
真太陽時：1994-05-24 08:39:07（約 08:39）
四柱：甲戌、己巳、庚戌、庚辰
大運：順排
起運：約 4 歲 3 個月 17 天，1998-09-10 交運
序列：庚午、辛未、壬申、癸酉、甲戌、乙亥、丙子、丁丑
2026：壬申大運、丙午流年
```

固定驗收既存在于測試，也存在于 `src/lib/bazi/acceptance.ts` 的運行時安全閘門。未來修改引擎后，只要其中一項不一致，用戶提交表單時會看到停止提示，報告不會繼續生成。

單獨運行驗收：

```powershell
pnpm test:acceptance
```

## 本機安裝與運行

要求：Node.js 20 或更新版本，推薦使用 pnpm 9 或更新版本。

```powershell
# 進入本項目目錄后
corepack enable
pnpm install

# 必須先運行固定命例與全部回歸測試
pnpm test:acceptance
pnpm test

# 啟動本機開發服務
pnpm dev
```

瀏覽器打開終端顯示的地址，默認是 [http://localhost:5173](http://localhost:5173)。首頁的“填入臺南驗收示例”可以一鍵完成固定命例的端到端檢查。

生產模式本機檢查：

```powershell
pnpm build
pnpm preview
```

默認預覽地址是 [http://localhost:4173](http://localhost:4173)。`pnpm preview` 會同時提供 `dist/` 頁面和 `/api/analyze` 私人規則接口，不能只用普通靜態文件服務器代替。

## 聯系方式配置

復制示例配置，并填寫需要啟用的公開聯系方式：

```powershell
Copy-Item .env.example .env.local
```

```dotenv
VITE_CONTACT_LINE_URL=https://line.me/R/ti/p/@445vswqi
VITE_CONTACT_WECHAT_ID=your-wechat-id
VITE_CONTACT_WHATSAPP_URL=https://wa.me/886900000000
VITE_CONTACT_INSTAGRAM_URL=https://instagram.com/your-account
VITE_CONTACT_EMAIL=teacher@example.com
VITE_TEACHER_NAME=真人八字老師
```

所有 `VITE_` 值都會出現在瀏覽器產物中，因此這里只能填寫公開聯系方式，不能填寫密鑰、私人規則或后臺憑證。未填寫任何聯系方式時，頁面仍可復制完整咨詢摘要，并明確提示管理員尚未配置渠道。

官方 LINE 已預設為 `https://line.me/R/ti/p/@445vswqi`。按鈕會先復制完整咨詢資料，再打開 LINE 好友加入頁；WhatsApp 會自動附帶整理好的咨詢文本，其他社交渠道會先復制文本再打開相應頁面。微信只顯示公開賬號，電子郵件會自動填入主題和正文。

## LINE Messaging API 正式串接

正式 Webhook URL：

```text
https://bazi-mingshu-app.xukeen001.chatgpt.site/api/line/webhook
```

正式部署環境必須建立下列變數。前兩項是機密，絕對不能加上 `VITE_` 前綴，也不能寫入 `.env.example` 以外的版本控制檔案：

| 變數 | 類型 | 取得位置／用途 |
| --- | --- | --- |
| `LINE_CHANNEL_SECRET` | Secret | LINE Developers Console → Messaging API channel → Basic settings → Channel secret；驗證 `x-line-signature` |
| `LINE_CHANNEL_ACCESS_TOKEN` | Secret | LINE Developers Console → Messaging API channel → Messaging API → Channel access token；呼叫 Reply API |
| `PUBLIC_SITE_URL` | 一般變數 | 正式網站根網址；目前已設定為 `https://bazi-mingshu-app.xukeen001.chatgpt.site` |

請在部署平台的網站專案設定中開啟 **Environment variables / Secrets**，由帳號持有人本人輸入前兩個值並保存。不要把 Secret／Token 貼到聊天、GitHub、前端設定或截圖中。修改環境變數後必須重新部署最新版本，新的部署才會讀到新值。

LINE Developers Console 設定順序：

1. 登入 [LINE Developers Console](https://developers.line.biz/console/)，選擇「藏易閣」所屬 Provider 與 Messaging API channel。
2. 開啟 **Messaging API** 分頁，在 **Webhook settings** 的 **Webhook URL** 按 **Edit**，貼上上方正式 URL 並按 **Update**。
3. 開啟 **Use webhook**；建議同時開啟 **Webhook redelivery**。
4. 確認部署環境變數已保存並重新部署後，按 Webhook URL 旁的 **Verify**。只有顯示成功才算完成串接。
5. 在 LINE Official Account Manager 的回應設定中使用 Bot 模式、開啟 Webhook；若歡迎訊息由本專案處理，請關閉管理後台內建的加入好友歡迎訊息，避免使用者收到兩次。

Webhook 已實作原始請求本文的 HMAC-SHA256 簽章驗證、512 KB 大小限制、`follow`、文字訊息、`postback`、歡迎訊息、免費排盤、399 命書、真人解盤、兌換碼／客服入口，以及切換人工後暫停 Bot 回覆。兌換碼／客服按鈕會直接建立人工服務狀態並回覆等待訊息，不再把客戶導回網站形成循環。自動測試使用假憑證，不會接觸正式 Secret／Token：

```powershell
pnpm exec vitest run server/line-webhook.test.ts
```

正式驗收必須由帳號持有人在手機 LINE 實測：加入好友只收到一次歡迎訊息、三個歡迎入口可點、圖文選單六格可用、文字訊息可回覆、399／真人解盤／兌換碼與客服入口可達，以及切換人工後 Bot 不再插話。尚未完成環境變數、Webhook Verify 與手機實測前，不得標示為「已串接完成」。

## NT$399 命書、兌換碼與真人解盤

正式網站提供三個獨立入口：

- `/product`：NT$399 八字命書商品頁。從免費結果進入時自動顯示目前命盤；從 LINE 直接進入且沒有命盤時，才顯示出生資料表單。匯款資料只透過官方 LINE 人工提供。
- `/redeem`：一次性兌換碼入口。兌換時將兌換紀錄綁定目前命盤並立即以服務端規則庫產生「卷首語＋四大深度部分」命書，成功後建立 30 天瀏覽工作階段。原始兌換碼不寫入資料庫，只保存加鹽雜湊與末四碼。
- `/consultation`：NT$3,600／45 分鐘真人解盤預約頁，只在客戶主動送出時保存主題、1–3 個問題、可預約時段與同意狀態。

正式部署另需兩個僅供服務端使用的 Secret：

| 變數 | 用途 |
| --- | --- |
| `REDEMPTION_PEPPER` | 兌換碼與工作階段雜湊；請使用至少 32 bytes 的隨機值，啟用後不要任意更換 |
| `REDEMPTION_ADMIN_SECRET` | 保護發碼、清單、作廢與補發管理 API；只能由營運者在部署平台 Secret 介面輸入 |

不要把上述值貼進聊天、提交到 Git，或加上 `VITE_` 前綴。管理 API 只會在建立或補發時回傳一次原始兌換碼；後續清單只顯示末四碼。圖文選單圖片來源為 `public/line-rich-menu.png`，六格順序為免費排盤、NT$399 命書、真人解盤、影音頻道、蝦皮商城、兌換碼／客服；蝦皮沿用既有後台正式賣場 `https://shopee.tw/shop/955564906`，影音在正式網址設定前只顯示預留說明，不臆造外部連結。

### 兌換碼管理後台

正式管理網址：

```text
https://bazi-mingshu-app.xukeen001.chatgpt.site/admin/redemptions
```

後台採用 ChatGPT 安全登入。第一次使用時，管理員先登入自己的 ChatGPT 帳號，再輸入一次 Sites 中的 `REDEMPTION_ADMIN_SECRET` 完成帳號綁定；後續只要使用同一個 ChatGPT 帳號登入，不需要再次複製或保存技術 Secret 到瀏覽器。

日常操作：

1. 開啟管理網址並使用已綁定的 ChatGPT 帳號登入。
2. 選填客戶稱呼／訂單用途，按「一鍵產生高強度兌換碼」。
3. 新碼只完整顯示一次，按「複製給客戶」後傳至官方 LINE。
4. 清單可依未使用、已兌換、已作廢篩選，並查看建立、兌換與作廢時間。
5. 未使用代碼可作廢或補發；補發會先作廢舊碼，再完整顯示一次新碼。備註可隨時修改。

資料庫不保存可還原的完整兌換碼。管理員清單只保存末四碼、狀態、時間與最多 120 字的營運備註；管理員帳號只保存以服務端機密雜湊後的識別值。

### 免費排盤接續 399 的資料流程

1. 免費排盤先通過 1994 臺南安全閘門，再產生完整結構化命盤。
2. `POST /api/charts` 把結構化命盤保存到 `chart_records`，有效期 30 天；回傳一組隨機存取憑證。
3. 瀏覽器的 `localStorage` 只保存該憑證。`/product` 與 `/redeem` 透過 `X-Chart-Token` 讀取同一份命盤摘要，網址不攜帶生日、城市或四柱。
4. 兌換成功時，`redemption_codes.chart_id`、`report_sessions.chart_id` 與 `book_reports.chart_id` 指向同一份命盤；同一碼不能再替第二份命盤生成命書。
5. 命書由 `server/private-analysis.mjs` 讀取該命盤，依既有規則計算命局強弱、月令格局、喜忌用神、夫妻宮、神煞、大運與流年後生成，包含過去三年驗證、未來三年精批及專屬開運方案；不使用固定示例，規則編號、權重與原始判斷不傳到瀏覽器。

## 安裝成手機 App

本項目已經包含 PWA 應用清單、主屏幕圖標、獨立顯示模式和基礎離線頁面。部署到 HTTPS 網站后：

- Android / Chrome：點擊頁面右上角“安裝 App”，或在瀏覽器菜單選擇“安裝應用”。
- iPhone / Safari：點擊“分享”，再選擇“加入主畫面”。
- 已安裝后會以獨立窗口啟動，不顯示普通瀏覽器地址欄。

排盤頁面可以從主屏幕打開；完整命書分析仍需要網絡連接同站私人規則服務。

項目的線上版本由 Sites 托管；`.openai/hosting.json` 只保存公開項目編號，不包含密鑰。私人規則原始文檔、環境變量、構建緩存與本機開發說明均已從源碼提交范圍排除。

## 排盤實現說明

核心實現位于 `src/lib/bazi/engine.ts`，參考數據位于 `src/data/solar-terms.json`。當前支持 1901–2100 年出生資料。

- 以 IANA 時區處理當地歷史標準時間和夏令時
- 真太陽時先消除夏令時，再加入經度修正與均時差
- 年柱以立春為界，月柱以十二“節”為界
- 日柱使用 JDN，并以 2024-10-27 甲子日為錨點
- 月干使用五虎遁，時干使用五鼠遁
- 大運順逆按性別和年干陰陽判斷
- 起運按出生時刻到相鄰節的間隔換算，3 日為 1 年、1 日為 4 個月
- 節氣、時辰與換日邊界附近會在結果中顯示復核警告

城市列表位于 `src/data/cities.ts`。新增城市時必須填寫國家／地區、顯示名稱、緯度、經度和 IANA 時區；不要只填寫固定 UTC 偏移。

## 數據與隱私邊界

出生排盤與 LINE 服務採不同的資料保存邊界：

- 出生資料在使用者主動排盤後建立最長 30 天的結構化命盤工作階段，供免費結果、399 商品頁與兌換流程接續使用
- 瀏覽器只保存高強度隨機憑證；出生資料、完整命盤與報告憑證都不放在公開 URL
- 近年回饋只寫入目前瀏覽器的 `sessionStorage`，關閉工作階段後失效
- 規則服務不寫檔、不記錄請求本文，也沒有使用者帳號；命盤與已購命書只寫入受保護的同站 D1 資料表
- LINE 只保存雜湊後的使用者代碼、Bot／人工狀態與必要時間戳；不保存完整對話內容
- 訂單、兌換碼、報告工作階段與預約資料表已建立，但只有在使用者主動提交相應流程後才可寫入最少必要資料
- 只有用戶主動點擊復制、電子郵件或外部社交渠道時，咨詢資料才會離開頁面
- `docs/`、`.codex_work/`、Word、Excel 和測試文件不會進入公開部署上傳范圍
- 老師規則只在服務端執行；瀏覽器響應僅包含最終結果，不返回規則編號、依據或內部評分

如果下一階段需要保存預約，建議只在用戶明確提交后保存最少字段，并增加單獨的隱私同意、刪除期限、訪問權限和服務端加密；不要直接把當前頁面狀態自動上傳。

## 項目結構

```text
src/
  App.tsx                         完整頁面流程與交互
  styles.css                     手機優先視覺系統
  data/cities.ts                 城市、經緯度與 IANA 時區
  data/solar-terms.json          1900–2101 節氣邊界參考數據
  lib/bazi/engine.ts             確定性排盤引擎
  lib/bazi/acceptance.ts         1994 臺南運行時安全閘門
  lib/bazi/*.test.ts             排盤與固定命例測試
  lib/chart-session.ts           不透明命盤憑證與跨頁接續
  lib/report/api.ts              調用同站私人規則服務
  lib/report/consultation.ts     真人咨詢摘要整理
public/
  _headers                       靜態部署安全響應頭
  manifest.webmanifest           PWA 安裝清單
  sw.js                          離線應用殼
server/
  private-analysis.mjs           老師規則庫的服務端執行層
  commerce.mjs                   命盤保存、兌換綁定與 399 命書工作階段
  private-analysis.test.ts       私人規則輸出測試
  pwa.test.ts                    可安裝 App 測試
  index.mjs                      本機頁面與規則 API 服務
scripts/
  build-sites-worker.mjs         線上 Worker 打包工具
api/analyze.mjs                  Vercel Serverless 入口
functions/api/analyze.js         Cloudflare Pages Functions 入口
```

## 自動化測試

```powershell
pnpm test              # 當前全部 33 項測試
pnpm test:acceptance   # 只跑 1994 臺南固定命例
pnpm build             # TypeScript 檢查與 Vite 生產構建
```

當前測試覆蓋固定命例的真太陽時、四柱、大運順逆、起運、八步序列、2026 歲運，另覆蓋歷史時區、真太陽時開關、日柱錨點、公開特點數量、五年回看和當年概要。

## 免費部署

### Cloudflare Pages

1. 把項目推送到私有 Git 倉庫。不能使用只上傳 `dist/` 的方式，因為近年分析需要 Pages Functions 執行私人規則。
2. 新建 Pages 項目，框架選擇 `Vite`。
3. Build command 填 `pnpm build`，Build output directory 填 `dist`。
4. Node 版本設為 20；按需添加與 `.env.example` 同名的公開環境變量。
5. 部署后用 HTTPS 地址重新跑一次臺南示例和咨詢按鈕。

`functions/api/analyze.js` 會提供同站分析接口；`public/_headers` 會隨構建復制到 `dist/`，Cloudflare Pages 會應用其中的內容安全、禁用嵌入和權限策略。

### Vercel

1. 導入私有項目倉庫，不要把服務端規則放入公開倉庫。
2. Framework Preset 選擇 `Vite`，Build Command 使用 `pnpm build`，Output Directory 使用 `dist`。
3. 在 Project Settings → Environment Variables 中配置公開聯系方式。
4. 部署前確認 `.vercelignore` 保持存在，它會排除 `docs`、Word、Excel、測試和本地提取文件。

兩種方案的免費層都足以運行本階段 App；需要平臺提供的免費 Serverless Function，但不需要數據庫或 API 密鑰。上線后聯系方式、隱私文案和真人服務價格仍應由運營方最終確認。

## 內容邊界

免費頁只說明整體趨勢，不免費提供完整十年逐年分析、月份細節、具體事件發生時間或處理方式。咨詢區明確把這些內容留給真人老師結合客戶實際情況判斷。頁面底部始終顯示：

> 本服務提供傳統命理文化分析與娛樂參考，不應作為醫療、法律、投資或其他重大決定的唯一依據。
