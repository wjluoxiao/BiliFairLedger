param(
  [string]$Iscc = "",
  [switch]$Open
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not $Iscc) {
  $candidates = @(
    "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe",
    "$env:ProgramFiles\Inno Setup 6\ISCC.exe",
    "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
  )
  $Iscc = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}

if (-not $Iscc) {
  Write-Host "未找到 Inno Setup 6 的 ISCC.exe。可先执行: winget install JRSoftware.InnoSetup" -ForegroundColor Red
  exit 1
}

Write-Host "使用编译器: $Iscc"
& $Iscc (Join-Path $here "BiliFairLedger.iss")
if ($LASTEXITCODE -ne 0) { throw "编译失败（$LASTEXITCODE）" }

$out = Join-Path (Split-Path -Parent $here) "dist"
Write-Host ""
Write-Host "输出目录: $out" -ForegroundColor Green
Get-ChildItem $out -Filter *.exe | Select-Object Name, @{n = 'MB'; e = { [math]::Round($_.Length / 1MB, 2) } }, LastWriteTime

if ($Open) { Start-Process explorer.exe $out }
