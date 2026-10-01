# 藏易閣共用 AI Judgment Core｜獨立開發版

日期：2026-10-01。狀態：可執行 mock 端到端測試；未接正式 API、未部署、未切換 FREE／PAID。

## 先說限制

這是實際程式碼，不是只寫設計；但 mock 是抽取既有結論的測試替身，不是真 AI，也不證明個人化寫作或命理判斷品質。
六部古籍目前只有待匯入目錄，沒有假造原文。檢索、適用條件、衝突融合流程以清楚標示的合成資料測試。正式古籍內容核對、版權與條件審核尚未完成。
現有 V2.1 未全面暴露原規則 predicate／Word 條文 ID；adapter 保留現有程式來源、triggered rule IDs 與缺口，不把自行產生的 evidence_id 冒充正式原規則編號。
目前保守 validator 能檢查結構、引用、允許結論、過度斷言及改寫待審，不能數學證明語意正確或命理有效。自由改寫需可信語意審查，不能只靠合法 evidence_id 過關。

## 現況審計（針對本輪必要路徑）

| 項目 | 正式 FREE | 正式 PAID V2.1 |
| --- | --- | --- |
| 排盤 | src/lib/bazi/engine.ts | 同一份保存的命盤 |
| 核心规则 | server/private-analysis.mjs 的 analyzePrivateChart | generateReleasedReport → generateReportV2 → paidReportSource |
| 五行／喜忌 | element-profile.mjs，既有 structure/usefulElementReading | 使用 free.elementProfile，不另算第二套 |
| 文案 | freeUiLanguage、feature selection、既有規則句 | report-v2-editorial.mjs、report-v21-rc-editorial.mjs |
| AI／Prompt | 未呼叫外部模型 | 未呼叫外部模型 |
| API | server/index.mjs 的私人規則端點 | /api/redeem、/api/report-session |
| 共用狀態 | 未持久化共用 Master Judgment | 保存已生成命書，非共用 Judgment |

結論：並非兩套完全不同的五行演算法，但有兩套內容組裝／選擇流程，會重算規則、缺少一致的中介判斷快照。

## 新架構

可信伺服器端排盤結果 → evidence adapter → ClassicalIndex 條件檢索 → fuseEvidence → provider.generate → schema／引用／語意驗證 → Master Judgment → FREE／PAID projections。

**不接任何現有正式路由。** 請勿將 core 或原始 Judgment import 到 React。不得將原始規則或私有 Prompt 打包到瀏覽器。

| 需求 | 實作 |
| --- | --- |
| Master Judgment、模型 JSON schema | contracts.mjs；包含確定事實、五行、喜忌、結構、各領域 topic_index、證據、融合、判斷、審核與版本 |
| 自有規則 evidence adapter | evidence.mjs；只讀既有 generateReportV2 結果，不修改算法 |
| 古籍 schema、檢索接口 | ClassicalIndex；所有條件成立且無排除條件才返回，pending 不參與 |
| 融合 | 保留支持、互補與衝突兩側；衝突 low confidence 並待審 |
| 系統／任務 Prompt | prompts.mjs，資料與指令分離、繁體、年齡、全盤歲運、禁止自由發明 |
| FREE Renderer | 白名單摘要，2～3 特質、動態領域排序、五行、喜忌、目前大運一句話、提醒與行動 |
| PAID Renderer | 同一 Judgment 展開各領域、目前／下一大運、五年、模式、12 個月與附錄資料 |
| provider abstraction | providers.mjs；OpenAI／Gemini／Claude／other；供應商不含業務判斷 |
| HTTP protocol adapter | http-transports.mjs；供應商特有封包與回應解析，預設禁網 |
| unsupported claim validator | validation.mjs；未知 topic／引用、漏欄、信心膨脹、確定災難斷言、無據自由改寫 |
| 快取與版本 | cache.mjs／core.mjs；HMAC scoped key、TTL、AES-GCM 本機持久化、同程序併發去重 |
| 測試 | checks.mjs；scripts/demo-ai-core.mjs 10 組現有 fixture |

## 主流程與保存

```js
const core = new JudgmentCore({
  provider: createMockProvider(),
  cache: new MemoryCache(), // 測試；本機長期預覽使用 EncryptedFileCache
  cacheSecret: serverSideRandomSecret,
  authorizePaid: async ({scope, judgmentId, authorization}) => {
    // 正式接入時查現有服務端訂單，核對 scope + 此 Judgment／命盤；禁止相信客戶傳 true。
    return checkExistingOrder(scope, judgmentId, authorization);
  },
});
const master = await core.generate({chart: trustedServerChart, scope: ownerSession});
const saved = {scope: ownerSession, judgmentId: master.id};
const free = await core.free(saved, {allowPreview: true});
const paid = await core.paid(saved, verifiedEntitlement, {allowPreview: true});
```

上例 checkExistingOrder 為日後正式接線點，不是已接上的正式訂單。開發 demo 使用隔離假授權，沒有繞過正式付費 API。
FREE 傳回 judgment_id；購買後應使用同一 ID 載入，不用當日重新分析。即使模型／Prompt 更新，也能讀回舊快照。過期或不同 owner 統一拒絕，不偷偷重算。
新生成的 cache key 包含 owner、完整命盤、臺灣當日、引擎／規則／古籍／模型／Prompt／schema／renderer／審核政策版本及 corpus 內容。修改程式規則或 Prompt 必須同步提升相應版本。
目前 adapter 中的 12 個月依既有引擎「今天」計算；禁止把歷史 asOfDate 冒充可回溯重算。當日更新會使新生成快取不同，但指定既有 ID 不改寫內容。
預設 TTL 24 小時。付費整合時須把已授權的命書快照接入現有保存機制，不能把短期生成快取當永久訂單儲存。
MemoryCache 僅測試。EncryptedFileCache 提供本機 AES-256-GCM 加密持久化、認證、刪除與過期清理；Windows 正式使用仍需作業系統帳號 ACL。金鑰不可寫進 Git。
跨 Worker 分散式鎖、D1/R2 儲存 adapter、正式權限與保存期限仍需部署前接線；本輪沒有生產資料庫 migration，也沒有改 hosting.json。

## 模型、證據與審核

HTTP transport 需同時明確 enabled=true 及 provider.allowNetwork=true 才發送。模型 ID、API key 由伺服器配置，other 注入相同 transport contract。有 timeout、AbortSignal、输入大小／輸出 token 上限，不自動無限重試；失敗不快取，也不偷偷切到另一模型或模板。
來源文字只作資料。古籍條件 DSL 支持 eq／in／contains，沒有 eval，缺欄位判不匹配。verified 表示可信管理匯入方的審核狀態，不是本系統已替內容查證；不提供公眾匯入 API。
證據 strength 不是機率；同一原文重複引用不應被解讀為獨立實證。正文不輸出來源 IDs、Prompt 或原規則資料。
模型只能提議 final interpretation；改變規則須留下 adjustment，並標記 review-required。非逐字抽取的白話改寫須通過 semanticReview，紀錄 reviewer／reason／text，不接受模型自我宣稱審核通過。未配置審核則保留草稿。
目前沒有古籍資料時仍可跑測試，但真模型生成會標記 CLASSICAL_CORPUS_NOT_READY，不能當作完成古籍融合的正式版本。
FREE／PAID renderer 預設拒絕 mock-preview／review-required；allowPreview 只可由可信管理員開發流程設置，不能接受使用者 query/body 值。

## 執行（專案根目錄）

```powershell
node --test server/ai-core/checks.mjs
node scripts/demo-ai-core.mjs
```

若 PATH 無 Node，本機可使用：
`C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe`

輸出位於 `tmp/ai-core-review/`：F01～F10.json（完整內部 Judgment＋FREE＋PAID）、summary.json、三份可機器讀取的 JSON Schema。此資料夾已受既有 tmp/ ignore 保護，不會自動公開。
fixtures 使用原有本機 docs/review/bazi-report-v2/samples；若複製到新環境須提供該資料夾，不能假設被 Git 忽略的私人資料已在遠端。

## API 接線需求及成本

### A. OpenAI

需要可使用 API 的專案與服務端 API key、指定支援結構化輸出的模型、應用層預算與速率上限、個資告知／資料傳輸同意、上述 semantic review 與古籍驗收。未輸入任何 key、沒有開帳單或請求付費推論。
環境變數建議：AI_PROVIDER=openai、AI_MODEL、OPENAI_API_KEY、AI_NETWORK_ENABLED=false（驗收後才改）、AI_CACHE_SECRET、AI_CACHE_ENCRYPTION_KEY。不得使用 VITE_ 前綴存密鑰。
採 Responses API 的 JSON Schema 封包，store=false；是否可用及各模型限制仍須真實連線測試。官方：https://developers.openai.com/api/docs/guides/structured-outputs

### B. Gemini

需要 Google AI 專案、Gemini API key、指定支援 structured output 的模型、額度與資料使用條款確認；使用 GEMINI_API_KEY，其餘抽象一致。是否提供免費額度／能否處理本案資料，不預先保證。
採 generateContent 與 responseJsonSchema；官方：https://ai.google.dev/gemini-api/docs/structured-output
Claude 採 Messages 與 output_config.format；官方：https://platform.claude.com/docs/en/build-with-claude/structured-outputs
HTTP adapter 目前只做 mocked HTTP 測試，沒有宣稱三家真實 API 已串接成功。

### C. 模型呼叫次數

目前實作：新命盤 1 次 Master Judgment 呼叫（同時寫好完整各領域）；FREE 0 額外、PAID 0 額外、重開 0 額外。10 組 demo 共 10 次 mock、0 次付費呼叫。語意審核若改採另一模型，需另外計入次數與成本，目前沒有啟用。
這是「模型次數少」但非必然「token 最省」：替每位免費訪客先写完整付費內文，會增加初次輸出量。現有完整 schema 輸出較長，真 API 前要驗證 token 上限與延遲；被截斷會拒絕，不當完整命書保存。

### D. 降低成本

已實作 scoped 快取、同程序 in-flight 去重、FREE／PAID 同一快照、古籍條件篩選、刪除重複 fusion 文字、模型上下文僅保留相關年度、呼叫大小上限、不自動重試。
下一步較省 token 的選項：第一次只產「精簡完整判斷＋免費短文」；實際付款再用同一 Judgment 做一次 PAID 寫作（共 2 次，不重判命盤）。這是可選後續最佳化，本輪不是假稱已實作。
實際成本公式為輸入 token × 單價 + 輸出 token × 單價 + 審核／重試；未指定模型且無實際 token usage 前，不報虛構的每份金額。

## 漸進遷移，禁止本輪直接部署

1. 現況：FREE＋V2.1 全部維持原樣；本核心僅本機 preview。
2. 核對公版版本、逐條來源、適用條件、排除條件與自有原規則 mapping；建立可信匯入流程。
3. 真模型僅管理员 shadow preview；加入額度、拒絕／截斷／限流、語意一致性與年齡測試，不回傳客戶。
4. 接現有受保護的命盤、訂單與保存；生成一次並綁 Judgment ID。D1/R2 與跨程序鎖須另做驗收。
5. FREE＋PAID 同時按版本開關切入同一核心，不單獨升級一邊；保留舊 V2.1 已購快照與回滾。
6. 費用、資料傳輸、古籍與內容通過人工驗收後才考慮正式发布。

本輪不改免費前端、付費 PDF、排盤算法、原有規則、價格、付款、LINE、兌換與正式資料。
