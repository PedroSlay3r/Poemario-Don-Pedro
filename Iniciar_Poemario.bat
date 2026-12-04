@echo off
chcp 65001 >nul
title // Don Pedro — Servidor Local del Poemario
cd /d "%~dp0"

echo ==============================================================
echo   // DON PEDRO — POEMARIO Y RINCÓN LITERARIO (MODO SERVIDOR)
echo   Abriendo http://localhost:8765 con soporte completo YouTube
echo   (Cierra esta ventana cuando termines de usar el sitio)
echo ==============================================================

"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -Command ^
  "$port = 8765; $root = (Get-Location).Path; " ^
  "$listener = New-Object System.Net.HttpListener; " ^
  "$listener.Prefixes.Add(\"http://localhost:$port/\"); " ^
  "$listener.Start(); " ^
  "Start-Process \"http://localhost:$port/index.html\"; " ^
  "$mimes = @{'.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='application/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'}; " ^
  "while ($listener.IsListening) { " ^
  "  $ctx = $listener.GetContext(); " ^
  "  $rel = $ctx.Request.Url.LocalPath.TrimStart('/'); if (-not $rel) { $rel = 'index.html' }; " ^
  "  $file = Join-Path $root ($rel -replace '/','\'); " ^
  "  if (Test-Path $file -PathType Leaf) { " ^
  "    $ext = [IO.Path]::GetExtension($file).ToLower(); " ^
  "    $ctx.Response.ContentType = if ($mimes[$ext]) { $mimes[$ext] } else { 'application/octet-stream' }; " ^
  "    $bytes = [IO.File]::ReadAllBytes($file); " ^
  "    $ctx.Response.ContentLength64 = $bytes.Length; " ^
  "    $ctx.Response.Headers.Add('Referrer-Policy','strict-origin-when-cross-origin'); " ^
  "    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length); " ^
  "  } else { $ctx.Response.StatusCode = 404 }; " ^
  "  $ctx.Response.Close(); " ^
  "}"
