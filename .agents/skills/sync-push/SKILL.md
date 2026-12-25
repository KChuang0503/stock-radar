---
name: sync-push
description: "更新專案進度文件、檢查環境變數加密、執行資安掃描，並依主幹分支保護規範推送變更到 GitHub"
---

# 收工一鍵上傳同步（`/sync-push`）

執行主機／筆電收工前的安全同步流程，確保知識庫文件、加密環境變數與 GitHub `main` 主幹保持最新且通過 CI 門禁。

## 嚴格執行步驟

### 步驟 1：更新專案知識庫
1. 檢視本次對話內容與 `git status -sb`、`git diff --stat` 的近期程式碼變更。
2. 主動更新 `docs/` 目錄內受影響的進度文件：
   - `docs/05-features-roadmap.md`（功能狀態、里程碑與待辦更新）
   - `docs/04-bug-tracker.md`（Bug 修復紀錄、邊界案例回歸驗證與已知問題）
   - `docs/06-resume-achievements.md`（完成的重要架構升級與量化成效）
3. 簡要向使用者報告本次更新了哪些文件與項目。若完全無對應變更，明確說明「本輪無需新增紀錄」。

### 步驟 2：環境變數加密檢查
1. 檢查專案根目錄是否存在明文 `.env`（若同時存在 `stock-radar/.env.local` 亦一併提醒檢視）。
2. **若存在 `.env` 且符合以下任一條件**：
   - `.env.enc` 尚未建立；或
   - `.env` 的最後修改時間晚於 `.env.enc`
   
   **必須暫停後續步驟**，明確提醒使用者在終端機執行：
   ```powershell
   node scripts/encrypt-env.mjs
   ```
   （若環境已安裝 Python 亦可執行相容轉發指令：`python scripts/encrypt_env.py`）
   輸入主密碼更新 `.env.enc`，並**等待使用者明確確認完成後**再繼續執行步驟 3。
3. 若本機不存在 `.env`，註明「本機無 `.env` 明文檔，略過加密」後直接進入步驟 3。

### 步驟 3：資安與明文掃描
1. 執行 `git status` 與 `git diff`（必要時加上 `git diff --cached`）。
2. **嚴格檢查**：
   - 確認 `.env`、`.env.local` 等明文環境檔**沒有**出現在待追蹤清單中（僅允許 `.env.example` 與經 AES-256-GCM 加密的 `.env.enc`）。
   - 若 `.env.enc` 存在，確認其內容為合法 JSON 且含 `"format": "stock-radar-env-enc-v1"` 與 `"cipher": "aes-256-gcm"`（防止誤將明文 `.env` 改名成 `.env.enc`）。
   - 掃描所有新增或修改的程式碼與文件，確認沒有寫死（Hardcoded）的 API Key、Token、私鑰或密碼（如 `sk-`、`AIza`、`ghp_`、`AKIA`、`-----BEGIN`）。
   - **若發現任何疑似明文憑證或禁入檔，立即中止流程並警告使用者**，嚴禁繼續 commit 或 push。
3. 若改動涵蓋 `stock-radar/`、`prompts/` 或 `evals/`，先執行 `npm run typecheck` 與 `node evals/run-eval.mjs`（若已建置則加 `--check-build`）確認無回歸錯誤。

### 步驟 4：適配 `main` 分支保護的提交與推送
本專案 `main` 已鎖定 Branch Protection（`enforce_admins: true`，**禁止直接 Push**，強制 Squash and Merge），請依目前所在分支處理：

- **情境 A — 目前已在合規短期分支（`feat/*`、`exp/*`、`fix/*`）**：
  1. 依本次變更內容撰寫簡明清晰的繁體中文 Commit 訊息。
  2. 執行 `git add -A`、`git commit -m "..."`、`git push -u origin <目前分支>`。
  3. 回報分支名稱、Commit Hash 與遠端狀態（並詢問是否需開立 PR）。

- **情境 B — 目前位於受保護的 `main` 分支**：
  1. 切出短期同步分支（例如 `feat/sync-YYYYMMDD-HHMM`）。
  2. 依本次變更內容撰寫清晰的繁體中文 Commit 訊息，執行 `git add -A`、`git commit -m "..."` 與 `git push -u origin feat/sync-YYYYMMDD-HHMM`。
  3. 透過 `gh pr create --base main` 建立 PR（附上變更摘要與 Core Eval 結果）。
  4. 等待 CI 檢查（`branch-and-hygiene-guard`、`typecheck-build-and-eval`）全綠後，執行 `gh pr merge --squash --delete-branch` 合併回 `main`。
  5. 切回本地 `main` 並執行 `git pull --ff-only origin main`，最後回報 PR 連結、Squash Commit Hash 與線上部署狀態。
