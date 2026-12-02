# Pandalion local test server - no install needed (uses Windows' built-in PowerShell).
# Start it by double-clicking "Start Pandalion.bat". Close the black window to stop it.
$root = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))

$listener = $null
$port = 0
foreach ($p in 8000..8010) {
  try {
    $l = New-Object System.Net.HttpListener
    $l.Prefixes.Add("http://localhost:$p/")
    $l.Start()
    $listener = $l; $port = $p; break
  } catch { }
}
if (-not $listener) {
  Write-Host "Could not start the local server (ports 8000-8010 are busy)."
  Read-Host "Press Enter to close"
  exit
}

$mime = @{
  ".html" = "text/html; charset=utf-8"; ".htm" = "text/html; charset=utf-8"
  ".css" = "text/css; charset=utf-8"; ".js" = "application/javascript; charset=utf-8"; ".mjs" = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"; ".txt" = "text/plain; charset=utf-8"; ".md" = "text/plain; charset=utf-8"
  ".svg" = "image/svg+xml"; ".webp" = "image/webp"; ".png" = "image/png"; ".jpg" = "image/jpeg"; ".jpeg" = "image/jpeg"
  ".gif" = "image/gif"; ".ico" = "image/x-icon"; ".mp4" = "video/mp4"; ".webm" = "video/webm"
  ".woff" = "font/woff"; ".woff2" = "font/woff2"
}

$start = "http://localhost:$port/pages/pandalion-ai/index.html"
Write-Host ""
Write-Host "  Pandalion is running at  http://localhost:$port/"
Write-Host "  Pandalion AI:            $start"
Write-Host ""
Write-Host "  Keep this window open while testing. Close it to stop."
Write-Host ""
Start-Process $start

while ($listener.IsListening) {
  $ctx = $null
  try {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    $rel = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($rel -eq "") { $rel = "index.html" }
    $file = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($root, $rel))
    if (Test-Path -LiteralPath $file -PathType Container) { $file = Join-Path $file "index.html" }

    if ($file.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
      $bytes = [System.IO.File]::ReadAllBytes($file)
      $ext = [System.IO.Path]::GetExtension($file).ToLower()
      if ($mime.ContainsKey($ext)) { $res.ContentType = $mime[$ext] } else { $res.ContentType = "application/octet-stream" }
      $res.Headers.Add("Cache-Control", "no-store")
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      Write-Host "  200  /$rel"
    } else {
      $res.StatusCode = 404
      $msg = [System.Text.Encoding]::UTF8.GetBytes("Not found: /$rel")
      $res.ContentType = "text/plain; charset=utf-8"
      $res.OutputStream.Write($msg, 0, $msg.Length)
      Write-Host "  404  /$rel"
    }
  } catch {
    # the browser closed the connection early (normal for videos); keep going
  } finally {
    if ($ctx) { try { $ctx.Response.OutputStream.Close() } catch { } }
  }
}
