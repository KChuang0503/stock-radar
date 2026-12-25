[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location -LiteralPath $RepoRoot

# 確保剛安裝完成的 Git / GitHub CLI 於當前 PowerShell 工作階段可用
foreach ($toolDir in @(
    "C:\Program Files\Git\cmd",
    "C:\Program Files (x86)\Git\cmd",
    "C:\Program Files\GitHub CLI",
    (Join-Path $env:LOCALAPPDATA "Programs\Git\cmd")
)) {
    if ((Test-Path $toolDir) -and ($env:PATH -notlike "*$toolDir*")) {
        $env:PATH = "$toolDir;$env:PATH"
    }
}

function Read-CleanInput {
    param(
        [string]$Prompt,
        [string]$Default = ""
    )
    if ($Default) {
        $raw = Read-Host "$Prompt [預設: $Default]"
    } else {
        $raw = Read-Host "$Prompt"
    }
    if ($null -eq $raw) { $raw = "" }
    $clean = $raw.Trim().Trim('"').Trim("'")
    if ([string]::IsNullOrWhiteSpace($clean) -and $Default) {
        return $Default
    }
    return $clean
}

function Read-CleanSecret {
    param(
        [string]$Prompt
    )
    $sec = Read-Host $Prompt -AsSecureString
    $ptr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try {
        $plain = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
        if ($null -eq $plain) { return "" }
        return $plain.Trim().Trim('"').Trim("'")
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
}

Write-Host "=== 股市雷達 GitHub + Cloudflare Pages 自動化設定 ===" -ForegroundColor Cyan
Write-Host "工作目錄：$RepoRoot`n"

# 1. 檢查 Git 與 GitHub CLI
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "[錯誤] 本機尚未安裝 Git，或尚未加入 PATH。" -ForegroundColor Red
    Write-Host "請先執行以下指令安裝後重開終端："
    Write-Host "  winget install --id Git.Git -e" -ForegroundColor Yellow
    exit 1
}

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host "[錯誤] 本機尚未安裝 GitHub CLI (gh)。" -ForegroundColor Red
    Write-Host "請先執行以下指令安裝並登入後重開終端："
    Write-Host "  winget install --id GitHub.cli -e" -ForegroundColor Yellow
    Write-Host "  gh auth login" -ForegroundColor Yellow
    exit 1
}

# 2. 驗證 GitHub 登入狀態（含 workflow scope 以允許推送 .github/workflows）
Write-Host "[檢查] 確認 GitHub CLI 登入狀態..."
$authStatus = (gh auth status 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0) {
    Write-Host "尚未登入 GitHub，正在啟動互動式登入（8 碼驗證碼會自動複製到剪貼簿，請依畫面完成瀏覽器授權）..." -ForegroundColor Yellow
    gh auth login --web --git-protocol https --scopes workflow --clipboard
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[錯誤] GitHub 登入未完成，請確認網路與授權後重試。" -ForegroundColor Red
        exit 1
    }
} elseif ($authStatus -notmatch "workflow") {
    Write-Host "[提示] 目前登入憑證可能缺少 workflow 權限，若推送 workflows 被拒請執行：gh auth refresh -s workflow" -ForegroundColor Yellow
}

gh auth setup-git *> $null

$DetectedOwner = ""
try {
    $DetectedOwner = (gh api user --jq ".login" 2>$null).Trim()
} catch {
    $DetectedOwner = ""
}

$Owner = Read-CleanInput -Prompt "請輸入 GitHub 帳號或 Organization 名稱" -Default $DetectedOwner
if ([string]::IsNullOrWhiteSpace($Owner)) {
    Write-Host "[錯誤] GitHub 帳號不可為空。" -ForegroundColor Red
    exit 1
}

$RepoName = Read-CleanInput -Prompt "請輸入 GitHub Repository 名稱" -Default "stock-radar"
if ([string]::IsNullOrWhiteSpace($RepoName)) {
    Write-Host "[錯誤] Repository 名稱不可為空。" -ForegroundColor Red
    exit 1
}

Write-Host "`n可見度說明：雖然 Cloudflare Pages 支援 Private Repo，但 GitHub 免費版僅允許 Public Repo 鎖定 main 分支保護與免費無限 Actions。" -ForegroundColor DarkGray
$Visibility = (Read-CleanInput -Prompt "請輸入 Repository 可見度 (public / private)" -Default "public").ToLowerInvariant()
if ($Visibility -ne "public" -and $Visibility -ne "private") {
    Write-Host "[警告] 無效的可見度選項，已自動採用預設值 public。" -ForegroundColor Yellow
    $Visibility = "public"
}

# 3. 檢查並設定 Git 作者資訊
$ExistingName = (git config --get user.name 2>$null)
$ExistingEmail = (git config --get user.email 2>$null)
if ($ExistingName) { $ExistingName = $ExistingName.Trim() }
if ($ExistingEmail) { $ExistingEmail = $ExistingEmail.Trim() }
if ([string]::IsNullOrWhiteSpace($ExistingName)) { $ExistingName = $Owner }
if ([string]::IsNullOrWhiteSpace($ExistingEmail)) { $ExistingEmail = "kchuang860503@gmail.com" }

$GitName = Read-CleanInput -Prompt "請輸入 Git 提交者名稱 (user.name)" -Default $ExistingName
$GitEmail = Read-CleanInput -Prompt "請輸入 Git 提交者信箱 (user.email)" -Default $ExistingEmail

if ([string]::IsNullOrWhiteSpace($GitName) -or [string]::IsNullOrWhiteSpace($GitEmail)) {
    Write-Host "[錯誤] Git user.name 與 user.email 不可為空。" -ForegroundColor Red
    exit 1
}

# 4. 收集 Cloudflare Pages 連線設定（預填已偵測之 Account ID）
$DefaultCfAccountId = "bd2322353ff604789e9142262b775259"
Write-Host "`n--- Cloudflare Pages 部署設定 ---" -ForegroundColor Cyan
Write-Host "方式 A（推薦，不消耗 Cloudflare 每月 500 次 Build 額度）：至 https://dash.cloudflare.com/profile/api-tokens 建立具 [Account: Cloudflare Pages: Edit] 權限的 Token。" -ForegroundColor DarkGray
Write-Host "方式 B（免建 Token）：API Token 直接按 Enter 跳過，推上 GitHub 後改至 Cloudflare Dashboard 綁定 GitHub Repo。" -ForegroundColor DarkGray
$CfProject = Read-CleanInput -Prompt "請輸入 Cloudflare Pages 專案名稱 (CLOUDFLARE_PAGES_PROJECT)" -Default $RepoName
$CfAccountId = Read-CleanInput -Prompt "請輸入 Cloudflare Account ID" -Default $DefaultCfAccountId
$CfApiToken = ""
if (-not [string]::IsNullOrWhiteSpace($CfAccountId)) {
    $CfApiToken = Read-CleanSecret -Prompt "請輸入具 Cloudflare Pages Edit 權限之 API Token (輸入時隱藏字元，按 Enter 可跳過)"
}

# 5. 初始化 Git 與安全檢查
if (-not (Test-Path (Join-Path $RepoRoot ".git"))) {
    Write-Host "`n[步驟 1/4] 初始化 Git 儲存庫並切換主幹分支為 main..." -ForegroundColor Cyan
    git init -b main
} else {
    Write-Host "`n[步驟 1/4] 偵測到既有 .git，確保目前位於 main 分支..." -ForegroundColor Cyan
    git branch -M main
}

git config user.name $GitName
git config user.email $GitEmail

git add -A
$StagedFiles = git diff --cached --name-only
$Blocked = $StagedFiles | Where-Object {
    ($_ -match '(^|/)\.env(\.|$)' -and $_ -ne '.env.example' -and $_ -ne '.env.enc') -or
    ($_ -match '\.(pem|key|faiss|safetensors|gguf|pt|pth|ckpt|onnx)$') -or
    ($_ -match '(^|/)\.chroma(/|$)')
}
if ($Blocked) {
    Write-Host "[錯誤] 偵測到不應提交的敏感或大型檔案：" -ForegroundColor Red
    $Blocked | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    git reset | Out-Null
    exit 1
}

$HasHead = $true
git rev-parse --verify HEAD *> $null
if ($LASTEXITCODE -ne 0) { $HasHead = $false }

if (-not $HasHead -or $StagedFiles) {
    $CommitMsg = Read-CleanInput -Prompt "請輸入提交訊息" -Default "chore: initialize stock-radar static site, Eval guard & Cloudflare Pages"
    git commit -m $CommitMsg
} else {
    Write-Host "工作區已乾淨且已有 Commit，略過重複提交。" -ForegroundColor DarkGray
}

# 6. 建立遠端 Repo 並推送 main
$FullRepo = "$Owner/$RepoName"
Write-Host "`n[步驟 2/4] 檢查／建立遠端儲存庫 $FullRepo 並推送 main..." -ForegroundColor Cyan

gh repo view $FullRepo *> $null
if ($LASTEXITCODE -ne 0) {
    $VisFlag = if ($Visibility -eq "private") { "--private" } else { "--public" }
    gh repo create $FullRepo $VisFlag --source . --remote origin --push
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[錯誤] 建立並推送遠端儲存庫失敗。" -ForegroundColor Red
        exit 1
    }
} else {
    $OriginUrl = (git remote get-url origin 2>$null)
    if (-not $OriginUrl) {
        git remote add origin "https://github.com/$FullRepo.git"
    }
    git push -u origin main
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[錯誤] 推送 main 分支失敗。" -ForegroundColor Red
        exit 1
    }
}

# 7. 設定 Squash-only 合併政策與自動刪分支
Write-Host "`n[步驟 3/4] 設定僅允許 Squash and Merge 與合併後自動刪分支..." -ForegroundColor Cyan
gh repo edit $FullRepo --enable-squash-merge=true --enable-merge-commit=false --enable-rebase-merge=false --delete-branch-on-merge=true
if ($LASTEXITCODE -ne 0) {
    Write-Host "[警告] 合併策略調整失敗，請於 GitHub Settings > General 手動勾選 Squash merging。" -ForegroundColor Yellow
}

# 8. 設定 main 分支保護規則（以無 BOM UTF-8 暫存檔傳入，避免 PowerShell 5.1 編碼問題）
Write-Host "`n[步驟 4/4] 套用 main 分支保護規則與 Cloudflare Pages Secrets..." -ForegroundColor Cyan
$ProtectionPayload = @{
    required_status_checks = @{
        strict = $true
        contexts = @("branch-and-hygiene-guard", "typecheck-build-and-eval")
    }
    enforce_admins = $true
    required_pull_request_reviews = @{
        dismiss_stale_reviews = $true
        required_approving_review_count = 0
    }
    restrictions = $null
    allow_force_pushes = $false
    allow_deletions = $false
} | ConvertTo-Json -Depth 6

$TempJsonPath = [System.IO.Path]::GetTempFileName()
try {
    $Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($TempJsonPath, $ProtectionPayload, $Utf8NoBom)
    gh api -X PUT "repos/$FullRepo/branches/main/protection" --input $TempJsonPath *> $null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[警告] main 分支保護設定未套用成功（若為私人免費版 Repo 屬 GitHub 方案限制，請確認為 public 後重跑）。" -ForegroundColor Yellow
    } else {
        Write-Host "[成功] main 分支保護已啟用（禁止直接 Push，強制 PR + Eval 通過）。" -ForegroundColor Green
    }
} finally {
    Remove-Item -Path $TempJsonPath -Force -ErrorAction SilentlyContinue
}

# 9. 寫入 Cloudflare Pages Secrets / Variable（使用 --body 避免管線夾帶換行）
if (-not [string]::IsNullOrWhiteSpace($CfProject)) {
    gh variable set CLOUDFLARE_PAGES_PROJECT --repo $FullRepo --body $CfProject
}

if (-not [string]::IsNullOrWhiteSpace($CfAccountId) -and -not [string]::IsNullOrWhiteSpace($CfApiToken)) {
    gh secret set CLOUDFLARE_ACCOUNT_ID --repo $FullRepo --body $CfAccountId
    gh secret set CLOUDFLARE_API_TOKEN --repo $FullRepo --body $CfApiToken
    Write-Host "[成功] 已寫入 CLOUDFLARE_ACCOUNT_ID 與 CLOUDFLARE_API_TOKEN，正在觸發 Cloudflare Pages 首次建置與部署..." -ForegroundColor Green
    gh workflow run deploy-cloudflare-pages.yml --repo $FullRepo --ref main *> $null
} else {
    Write-Host "[提示] 未填寫 Cloudflare API Token；可至 GitHub Repo Settings > Secrets 補設，或於 Cloudflare Dashboard > Workers & Pages 直接連結 $FullRepo（Root directory: stock-radar、Build command: npm run build、Output directory: out）。" -ForegroundColor Yellow
}

$PagesUrl = "https://$CfProject.pages.dev/"
Write-Host "`n=== 驗證遠端連線與輸出資訊 ===" -ForegroundColor Cyan
gh repo view $FullRepo --json nameWithOwner,visibility,defaultBranchRef,url
Write-Host "`nCloudflare Pages 預期網址：$PagesUrl" -ForegroundColor Green
Write-Host "Actions 工作流檢視：https://github.com/$FullRepo/actions"
