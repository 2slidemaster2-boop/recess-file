# Tiny web server for index.games, so the downloaded copy (and its AI brain) works offline.
# Only listens on this computer (localhost). Close the window to stop it.
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$mime = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript'; '.mjs'='text/javascript'; '.wasm'='application/wasm';
  '.json'='application/json'; '.css'='text/css'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.ico'='image/x-icon'; '.txt'='text/plain' }
$port = 8123
while ($true) {
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://localhost:$port/")
  try { $l.Start(); break } catch { $port++; if ($port -gt 8150) { Write-Host 'Could not find a free port.'; exit 1 } }
}
$url = "http://localhost:$port/"
Write-Host ""
Write-Host "  index.games is running at $url"
Write-Host "  Keep this window open while you play. Close it to stop."
Write-Host ""
if ($env:NO_BROWSER -ne '1') { Start-Process $url }
while ($l.IsListening) {
  $c = $l.GetContext()
  try {
    $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if ($p -eq '' -or $p.EndsWith('/')) { $p += 'index.html' }
    $f = [IO.Path]::GetFullPath((Join-Path $root $p))
    if (-not $f.StartsWith($root) -or -not (Test-Path -LiteralPath $f -PathType Leaf)) { $c.Response.StatusCode = 404 }
    else {
      $ext = [IO.Path]::GetExtension($f).ToLower()
      $c.Response.ContentType = $(if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' })
      $fs = [IO.File]::OpenRead($f)
      try {
        $c.Response.ContentLength64 = $fs.Length
        if ($c.Request.HttpMethod -ne 'HEAD') { $fs.CopyTo($c.Response.OutputStream) }
      } finally { $fs.Close() }
    }
  } catch { } finally { try { $c.Response.Close() } catch { } }
}
