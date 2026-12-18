param(
  [int]$Port = 8765,
  [string]$Root = $PSScriptRoot
)

$ErrorActionPreference = "Stop"

$mimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml; charset=utf-8"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".ico"  = "image/x-icon"
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "Server ready at $prefix serving $Root"

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    $request = $context.Request
    $response = $context.Response

    try {
      $relPath = [System.Uri]::UnescapeDataString($request.Url.AbsolutePath.TrimStart('/'))
      if ([string]::IsNullOrWhiteSpace($relPath)) {
        $relPath = "index.html"
      }

      $safeRel = $relPath -replace '/', '\'
      $targetPath = [System.IO.Path]::GetFullPath((Join-Path $Root $safeRel))
      $rootFull = [System.IO.Path]::GetFullPath($Root)

      if (-not $targetPath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        $response.StatusCode = 403
        $response.Close()
        continue
      }

      if ((Test-Path $targetPath) -and -not (Get-Item $targetPath).PSIsContainer) {
        $ext = [System.IO.Path]::GetExtension($targetPath).ToLowerInvariant()
        $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
        $bytes = [System.IO.File]::ReadAllBytes($targetPath)

        $response.StatusCode = 200
        $response.ContentType = $contentType
        $response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        $response.Headers["Pragma"] = "no-cache"
        $response.Headers["Expires"] = "0"
        $response.ContentLength64 = $bytes.Length
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $response.StatusCode = 404
        $notFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        $response.ContentType = "text/plain; charset=utf-8"
        $response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        $response.ContentLength64 = $notFound.Length
        $response.OutputStream.Write($notFound, 0, $notFound.Length)
      }
    } catch {
      $response.StatusCode = 500
    } finally {
      $response.Close()
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
