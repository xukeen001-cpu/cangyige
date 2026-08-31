# 藏易閣免費排盤 V1.5｜免費／付費內容契約

## 1. 契約目的

免費排盤、NT$399 基礎命書與真人完整解盤共用同一份確定性命盤與伺服器端正式規則結果。免費前台不自行判八字，只負責挑選、排序與白話呈現。

固定資料流：

> 出生資料 → 確定性排盤 → 正式規則判斷 → 標準化 feature → 免費內容挑選器 → 白話表達 → 免費結果 → 付費能力承接

排盤核心、真太陽時、大運、流年、喜忌、格局與十神成立條件不屬於本契約層，不得由前台修改或補推。

## 2. 標準化 feature 契約

每個主要結果至少包含：

- `feature_id`
- `feature_type`
- `display_name`
- `level`：`BASE`、`ENHANCED`、`DISTINCTIVE`、`CURRENT_TRIGGER`
- `importance`：`HIGH`、`MEDIUM`、`LOW`
- `triggered_rule_ids`
- `life_domains`
- `strength_summary`
- `risk_summary`
- `current_trigger`
- `free_eligible`
- `paid_capability_id`
- `free_summary`

`triggered_rule_ids` 只使用 `FORMAL:` 公開結果識別碼，供測試與內容追蹤；不得包含私人規則庫原始編號、分數、閾值、完整條件表或規則優先級。

## 3. 免費版內容邊界

| 區塊 | 免費版可以顯示 | 免費版不可顯示 |
| --- | --- | --- |
| 命盤確認 | 出生資料、時區、校正時間、四柱、日元、目前大運 | 公開 URL 中的出生資料、私人規則內容 |
| 命局核心 | 日元、月令主氣、根氣、身強弱、已成立結構、公開層級喜忌摘要 | 內部權重、完整喜忌算法、未成立格局 |
| 命局特色 | selector 選出的 1–3 個正式 feature | 固定湊滿三項、神煞壓過核心結構 |
| 發展優勢 | 已選 feature 支援的具體成事、工作、收入、學習或合作方式 | 泛心理讚美、外部命理補充 |
| 需要留意 | 已選 feature 支援的 1–2 個具體風險 | 「保持平衡」等無實際內容的建議 |
| 目前運勢 | 目前大運、今年流年、正式排序後 1–2 個主題 | 全部大運免費展開、固定財運／事業／感情三欄 |
| 過往驗證 | 近五年計算後選出的 2–3 個年份，每年 1–2 件事 | 固定展開五年、每年硬填三個領域 |
| 進一步看懂 | 由真實 feature 產生且有能力對應的問題 | `paid_available = false` 的承諾 |

## 4. NT$399 現行可承接能力

| capability id | 可用 | 現行承接內容 |
| --- | --- | --- |
| `PAID_CHART_CORE` | 是 | 核心命盤、日元、月令、格局與喜忌 |
| `PAID_ADULT_LIFE_DOMAINS` | 是 | 成人事業、財務與感情領域 |
| `PAID_MINOR_LIFE_DOMAINS` | 是 | 未成年學習、家庭與同儕領域 |
| `PAID_ALL_LUCK_OVERVIEW` | 是 | 全部大運總覽 |
| `PAID_CURRENT_LUCK_YEARLY` | 是 | 目前大運逐年分析 |
| `PAID_TRANSITION_YEAR` | 是 | 交運年內容 |
| `PAID_PDF_EXPORT` | 是 | PDF 命書輸出 |

## 5. 尚不可承諾的能力

以下 capability 固定為 `paid_available = false`，免費頁不得渲染對應承諾：

- `PAID_PUBLIC_EVIDENCE_CHAIN`
- `PAID_NEXT_LUCK_FIXED_PREVIEW`
- `PAID_VISUAL_LUCK_TIMELINE`
- `PAID_FIXED_HUMAN_QUESTIONS`
- `PAID_TEEN_EARLY_INCOME_BRANCH`
- `PAID_UNSUPPORTED_COMBINATIONS`

## 6. 年齡與身份語境

- 未滿 20 歲：以成長、學習、家庭、同儕、升學與適應為主，不輸出個人工作、投資或婚姻結論。
- 身份未知：工作主題用「如果目前是上班族／如果自己接案或經營事業」翻譯；感情主題用「若目前有感情對象」翻譯。
- 身份語境只改變說法，不得反向修改正式命理結論。

## 7. 命盤名稱契約

命盤名稱只保存在本機裝置，以命盤資料代號關聯；不加入 `BaziInput`、不傳入排盤引擎、不進入規則函式。未填時依清單順序顯示「命盤 1」「命盤 2」等。

## 8. 維護規則

新增正式規則時，先讓伺服器端產生符合本契約的 feature；免費前台只讀取標準欄位，不建立新的格局頁、十神頁或個別條件分支。新增付費承諾前，必須先更新 capability mapping 與契約測試。
