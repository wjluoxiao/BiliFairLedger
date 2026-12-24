@echo off
chcp 65001 >nul
setlocal EnableExtensions

set "EXT=%~dp0extension"
if not exist "%EXT%\manifest.json" (
  echo.
  echo 找不到扩展文件: %EXT%
  echo 请重新运行安装程序。
  pause
  exit /b 1
)

set "PROFILE=%LOCALAPPDATA%\BiliFairLedgerProfile"
if not exist "%PROFILE%" mkdir "%PROFILE%" >nul 2>&1

set "BROWSER="
for %%P in (
  "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
  "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
  "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
  "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
  "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
) do (
  if not defined BROWSER if exist "%%~P" set "BROWSER=%%~P"
)

if not defined BROWSER (
  echo.
  echo 未找到 Chrome 或 Edge 浏览器。
  echo 请先安装浏览器的稳定版，再重新运行本启动器。
  echo 也可以打开 chrome://extensions 手动加载：%EXT%
  pause
  exit /b 1
)

start "" "%BROWSER%" --load-extension="%EXT%" --user-data-dir="%PROFILE%" --no-first-run --no-default-browser-check --disable-features=DisableLoadExtensionCommandLineSwitch %*
exit /b 0
