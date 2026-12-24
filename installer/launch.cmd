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

rem 优先使用安装时选择的浏览器（安装器写入 browser.txt）
if exist "%~dp0browser.txt" (
  for /f "usebackq delims=" %%B in ("%~dp0browser.txt") do (
    if not defined BROWSER set "BROWSER=%%~B"
  )
)
if defined BROWSER if not exist "%BROWSER%" set "BROWSER="

rem 未选择或该浏览器已卸载：自动按 Chrome -> Edge -> Brave 顺序查找
if not defined BROWSER (
  for %%P in (
    "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
    "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
    "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
    "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
    "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
    "%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe"
    "%ProgramFiles(x86)%\BraveSoftware\Brave-Browser\Application\brave.exe"
    "%LOCALAPPDATA%\BraveSoftware\Brave-Browser\Application\brave.exe"
  ) do (
    if not defined BROWSER if exist "%%~P" set "BROWSER=%%~P"
  )
)

if not defined BROWSER (
  echo.
  echo 未找到 Chrome / Edge / Brave 浏览器。
  echo 请先安装其中之一，再重新运行本启动器。
  echo 也可以打开 chrome://extensions 手动加载：%EXT%
  pause
  exit /b 1
)

start "" "%BROWSER%" --load-extension="%EXT%" --user-data-dir="%PROFILE%" --no-first-run --no-default-browser-check --disable-features=DisableLoadExtensionCommandLineSwitch %*
exit /b 0
