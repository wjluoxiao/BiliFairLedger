# B站最公平抽奖系统（BiliFairLedger）

纯离线的 B 站评论区公平抽奖浏览器插件（Chrome / Edge，Manifest V3）。

流程一口气做完：**抓取评论区快照 → 按 UID 去重 + 时间升序生成编号清单 → 用约定交易日的上证指数收盘尾号降级对齐开奖 → 导出 CSV 留档**，全程不依赖第三方服务器，也不需要把 Cookie 交给任何人。

## 特性

- **两种取数方式**
  - `读取当前页评论`：主世界钩子拦截页面自身评论请求，零额外请求
  - `粘贴视频链接 / BV 号`：自动分页拉取整条视频的评论（支持 `BV` 号、`av` 号、`b23.tv` 短链），带进度条与断点提示
- **确定性编号清单**：按 `(ctime, rpid)` 升序、按 `mid` 去重（保留最早一条）、`001` 起的连续编号
- **去重开关**：可关掉去重，让同一人的多条评论都参与编号
- **关键字开关**：仅保留含关键字的评论，多个关键字用空格或 `|` 分隔（命中任一即可，不区分大小写）
- **限时开关**：以视频发布时间为起点，仅统计「发布后 N 小时内」的评论
- **字数开关**：仅保留不少于 N 个字的评论，过滤「1」「蹲」这类无意义短评
- **上证指数定盘**：选择交易日后自动取当日收盘点位，东方财富 / 腾讯行情 / 新浪财经三源并发**交叉核对**，不一致会显式告警；非交易日自动回退到最近交易日
- **开奖规则**：取收盘数字的后 3 位 → 后 2 位 → 后 1 位逐级对齐总人数，`0` 值判轮空
- **中奖者一键验证**：输出中奖编号、昵称与 ID，并核验评论快照中的本 UP 粉丝勋章
- **导出 CSV**：编号 / UID / 昵称 / 粉丝勋章 / 时间 / rpid / 评论内容，可直接作为本次抽奖的输入快照留档
- **弹窗 / 整页 / 悬浮窗**三态自适应布局，自带浅色与深色主题

## 安装

### 方式一：双击安装包（Windows 推荐）

下载并双击 `dist/BiliFairLedger-Setup-2.1.1.exe`：

- 装到 `%LOCALAPPDATA%\BiliFairLedger`（不需要管理员权限）
- 安装过程中会列出本机检测到的浏览器（Chrome / Edge / Brave），**可选择用哪个浏览器运行**；选「自动选择」或留空时按 Chrome → Edge → Brave 顺序取第一个可用的
- 选择结果写入安装目录的 `browser.txt`，之后想换浏览器直接改这个文件即可（留空 = 自动）
- 创建开始菜单和桌面快捷方式「B站最公平抽奖系统」
- 双击快捷方式会用**独立配置目录**启动所选浏览器并自动加载插件（`--load-extension`），效果等同自带插件的专用浏览器
- 首次使用需在这个独立窗口里登录一次 B 站（登录态会保存，粉丝勋章判定才准确）
- 卸载：Windows「设置 → 应用」里卸载，或开始菜单里的「卸载 B站最公平抽奖系统」

> 提示：安装包未做代码签名，首次运行时 Windows SmartScreen 可能提示「已保护你的电脑」，点「更多信息 → 仍要运行」即可；部分杀毒软件若误报，可改用下面的命令行 / 手动加载方式。
>
> 说明：Chrome 对非商店扩展有限制，安装包无法把插件「静默装进日常 Chrome 配置」。想装进日常浏览器仍需在 `chrome://extensions` 点一次「加载已解压的扩展程序」（见方式三）。

### 方式二：命令行安装（Windows）

```powershell
# 已克隆仓库
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1

# 或者不克隆，直接一条命令安装
iwr "https://raw.githubusercontent.com/wjluoxiao/BiliFairLedger/main/scripts/install.ps1" -OutFile "$env:TEMP\install-bfl.ps1"
powershell -ExecutionPolicy Bypass -File "$env:TEMP\install-bfl.ps1"
```

脚本会把插件下载并解压到 `%LOCALAPPDATA%\BiliFairLedger`，然后打印下一步（也可以加 `-Launch` 直接拉起一个已加载该插件的 Chrome）。

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -Launch
```

加 `-Isolated` 会用独立的浏览器配置目录启动（不影响你日常的 Chrome 配置，适合演示 / 录屏）。

### 方式三：命令行安装（macOS / Linux）

```sh
curl -fsSL https://raw.githubusercontent.com/wjluoxiao/BiliFairLedger/main/scripts/install.sh | sh
```

同样支持直接启动：`sh -c '...install.sh --launch'`。

### 方式四：开发者模式手动加载（免脚本）

1. `git clone https://github.com/wjluoxiao/BiliFairLedger.git`（或下载 ZIP 解压）
2. Chrome 打开 `chrome://extensions`（Edge 为 `edge://extensions`）
3. 右上角打开「开发者模式」→「加载已解压的扩展程序」→ 选择仓库目录
4. 修改代码后点扩展卡片上的刷新按钮即可生效

### 方式五：命令行直接启动带扩展的浏览器

```powershell
# Chrome
& "C:\Program Files\Google\Chrome\Application\chrome.exe" `
  --load-extension="D:\AI_JZL\BiliFairLedger"

# Edge
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" `
  --load-extension="D:\AI_JZL\BiliFairLedger"
```

> 说明：`--load-extension` 只在本次启动生效，重启浏览器后需要再执行一次。
> 想「永久装好」仍需要在 `chrome://extensions` 里点一次「加载已解压的扩展程序」（这是 Chrome 对非商店扩展的限制）。

### 方式六：打包为 .crx（企业 / 内部分发）

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" `
  --pack-extension="D:\AI_JZL\BiliFairLedger"
```

会在同目录生成 `BiliFairLedger.crx` 与 `BiliFairLedger.pem`（私钥请自行保管，不要提交到仓库）。

## 使用

1. 打开任意 B 站视频页（或用插件粘贴视频链接），点「读取当前页评论」/「加载」
2. 需要按时间窗口过滤时打开「限时」并填小时数
3. 在定盘区选择交易日 → 自动填入上证收盘；也可手工填写
4. 点「开奖」→ 显示中奖编号与中奖者 ID；点「一键验证」查看粉丝判定
5. 点「导出 CSV」保存本次清单

弹窗右上角可以「整页打开」或「悬浮窗」使用，界面会切成左控制区 + 右清单的两栏布局。

## 规则口径（可复现）

| 环节 | 规则 |
|---|---|
| 取数 | `api.bilibili.com/x/v2/reply/main?mode=2` 游标分页，每页 20 条，间隔 250ms，上限 300 页 |
| 限时 | `视频发布时刻 ≤ 评论 ctime ≤ 发布时刻 + N 小时` |
| 字数 | 评论正文（按字符计，含标点与 emoji）字数 ≥ N |
| 关键字 | 评论正文包含任一关键字（不区分大小写） |
| 过滤顺序 | 限时 / 字数 / 关键字 → 去重 → 排序编号（过滤全部生效后才会分配编号） |
| 去重 | 同一 `mid` 保留 `ctime` 最早的一条 |
| 编号 | 按 `(ctime, rpid)` 升序，`001` 起连续编号 |
| 定盘 | 上证指数收盘数字的后 3 位 → 后 2 位 → 后 1 位，命中 `1..总人数` 即中奖，`0` 值轮空 |
| 粉丝 | 评论快照中该用户携带**本 UP 的粉丝勋章**（`member.fans_detail`） |

> 同一份评论快照 + 同一组开关，任何人重算都会得到同一张编号表；开奖只取决于约定交易日的收盘数字。

## 权限说明

| 权限 / 域名 | 用途 |
|---|---|
| `downloads` | 导出 CSV |
| `storage` | 保存在本地的加载进度与结果（弹窗重开可恢复） |
| `*.bilibili.com`、`b23.tv` | 解析视频、拉取评论、页面脚本注入 |
| `push2his.eastmoney.com`、`web.ifzq.gtimg.cn`、`money.finance.sina.com.cn` | 上证指数日线收盘的三源核对 |

## 已知限制

- **三连核验**未实现：B 站没有「按视频查谁点赞/收藏」的公开接口，个人空间接口需要 Wbi 签名且不稳定
- **私信推送**未实现：`web_im/send_msg` 需要额外签名且风控敏感
- **粉丝判定**依赖评论快照里的粉丝勋章：关注了但没戴粉丝牌的用户会被判为「否」
- 评论抓取上限 300 页（约 6000 条）；超大 UP 的视频可能抓不全
- 弹窗模式下（非整页）表格默认只显示编号 / 用户 / UID / 时间，宽屏才多出评论内容列

## 目录结构

| 文件 | 说明 |
|---|---|
| `manifest.json` | Manifest V3 配置 |
| `hook.js` | 主世界钩子：拦截页面评论请求（fetch / XHR），提取评论、UP mid、发布时间 |
| `content.js` | 隔离世界桥接：接收钩子消息、响应弹窗查询、驱动页面上下文拉取 |
| `crawl.js` | 共享的评论分页拉取模块（页面上下文与后台都能用） |
| `background.js` | service worker：无 B 站标签页时兜底拉取评论 |
| `lottery.js` | 纯函数：时间格式化、编号清单生成、上证尾号开奖 |
| `popup.html` / `popup.js` | 界面与交互（弹窗 / 整页 / 悬浮窗自适应） |
| `icons/` | 扩展图标（16/32/48/128） |
| `scripts/install.ps1`、`scripts/install.sh` | 命令行安装脚本 |
| `installer/BiliFairLedger.iss` | Inno Setup 安装脚本（生成 .exe 安装包） |
| `installer/launch.cmd` | 安装后的启动器：定位 Chrome/Edge，用独立配置目录加载扩展 |
| `installer/build.ps1` | 一键重新构建安装包 |
| `dist/BiliFairLedger-Setup-2.1.1.exe` | 编译好的安装包 |

## 重新构建安装包（开发者）

需要 Inno Setup 6：

```powershell
winget install JRSoftware.InnoSetup
powershell -ExecutionPolicy Bypass -File .\installer\build.ps1
```

产物输出到 `dist/BiliFairLedger-Setup-<版本>.exe`。升级版本时同时改 `manifest.json` 的 `version` 与 `installer/BiliFairLedger.iss` 里的 `MyAppVersion`。

## License

MIT（见 [LICENSE](LICENSE)）
