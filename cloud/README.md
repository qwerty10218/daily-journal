# 私人生活日記 Cloudflare 雲端版

原本 GitHub Pages 的 index.html 保持不變。此資料夾是獨立雲端版（Workers Static Assets + Workers AI + D1）。只上傳程式，不上傳日記與密碼。使用 Workers 免費方案，不開啟付費方案。

## 一次性部署（Windows PowerShell，需要 Node.js）
1. 登入 Cloudflare 帳戶 https://dash.cloudflare.com/ ，確認 Workers Free。
2. 在本機 clone 或 pull 此 repo，進入 cloud 資料夾：
   `git clone https://github.com/qwerty10218/daily-journal.git`
   `cd daily-journal/cloud`
3. `npx wrangler login` （瀏覽器內本人授權）。
4. `npx wrangler d1 create daily-journal`。把回傳 database_id 填到 wrangler.jsonc 的 REPLACE_WITH_D1_DATABASE_ID（不是密碼）。
5. `npx wrangler d1 execute daily-journal --remote --file=./schema.sql`
6. `npx wrangler deploy`（API 在未設定密碼時拒絕所有請求）。
7. `npx wrangler secret put JOURNAL_TOKEN`。輸入自行生成的至少 32 字元隨機密碼（建議密碼管理器生成 48 字元以上），不要使用其他帳號密碼。不要貼給 AI、不要寫到 repo。日記網頁用同一私人密碼登入。
8. 打開 deploy 回傳的 workers.dev URL，登入同步。在舊 Pages 先下載 JSON 備份，於新站匯入一次。手機開新站、登入即可看到雲端資料。

## 行為和驗收
- 原本本機日記的編輯、歷史日期、備份保留。新雲端網址與舊 Pages 是不同 origin，首次需要匯入一次。
- 日記內容不出現在 GitHub；AI 整理只傳送選中日期與輸入給 Cloudflare。私人密碼存在伺服器 secret，瀏覽器僅 sessionStorage，關閉分頁可能需重新登入。不是端對端加密；有 Cloudflare 帳戶管理權的人可以讀 D1。
- AI 回傳增量 notes/tasks，人工預覽和編輯後才寫入；金額由本人手動確認。語音使用瀏覽器辨識（可能外部處理），不支援時用手機鍵盤麥克風。
- 登入後修改自動同步。使用 revision 防止不同裝置靜默覆寫；衝突時先下載備份，逐日明確選擇版本。切換裝置前確認同步成功。若同日不同裝置都修改，需人工選擇或從備份合併。
- 第一版每日 AI 最多 30 次（UTC 日期），另受 Cloudflare 免費額度及模型可用性限制；單次 8000 字，雲端總備份上限約 512 KiB。超過上限仍可本機備份，後續改逐日同步。免費額度耗盡時不自動升級。
- 模型暫用 @cf/meta/llama-3.1-8b-instruct（JSON Mode），實際繁中品質需實測，可改 AI_MODEL；更換需確認支援 JSON schema 及免費方案。
- 測試：無密碼 GET /api/journal 應 401；登入後寫入一筆假日記，手機登入核對；AI 整理一句假日記，取消不寫入，確認才寫入；不同裝置修改同日測衝突；關閉模型服務仍可手動編輯及備份。未完成真實 Cloudflare 部署及端對端測試前，不匯入敏感內容。

官方文件：https://developers.cloudflare.com/workers/static-assets/ 、https://developers.cloudflare.com/workers-ai/features/json-mode/ 、https://developers.cloudflare.com/d1/ 、https://developers.cloudflare.com/workers-ai/platform/pricing/
