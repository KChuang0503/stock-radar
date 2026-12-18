# Prompt 解耦管理規範

本目錄將所有 AI 研究與稽核使用的 Prompt 模板從 TypeScript / Next.js 程式碼抽離為獨立版本化設定檔，以落實以下原則：

1. **獨立版本控制與免開大分支**：調整語氣、輸出格式或研究護欄時僅需修改 `prompts/*.yaml`（可配合小型 `exp/*` 分支或對接 LangSmith / PromptLayer 遠端拉取），避免每次微調 Prompt 就改動前端/後端程式碼。
2. **結構化欄位契約**：每個 YAML 檔必須包含 `id`、`version`、`owner`、`model_policy`、`variables`、`system_prompt` 與 `guardrails`，供 `evals/run-eval.mjs` 自動校驗結構完整性與 Token 消耗量。
3. **嚴禁硬編碼金鑰**：任何 API Key 僅能透過環境變數或本機 `.env.local` 注入，不得寫入 Prompt 檔案。
