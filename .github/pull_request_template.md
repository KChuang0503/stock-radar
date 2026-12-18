## 變更摘要與分支類型

- 分支類型（單選）：
  - [ ] `feat/*` — 確定性系統功能（UI、資料管線、Tool 串接）
  - [ ] `exp/*` — AI 實驗分支（Prompt 模板調整、模型政策、架構對比）
  - [ ] `fix/*` — 線上 Bug 或邊界案例幻覺修復

請簡述本次變更目標與影響範圍：
- 

---

## Core Eval 基準測試前後對比（必填）

> 可執行 `node evals/run-eval.mjs --check-build`（或查看下方 CI 自動留言）取得實測數據：

| 指標 | `main` Baseline | 本 PR 實測 | 變化 Delta |
| :--- | :---: | :---: | :---: |
| 準確率（Accuracy） | `%` | `%` | |
| 延遲時間（Latency） | `ms` | `ms` | |
| Token 消耗量（Prompt Estimate） | `tok` | `tok` | |

---

## 合併前強制檢核清單

- [ ] **Prompt 與程式碼解耦**：AI 提示詞改動已抽離至 `prompts/*.yaml`（或外部託管平台），未硬編碼於元件中。
- [ ] **敏感資訊與大型檔案防護**：未夾帶 `.env`、API Keys、`.chroma`、`*.faiss` 或模型權重檔。
- [ ] **測試與門禁**：`npm run typecheck`、`npm run build` 與 `node evals/run-eval.mjs --check-build` 皆通過。
- [ ] **Cloudflare Pages Preview 預覽網址驗證**：已點擊 PR 留言附帶之 `*.pages.dev` 預覽連結，確認頁面渲染與靜態檢索正常。
- [ ] **回歸測試（若為 `fix/*`）**：已於 `evals/benchmark-dataset.json` 補齊對應邊界案例的回歸驗證。
- [ ] **主幹同步與合併方式**：若分支存在超過 2–3 天已自 `main` 同步最新進度；合併回 `main` 時統一使用 **Squash and Merge**。
