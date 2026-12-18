# GitHub 分支管理與 Cloudflare Pages 部署治理規範

本專案採用 **「主幹開發（Trunk-Based Development）搭配短期功能／實驗分支」** 策略，並結合 **GitHub Public Repo（免費開通 `main` 鎖定與 Actions Eval 門禁）＋ Cloudflare Pages（免費全球 CDN 正式站與 `feat/*`/`exp/*`/`fix/*` PR 預覽網址）**。

---

## 1. 核心分支結構設計

- **`main`（主分支）**：永遠保持可部署、通過 `typecheck`、`next build` 靜態匯出與全數 Core Eval 的穩定狀態，透過 GitHub Branch Protection **禁止直接 Push**。合併進 `main` 後由 `.github/workflows/deploy-cloudflare-pages.yml` 自動推送至 Cloudflare Pages 正式環境。
- **`feat/*`（功能分支）**：用於開發確定性的系統功能（例如 UI 介面擴充、資料管線腳本、Tool 串接），生命週期短，開立 PR 時同時產生專屬 Cloudflare Pages 預覽網址，測試通過後透過 PR 合併回 `main`。
- **`exp/*`（實驗分支）**：專用於 AI 高頻率試錯——測試新 Prompt 模板、調整模型策略（`temperature` / 推理強度）、調整供應鏈資料結構或切片邏輯。PR 預覽網址可直接供團隊比對結果；實驗成功才整理併入 `main`；失敗則直接刪除分支，不污染主幹歷史。
- **`fix/*`（修復分支）**：用於緊急修復線上 Bug 或特定邊界案例的幻覺／代碼錯誤（例如台股代碼混淆），**必須同步在 `evals/benchmark-dataset.json` 補上回歸案例**。

---

## 2. AI 開發專屬的分支與 PR 規範

1. **Prompt 與程式碼解耦**：所有 AI 提示詞統一抽離至 [`prompts/`](../prompts/README.md) 下的獨立 YAML 檔（亦可對接 LangSmith / PromptLayer 遠端註冊），避免微調文字時改動應用程式碼。
2. **PR 必須附帶 Eval 評估報告與 Cloudflare 預覽網址**：發起指向 `main` 的 PR 時：
   - [`.github/workflows/pr-eval-guard.yml`](../.github/workflows/pr-eval-guard.yml) 自動執行分支命名與衛生掃描（阻擋 `.env`、向量庫、模型權重、大檔）、`typecheck`、`build` 與 `node evals/run-eval.mjs --check-build`，並將 **準確率、延遲時間（Latency）、Prompt Token 消耗量** 與 `main` Baseline 的對比結果回寫於 PR 留言。
   - [`.github/workflows/deploy-cloudflare-pages.yml`](../.github/workflows/deploy-cloudflare-pages.yml) 在設定好 `CLOUDFLARE_API_TOKEN` 與 `CLOUDFLARE_ACCOUNT_ID` 後，會透過 GitHub Actions Direct Upload 部署至 Cloudflare Pages（**不消耗 Cloudflare 每月 500 次 Build 額度**），並把 `*.pages.dev` 預覽連結自動留言於 PR（也支援直接在 Cloudflare Dashboard 綁定 GitHub Repo）。
3. **保護敏感資訊與大型檔案**：根目錄 [`.gitignore`](../.gitignore) 已嚴格排除 `.env`、`.env.*`（僅保留 `.env.example`）、`.chroma/`、`*.faiss`、`*.sqlite`、`*.safetensors`、`*.gguf`、`*.pt` 等敏感憑證與大型檔案。

---

## 3. 協作與合併策略

- **強制使用 Squash and Merge（壓縮合併）**：將試錯期間的瑣碎 Commit（如 `exp: try prompt v2`）壓縮為單一語意清晰的 Commit 併入 `main`，確保主幹歷史乾淨並觸發 Cloudflare Pages 正式環境更新。
- **頻繁同步主幹**：若 `feat/*` 或 `exp/*` 存活超過 2–3 天，必須定期自 `main` 同步：
  ```bash
  git fetch origin
  git rebase origin/main
  ```
- **日常操作範例**：
  ```bash
  # 1. 開立短期實驗分支
  git checkout main && git pull origin main
  git checkout -b exp/cot-prompt-optimization

  # 2. 修改 prompts/equity-research.yaml 後本地跑分確認無退化
  node evals/run-eval.mjs

  # 3. 推送並開啟 PR（CI 會自動跑 Eval 並部署 *.pages.dev PR 預覽站）
  git add -A && git commit -m "exp: refine equity research prompt guardrails"
  git push -u origin exp/cot-prompt-optimization
  ```

---

## 4. 分支策略對照表

| 分支類型 | 命名範例 | 適用場景 | 合併前必要條件 |
| :--- | :--- | :--- | :--- |
| **主幹** | `main` | 正式環境／Cloudflare Pages 正式站 | 鎖定保護，僅接受 PR，禁止直接 Push |
| **功能** | `feat/add-web-search-tool` | 新增確定性工具、UI、資料管線 | `typecheck` + `build` + Core Eval 通過 + PR 預覽確認 |
| **實驗** | `exp/cot-prompt-optimization` | 測試新模型、調整溫度參數、改寫 Prompt | 產出前後對比 Eval 數據（準確率／延遲／Token） |
| **修復** | `fix/json-parsing-hallucination` | 修正輸出錯誤、頁面 Bug、邊界幻覺 | 新增該錯誤的回歸測試案例至 `evals/benchmark-dataset.json` |
