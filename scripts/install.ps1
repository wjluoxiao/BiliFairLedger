param(
  [string]$Repo = "wjluoxiao/BiliFairLedger",
  [string]$Branch = "main",
  [string]$Dir = "$env:LOCALAPPDATA\BiliFairLedger",
  [switch]$Launch,
  [switch]$Isolated,
  [switch]$Force
)

$ErrorActionPreference = "Stop"

function Write-Step($text) { Write-Host "==> $text" -ForegroundColor Cyan }

if ((Test-Path $Dir) -and -not $Force) {
  Write-Step "已存在 $Dir，覆盖更新（如需保留原目录请先备份）"
}

$zip = Join-Path $env:TEMP "bfl-$([guid]::NewGuid().ToString('N')).zip"
$tmp = Join-Path $env:TEMP "bfl-$([guid]::NewGuid().ToString('N'))"
$url = "https://github.com/$Repo/archive/refs/heads/$Branch.zip"

Write-Step "下载 $url"
Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing

Write-Step "解压到 $Dir"
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
Expand-Archive -Path $zip -DestinationPath $tmp -Force
$src = Get-ChildItem -Path $tmp -Directory | Select-Object -First 1
if (-not $src) { throw "压缩包里没有找到目录" }

if (Test-Path $Dir) { Remove-Item -Path $Dir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
Copy-Item -Path (Join-Path $src.FullName "*") -Destination $Dir -Recurse -Force

Remove-Item $zip -Force -ErrorAction SilentlyContinue
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "插件已安装到: $Dir" -ForegroundColor Green
Write-Host ""
Write-Host "下一步（二选一）:" -ForegroundColor Yellow
Write-Host "  1) 浏览器打开 chrome://extensions -> 打开开发者模式 -> 加载已解压的扩展程序 -> 选择上面的目录"
Write-Host "  2) 直接以命令行加载启动:"
Write-Host "     powershell -File `"$PSCommandPath`" -Launch"
Write-Host ""

if (-not $Launch) { return }

$candidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
)
$browser = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) {
  Write-Host "未找到 Chrome / Edge，请手动执行第 1 步。" -ForegroundColor Red
  return
}

$launchArgs = @("--load-extension=$Dir")
if ($Isolated) {
  $profile = Join-Path $env:LOCALAPPDATA "BiliFairLedgerProfile"
  New-Item -ItemType Directory -Force -Path $profile | Out-Null
  $launchArgs += "--user-data-dir=$profile"
  Write-Host "使用独立配置目录: $profile" -ForegroundColor Yellow
}

Write-Step "启动 $(Split-Path $browser -Leaf)（已加载插件）"
Start-Process -FilePath $browser -ArgumentList $launchArgs
