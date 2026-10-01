# 藏易閣零 API 規則融合核心（本機驗收）

排盤不改 → 自有規則一次整理為 evidence → 古籍條件檢索 → Rule Fusion →
同一 Master Judgment → FREE 白名單投影 / PAID V2.1 組合文案。

## 本輪邊界

- 沒有部署。正式站未切換。只有設定 `JUDGMENT_CORE=rule-fusion` 的環境才接入。
- 核心硬性不呼叫模型；`AI_PROVIDER=disabled`，所有 API Key 可為空。
- 舊 AI core、四柱與真太陽時算法、自有命理規則、付費 PDF 設計均保留。
- `private-analysis.mjs` 只多輸出原有 structure；`report-v2.mjs` 可接收已計算來源，未改判斷條件。
- 有些原有判斷尚缺原 Word 的 rule ID 對應，會列為 RULE_GAP；不假裝已核對。

## 保存、權限與版本

既有 `chart_records.chart_json` 在伺服器附帶 `_ruleFusionMaster`；
免費頁以原有命盤 token 讀取白名單投影，兌換時讀取同一份快照。
不新增資料表或遷移，不把 Master 或私人規則送到瀏覽器。
快照沿用命盤的 30 天清除期限；命書仍由原兌換權限保存/再開。
客戶上傳的 `_ruleFusionMaster` 一律刪除，避免偽造證據。
舊命盘無快照時可重新生成；既有 V1/V2.1 已保存報告不覆蓋。

記憶體快取只作加速（上限 64、1 小時），不是唯一保存。
HMAC ID 納入命盤、臺灣當日、規則/古籍/模板版本，不公開出生資料指紋。
歷史快照在閱讀與兌換時保持原版，規則更新不偷偷改已兌換內容。

## 古籍與衝突

六書各有首批結構化資料，僅核對所使用的原文短摘，並非全書校勘。
《淵海子平》原先電子本明示來源不完整，後以另一本公開卷三原文交叉核對
「須隨格局喜忌推之，不可執一」，只啟用該方法提醒，不採死亡等古文事件斷語。
《淵海子平》《子平真詮》《滴天髓》本批為方法檢核，不假裝是個人事件預測。
《窮通寶鑑》庚金巳月條文與自有扶抑用法語境不同，保留為衝突待核，
絕不覆蓋第一用神。三命通會/神峰通考只在印重土厚金埋條件成立時補充說明。
這不是六書完整數位化，也未實作書中所有格局。

## 模板與重複

七種組件每種 3 個表達；另有已核對同義句組，按命局/段落/已用句型選擇。
没有合格同義句時不亂改結論：保留並在 QA 中列為 unresolved。
附錄與正文、同章、逐年、12 個月、反覆模式與免費/付費交集分別稽核。
不是靠刪掉重複內容來假裝去重成功。

## 本機

PowerShell（已安裝 Node/pnpm 時）：

```powershell
$env:JUDGMENT_CORE='rule-fusion'
$env:AI_PROVIDER='disabled'
$env:LOCAL_DB_PATH='tmp/rule-fusion-preview.sqlite'
pnpm build
node server/index.mjs --port 5205
```

瀏覽 `http://127.0.0.1:5205/`。沒有設正式 Secret 時只用既有本機測試 pepper；
正式環境將來必須使用既有 REDEMPTION_PEPPER，不能照抄本機預設值。

## 未來會員 AI

保留的 `server/ai-core/providers.mjs` / HTTP transports 支援 OpenAI、Gemini、
Claude、other。會員服務須獨立開啟會員權限 + enhancement.enabled +
provider.kind/model + allowNetwork + 相應環境 API Key，才可呼叫。
`enhancement.mjs` 接受可替換 provider，不讓 AI 修改確定性命盤或喜忌。
現在 FREE/PAID 不匯入此 hook，每份模型呼叫數為 0。
目前新措辭仍須 semantic review，不能只填 Key 就宣稱無幻覺會員服務正式可用。
