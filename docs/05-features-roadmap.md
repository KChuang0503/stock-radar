# 功能進度與路線圖（Features Roadmap）

最後更新：2026-12-25  
正式站網址：https://stock-radar-c02.pages.dev/  
GitHub 儲存庫：https://github.com/KChuang0503/stock-radar

## 已完成里程碑

- [x] **跨市場研究網站靜態化（`stock-radar`）**：116 檔台美供應鏈標的、2 大產業主題（`energy` / `ai`）、125 個 SSG 靜態頁面與零後端記憶體檢索。
- [x] **GitHub Trunk-Based 分支治理**：鎖定 `main` 分支保護（禁止直接 Push、強制 Squash & Merge、合併後自動刪分支），並建立 `feat/*` / `exp/*` / `fix/*` 規範與 PR 範本。
- [x] **Prompt 解耦與 Core Eval 自動門禁**：抽離 `prompts/*.yaml`，建立 16 項基準測試（資料庫完整性、黃金事實、Prompt 結構／敏感詞掃描、靜態輸出就緒度）與 PR 自動留言報表。
- [x] **Cloudflare Pages 免費自動部署**：透過 GitHub Actions Direct Upload（不消耗 Cloudflare 每月 500 次 Build 額度），支援 `main` 正式站與 PR 預覽網址自動留言。
- [x] **UI/UX 設計精修（PR `#1` / `01b3324`）**：新增 `useProseScrollSpy.ts`、優化首頁／研究口徑／個股索引與明細頁／吃單矩陣與快覽抽屜（圓形星號收藏鈕），已完成雙端實機驗收。
- [x] **主機／筆電雙向同步 Skills（`/sync-push`、`/sync-pull`）**：適配 `main` 分支保護，附零依賴 AES-256-GCM 環境變數加解密工具與 `.env.enc` CI 格式檢核。

## 接下來建議待辦

1. **（推薦）擴充 AI 應用與 SaaS 主題研究資料**：在 `stock-radar` 既有 `energy` 與 `ai` 之外，新增「AI 應用軟體與資安」第三主題，對接先前已整理之 `IGV`、`CIBR` 現金流篩選邏輯。
2. **消除 Next.js 靜態環境下 RSC prefetch 404 日誌**：評估於共用導覽與清單連結加入 `prefetch={false}`，讓瀏覽器 Network 面板完全乾淨。
3. **串接真實 LLM Eval 擴充介面**：當準備啟用外部 `OPENAI_API_KEY` 或 `ANTHROPIC_API_KEY` 時，以 `.env` + `node scripts/encrypt-env.mjs` 跨機同步，並擴充 `evals/run-eval.mjs` 支援模型輸出評估。
