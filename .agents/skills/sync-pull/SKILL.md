---
name: sync-pull
description: "從 GitHub 拉取最新進度、解密還原環境變數並恢復專案記憶"
---

# 開工一鍵拉取同步（`/sync-pull`）

在主機或筆電開工前執行，安全同步遠端最新程式碼、提示還原加密環境變數，並快速重建專案脈絡與待辦記憶。

## 執行步驟

### 步驟 1：安全拉取最新程式碼
1. 先執行 `git status --porcelain` 與 `git branch --show-current` 檢查工作區狀態。
2. **若偵測到本機有未提交變更**，先停止執行 `git pull`，完整列出異動檔案並協助使用者選擇處理方式：
   - 暫存變更（`git stash push -u -m "pre-pull"`）後拉取再還原（推薦，可避免未提交檔案覆蓋衝突）；或
   - 先完成提交／執行 `/sync-push` 備份後再拉取。
3. 工作區乾淨時，執行：
   - `git fetch origin --prune`
   - 若目前所在分支已被遠端合併刪除，先提醒使用者並切回 `main`；
   - 執行 `git pull --ff-only` 取得遠端最新版本（若無法 fast-forward 則停止並協助排解衝突）。
4. 檢查本次拉取是否異動了 `stock-radar/package-lock.json`；若有，主動提醒使用者於 `stock-radar/` 執行 `npm ci`。

### 步驟 2：還原金鑰提醒
1. 檢查專案根目錄是否存在 `.env.enc`。
2. **若存在 `.env.enc` 且符合以下任一條件**：
   - 本機缺少 `.env`；或
   - `.env.enc` 的最後修改時間晚於本機 `.env`
   
   明確提醒使用者在終端機執行：
   ```powershell
   node scripts/decrypt-env.mjs
   ```
   （若環境已安裝 Python 亦可執行相容轉發指令：`python scripts/decrypt_env.py`）
   輸入主密碼還原 `.env`。
3. 若倉庫中尚未建立 `.env.enc`，明確告知「目前尚無加密環境變數待還原」。

### 步驟 3：恢復專案記憶
1. 主動讀取以下專案知識庫文件：
   - `docs/05-features-roadmap.md`
   - `docs/04-bug-tracker.md`
   - `docs/06-resume-achievements.md`
   - 另執行 `git log --oneline -n 5` 檢視最近 5 筆合併紀錄。
2. 向使用者簡明總結：
   - 本次同步拉取了哪些最新變更（Commit／分支摘要）；
   - 目前系統與線上正式站狀態；
   - 接下來建議優先推進的待辦事項（標註 1 項**推薦選項**並附一句理由）。
