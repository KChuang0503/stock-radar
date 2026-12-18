# 股市雷達（STOCK RADAR）— 台美跨市場供應鏈研究平台

本專案整合 **Next.js 靜態匯出網站**（`stock-radar`）、**Prompt 解耦層**（`prompts/`）、**Core Eval 自動門禁**（`evals/`）與 **Cloudflare Pages + GitHub（Trunk-Based 分支治理）** 部署方案。

## 免費雙平台整合架構

- **GitHub（Public Repo）**：託管原始碼、鎖定 `main` 分支保護（禁止直接 Push、強制 Squash & Merge）、以 GitHub Actions 執行 PR Eval 門禁與靜態建置。
- **Cloudflare Pages（$0 免費方案）**：託管 `stock-radar/out/` 靜態網站，享有無限靜態流量／請求數、`stock-radar/public/_headers` 安全與快取標頭，以及 `feat/*` / `exp/*` / `fix/*` 分支開立 PR 時的自動預覽網址（透過 Actions Direct Upload 部署，不消耗 Cloudflare 每月 500 次 Build 額度）。

## 目錄結構

- `stock-radar/`：Next.js 16（App Router + `output: "export"`）靜態研究網站，涵蓋首頁總覽、產業主題探索、116 檔台美供應鏈拓撲與個股明細頁，全站採零後端記憶體靜態檢索。
- `wrangler.toml` & `stock-radar/public/_headers`：Cloudflare Pages 靜態輸出目錄與 CDN 快取／安全標頭設定。
- `prompts/`：與程式碼解耦的 AI 提示詞 YAML 模板（支援對接 LangSmith / PromptLayer）。
- `evals/`：Core Eval 基準測試集（資料庫完整性、台股代碼／上市狀態回歸案例、Prompt 結構與 Token 估算、靜態頁面產出驗證）。
- `.github/`：PR Eval 門禁（`pr-eval-guard.yml`）、Cloudflare Pages 自動部署（`deploy-cloudflare-pages.yml`）與 PR 範本。
- `docs/BRANCHING_STRATEGY.md`：主幹開發搭配 `feat/*`、`exp/*`、`fix/*` 分支管理與合併規範。
- `scripts/setup-github-repo.ps1`：一鍵初始化 Git、建立公開 GitHub Repo、鎖定 `main` 分支保護與寫入 Cloudflare Pages Secrets／Variables 的中文互動腳本。

## 本地開發、建置與 Eval

```powershell
# 1. 安裝依賴並執行靜態建置
cd stock-radar
npm ci
npm run typecheck
npm run build

# 2. 執行 Core Eval（含靜態頁完整度檢驗）
cd ..
node evals/run-eval.mjs --check-build

# 3. 啟動防緩存本地靜態預覽（http://127.0.0.1:4173/）
node scripts/serve-static-preview.mjs
```

## 一鍵推送至 GitHub 並連結 Cloudflare Pages

於專案根目錄執行互動式設定腳本（支援設定 `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_PAGES_PROJECT`，或先略過稍後於 Cloudflare Dashboard 連結 GitHub）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-github-repo.ps1
```
