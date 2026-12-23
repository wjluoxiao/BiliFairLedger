#!/usr/bin/env sh
set -eu

REPO="${BFL_REPO:-wjluoxiao/BiliFairLedger}"
BRANCH="${BFL_BRANCH:-main}"
DEST="${BFL_DIR:-$HOME/.local/share/BiliFairLedger}"
LAUNCH=0
ISOLATED=0

for arg in "$@"; do
  case "$arg" in
    --launch) LAUNCH=1 ;;
    --isolated) ISOLATED=1 ;;
    --dir=*) DEST="${arg#--dir=}" ;;
    *) echo "未知参数: $arg" >&2; exit 1 ;;
  esac
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
ZIP="$TMP/bfl.zip"

echo "==> 下载 https://github.com/$REPO/archive/refs/heads/$BRANCH.zip"
curl -fsSL "https://github.com/$REPO/archive/refs/heads/$BRANCH.zip" -o "$ZIP"

echo "==> 解压到 $DEST"
rm -rf "$DEST"
mkdir -p "$DEST"
unzip -q "$ZIP" -d "$TMP"
SRC="$(find "$TMP" -maxdepth 1 -type d -name '*-*' | head -n 1)"
cp -R "$SRC"/. "$DEST"/

echo ""
echo "插件已安装到: $DEST"
echo ""
echo "下一步（二选一）:"
echo "  1) 浏览器打开 chrome://extensions -> 开发者模式 -> 加载已解压的扩展程序 -> 选择 $DEST"
echo "  2) 命令行直接加载启动:"
echo "     $0 --launch"
echo ""

if [ "$LAUNCH" -eq 0 ]; then
  exit 0
fi

BROWSER=""
for b in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge; do
  if command -v "$b" >/dev/null 2>&1; then BROWSER="$b"; break; fi
done
if [ -z "$BROWSER" ] && [ -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ]; then
  BROWSER="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
fi
if [ -z "$BROWSER" ]; then
  echo "未找到 Chrome / Chromium，请手动加载 $DEST" >&2
  exit 0
fi

if [ "$ISOLATED" -eq 1 ]; then
  PROFILE="$HOME/.local/share/BiliFairLedgerProfile"
  mkdir -p "$PROFILE"
  echo "==> 启动 $BROWSER（独立配置: $PROFILE）"
  "$BROWSER" --load-extension="$DEST" --user-data-dir="$PROFILE" &
else
  echo "==> 启动 $BROWSER（已加载插件）"
  "$BROWSER" --load-extension="$DEST" &
fi
