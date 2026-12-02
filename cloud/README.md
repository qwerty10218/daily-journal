# 私人生活日記 Cloudflare 雲端版

原本 GitHub Pages 的 `index.html` 完整保留不變。此資料夾是獨立雲端版（Cloudflare Workers Static Assets + Workers AI + D1），只上傳程式碼，不上傳日記內容與存取密碼。全程使用 Cloudflare 免費方案（Workers Free），不開啟付費服務。

- **正式網址**：https://daily-journal-ai.qwerty10218.workers.dev
- **Worker 名稱**：`daily-journal-ai`
- **D1 資料庫**：`daily-journal`（APAC）
- **目前 AI 模型**：`@cf/meta/llama-3.3-70b-instruct-fp8-fast`

## 一次性部署與維護指令（Windows PowerShell，需要 Node.js）

1. 登入 Cloudflare 帳戶 https://dash.cloudflare.com/ ，確認為 Workers Free 方案。
2. Clone 或更新此 repo，進入 `cloud` 資料夾：
   ```powershell
   git clone https://github.com/qwerty10218/daily-journal.git
   cd daily-journal/cloud
   ```
3. 登入授權：`npx wrangler login`（本機瀏覽器授權）。
4. 若為全新環境，建立 D1 並初始化 Schema（本專案已建立並填入 `wrangler.jsonc`）：
   ```powershell
   npx wrangler d1 create daily-journal
   npx wrangler d1 execute daily-journal --remote --file=./schema.sql
   ```
5. 部署 Worker 與靜態網頁（未設定密碼前 `/api/*` 皆回傳 `401` 拒絕存取）：
   ```powershell
   npx wrangler deploy
   ```
6. 安全設定私人存取密碼（至少 32 字元，建議密碼管理器產生 48 字元以上隨機密碼；勿寫入程式碼或貼給 AI）：
   ```powershell
   npx wrangler secret put JOURNAL_TOKEN
   ```
7. 首次從舊 GitHub Pages 搬移資料時，於舊站下載 JSON 備份，登入新站後使用「匯入 / AI 共創」匯入一次即可。

## Workers AI 模型選擇與淘汰紀錄

| 模型 | 實測結果 | 採用與否 |
| :--- | :--- | :--- |
| `@cf/meta/llama-3.1-8b-instruct` | 已自 Cloudflare Workers AI 線上目錄下架，呼叫回傳 `503`。 | 淘汰 |
| `@cf/google/gemma-4-26b-a4b-it` | 可呼叫但推論較慢，且輸出未通過嚴格 JSON Schema 驗證（回傳 `502`）。 | 淘汰 |
| `@cf/meta/llama-4-scout-17b-16e-instruct` | 回應快速且符合 JSON Schema，但繁體中文輸出偶爾混入簡體字與亂碼字元。 | 淘汰 |
| **`@cf/meta/llama-3.3-70b-instruct-fp8-fast`** | 實測兩組繁體中文日記皆為 100% 乾淨繁中（無簡體、無亂碼）、通過嚴格 JSON Schema 驗證、精準區分已完成與未完成待辦（回應約 6–9 秒）。 | **最終採用** |

## 實際驗收結果（以假日記測試，測後已清空測試資料與臨時金鑰）

- **存取防護**：未登入與錯誤密碼呼叫 `GET /api/journal`、`POST /api/organize` 皆回傳 `401`；跨站 `Origin` 回傳 `403`。
- **AI 整理與非破壞性寫入**：支援自然語言分類生活、心情、學習、工作、創作；支援預覽、編輯、取消（不寫入且保留原文）與確認寫入；不覆蓋既有日記、不捏造完成事項。
- **同步與衝突保護**：登入後自動同步至 D1，重整頁面透過 `sessionStorage` 自動重連並保留資料；以過期 `revision` 寫入正確回傳 `409`，觸發備份下載與人工版本選擇。
- **離線手動記錄與匯入匯出**：登出或 AI 失敗時仍可手動編輯並本機儲存；JSON 備份與非破壞性匯入正常。
- **行動裝置體驗**：390×844 手機視窗無橫向溢位，輸入框可直接使用手機鍵盤麥克風語音輸入。

## 免費額度與已知限制（目標 NT$0 / 月）

- **Workers Free**：每日 100,000 次請求。
- **D1 Free**：5 GB 儲存空間、每日 500 萬次讀取、10 萬次寫入。
- **Workers AI Free**：每日 10,000 免費 Neurons；程式另設每日 **30 次 AI 整理上限**（UTC 日期），單次約消耗 120–200 Neurons，額度耗盡時不自動升級付費，仍可手動寫日記。
- **容量上限**：單次 AI 輸入上限 8,000 字；整包雲端同步 JSON 上限 **512 KiB**，超過時仍可本機備份，未來如需擴充可改為逐日同步。
- **安全性說明**：密碼僅存於伺服器 Secret 與瀏覽器 `sessionStorage`（關閉分頁後需重新登入）；傳輸採 HTTPS，但 D1 端非端對端加密，擁有 Cloudflare 帳戶管理權者仍可讀取 D1。
- **跨裝置同日衝突**：同日於不同裝置離線修改時，系統會先下載本機備份並逐日選擇保留版本，不會自動合併同日不同欄位。
- **語音輸入**：網頁「語音輸入」按鈕依賴瀏覽器 Web Speech API（可能經由瀏覽器語音服務處理，部分行動瀏覽器不支援）；手機建議優先使用系統鍵盤麥克風。

官方文件：https://developers.cloudflare.com/workers/static-assets/ 、https://developers.cloudflare.com/workers-ai/features/json-mode/ 、https://developers.cloudflare.com/d1/ 、https://developers.cloudflare.com/workers-ai/platform/pricing/
