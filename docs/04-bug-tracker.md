# 問題與回歸追蹤清單（Bug Tracker）

最後更新：2026-12-25

## 已修復並納入回歸防護

| 編號 | 發現日期 | 問題描述 | 根因與修復方式 | 回歸防護 |
| :--- | :---: | :--- | :--- | :--- |
| `BUG-001` | 2026-12-18 | 台股奇鋐代碼容易與相近之全漢（`3015`）混淆 | 透過台股四碼代碼二次查核確認為 `TW:3017` | 已納入 `evals/benchmark-dataset.json`（`FACT-001`） |
| `BUG-002` | 2026-12-18 | 早期研究資料將已上市企業（如 Anthropic `ANT`）誤標為未上市 | 強制先以網路搜尋確認最新上市狀態，並同步修補既有 Artifact | 已寫入根目錄 `GEMINI.md` 強制事實查核護欄 |
| `BUG-003` | 2026-12-19 | `stock-radar` 原先依賴 `/api/*` 與 `node:fs`，無法直接部署至純靜態平台 | 移除 `src/app/api` 與 `fs` 依賴，改以靜態 JSON 記憶體索引並啟用 `output: "export"` | 已納入 `BUILD-003`（零殘留 `/api/` 呼叫檢查） |
| `BUG-004` | 2026-12-19 | Windows `Start-Process` 視窗與 PowerShell 5.1 編碼導致腳本閃退與中文亂碼 | 上雲腳本改存 UTF-8 BOM、補上 `workflow` OAuth scope，並改由背景裝置授權完成 | 已驗證 PR `#1` 與自動部署成功 |

## 已知觀察事項（非阻斷）

- **Next.js 靜態預覽 `*.txt?_rsc=` prefetch 404**：純靜態伺服器上 `<Link>` 背景自動預取觸發的 RSC `.txt` 404，不影響實際換頁渲染（正式站與本地皆為 `200 OK`、0 JS Console 錯誤）。若後續要完全消除網路日誌中的 prefetch 404，可評估統一關閉 `<Link prefetch={false}>`。
- **本機尚未安裝 Python**：環境變數加解密已改以零依賴 Node.js `node:crypto`（AES-256-GCM + scrypt）為主力，並保留 `encrypt_env.py` / `decrypt_env.py` 轉發檔供其他筆電相容呼叫。
