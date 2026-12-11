# dsh-shot — 截图工作台

DSH 里的截图插件：全局快捷键 `⌃⌥S` → 区域/窗口/全屏截图 → 标注编辑 → 复制进对话 / 存盘 / 贴图钉屏，外加历史面板和给 AI 用的 `screenshot` 工具。功能对标 CleanShot X 的核心流程。

## 安装

```bash
dsh plugin --profile desktop add /Users/toniqi/Documents/deepseek-harness/default-workspace/dsh-shot
```

桌面版也可以直接在插件市场/插件管理器里安装本目录。装完重启 DSH。

> 桌面版（Electron）的 profile 由 App 独占管理，`dsh plugin` 可能会拒绝写入——那就用 App 的「设置 → 插件」开关，或让 DSH 里的 agent 直接调用插件管理工具启停。

## 安装（发同事就发这一节）

1. DSH 左侧「插件」→ 顶部「发现」→「+ 添加索引源」，粘贴：
   `https://raw.githubusercontent.com/wanzhangjiangxian/dsh-shot/main/index.json`
2. 列表里出现「截图工作台」→ 点「安装」，装完在「已安装」里确认开关是开的。
3. 第一次截图会弹两个系统授权：**屏幕录制**、**辅助功能**。都允许（系统设置里要勾上 DeepSeek Harness）。
4. 按 `⌃⌥S`（Windows 键盘 `Ctrl+Alt+S`）试一下，或者点输入框左下角的相机按钮。

> GitHub 偶尔拉不下来时，换镜像地址：
> `https://cdn.jsdelivr.net/gh/wanzhangjiangxian/dsh-shot@main/index.json`

> **Intel Mac 也能装**，但全局快捷键和「贴图」不可用——原生小助手目前只有 Apple 芯片（arm64）产物。截图、编辑、复制照常。想补全就在那台机器上跑一次 `bash helpers/build.sh`（需要 Xcode 命令行工具），它会在本机编译出对应架构的二进制。

## 使用

- **全局快捷键 `⌃⌥S`**（Control+Option+S；Windows 键盘按 `Ctrl+Alt+S`）：在任何 App 里按，截完自动把 DSH 拉到前台并直接进编辑台。
- 或者点输入框左下角（「+」旁边）的相机按钮，选区域 / 窗口 / 全屏。
- 编辑台：矩形、箭头、直线、画笔、文字、马赛克、裁剪；`⌘Z` 撤销，`⌘C` 复制，`⌘S` 存到 `~/Pictures/DSH 截图`，`⌘V` 回输入框粘给 AI。
- **历史**：浮层第二个标签页，最近 300 张，可编辑 / 复制 / 贴图 / 在访达显示 / 删除。
- **贴图**：把截图钉成无边框置顶小窗，可拖动、跨 App 常显、左上角 ✕ 关闭。
- AI 也能主动截图：工具 `screenshot`（参数 mode / delay / display）。

## 权限

首次截图需要 macOS「屏幕录制」权限：系统设置 → 隐私与安全性 → 屏幕录制 → 勾选 DeepSeek Harness → 重启 App。

## 原生小助手（重要）

宿主插件跑在 DSH 的 Node worker 里，**拿不到 Electron 的 `globalShortcut` / `BrowserWindow`**，所以全局快捷键和贴图窗口交给一个自带的 Swift 小程序：

`helpers/bin/dsh-shot-helper`（约 120KB，已编译好，随插件分发）

它只做两件事，全部通过 `~/Library/Application Support/dsh-shot/` 里的文件通信，不开端口、不联网：

| 文件 | 方向 | 作用 |
| --- | --- | --- |
| `hotkey.trigger` | 助手 → 插件 | 按下快捷键时写一行时间戳，插件据此开截图 |
| `pin.json` | 插件 → 助手 | `{"action":"pin","path":"…png"}` 贴图；`{"action":"closeAll"}` 全关 |
| `helper.pid` / `helper.state.json` | 助手 → 插件 | 进程号与「快捷键是否真的注册成功」 |

插件启用时自动拉起助手，禁用/卸载时自动停掉（快捷键随之释放）。

### 重新编译助手

只有改了 `helpers/main.swift` 才需要：

```bash
cd dsh-shot/helpers
swiftc -O -module-cache-path ./.build/modulecache -o bin/dsh-shot-helper main.swift
```

（`-module-cache-path` 必须指向可写目录，否则在受限环境里会报 `unable to open output file …ModuleCache`。）

## 结构

| 文件 | 作用 |
| --- | --- |
| `index.js` | 宿主侧：截图命令、剪贴板、存盘、历史、贴图、快捷键桥、`screenshot` 工具、`/dsh-shot/api` 路由 |
| `client.js` | 浏览器侧：输入框相机按钮、浮层（截图/历史两个标签页）、全屏编辑台、pending 轮询桥 |
| `helpers/main.swift` + `helpers/bin/` | 原生小助手：Carbon 全局热键 + AppKit 贴图窗口 |
| `locale/` | 中英文插件名、简介与界面文案 |
| `docs/DETAIL.md` | 插件详情页正文（给人看的怎么用） |

更完整的用法见 [docs/DETAIL.md](docs/DETAIL.md)。

## 1.5.1：热键不再抢焦点（2026-12-11）

上一版按 `⌃⌥S` 截完会把 DSH 拉到前台，所以你在 Safari 里截图会被切走——截是截到了，但体验像"按错键跳走了"。

现在改成：**截完只做三件事，不切走当前 App**

1. 图进剪贴板 → 你直接在原来的 App 里 `⌘V` 粘贴
2. 存一份到 `~/Pictures/DSH 截图`
3. 发一条系统通知「已复制到剪贴板」

需要编辑标注时，有两种走法：勾选面板里的「截完立刻打开编辑台」，或者用相机按钮 / 历史记录打开（这两条路径本来就会把编辑台带上）。

## 1.5.0：Windows 版（2026-12-11）

同一份插件，macOS 和 Windows 都能装。界面、编辑台、历史、复制、保存、贴图是同一套代码，只有「怎么拿到屏幕像素」和「怎么注册全局热键」这两件事按系统分叉。

| 能力 | macOS | Windows |
| --- | --- | --- |
| 截屏 | `screencapture`（系统自带） | 全屏：PowerShell + .NET 当前屏幕；区域/窗口：唤起系统截图条（`Win+Shift+S` 那条） |
| 全局热键 | Swift 小助手 + Carbon | PowerShell 常驻窗口 + `RegisterHotKey` |
| 贴图钉屏 | AppKit 窗口 | WinForms 无边框置顶窗口 |
| 复制到剪贴板 | `osascript` | .NET `Clipboard.SetImage` |
| 保存目录 | `~/Pictures/DSH 截图` | `图片\DSH 截图` |

**Windows 上区域截图会唤起系统截图条**：拖选完成后图片进剪贴板，插件读走它。如果按 Esc 取消，插件会安静放弃（不会报错）。这一步比 macOS 多一次「点一下保存」，是系统带的功能，不是插件绕路。

**Windows 首次使用**：PowerShell 脚本可能被 SmartScreen 或杀软提示一次，允许即可；脚本是纯文本，可在 `helpers/windows/` 里逐行读。全局热键默认 `Ctrl+Alt+S`，可在 `index.js` 的 `DEFAULT_HOTKEY` 改。

**没在真机验证过的部分**（我手上只有 Mac）：Windows 的截图条剪贴板读取、热键注册、贴图窗口位置、`taskkill` 停助手。装完如果不通，把 `%LOCALAPPDATA%\dsh-shot\helper.log` 的内容发我，日志里每一步都有。

## 1.4.0 改了什么（2026-12-11，修正版）

上一版（1.3.0）把「画线丢笔」归因于指针事件被吞，实际上猜错了。1.4.0 是用自检入口跑出来的真根因：

| 症状 | 真实根因 | 修法 |
| --- | --- | --- |
| 画笔「画一条就没了」 | `finishShape()` 里先调 `normalizeRect()`，它只认有起止点的形状；画笔是一串点，读 `shape.start.x` 直接抛异常，整笔的提交被 `void` 静默吞掉 | `normalizeRect()` 对没有起止点的形状返回空框；提交链加 `.catch()`，失败会打印 `[dsh-shot] finishShape failed` |
| 顶部「贴图 / 保存 / 复制」很难点中 | 桌宠浮层（`position:fixed`，`z-index:2147483000`）压在编辑台上；编辑台挂在宿主 slot 里，而那个 slot 处在更低的层叠上下文，编辑台自己的 z-index 调多高都不起作用 | 编辑台节点移到 `<body>` 末尾（同一节点换父级），`z-index` 提到 `2147483647`；`destroy()` 里负责移除 |

1.3.0 的渲染改造（离屏底图 + 只画当前一笔 + `requestAnimationFrame` 合并重绘）仍然有效，只是它不是丢笔的原因；保留。

编辑器底部 hintline 显示 **`· 共 N 笔`**，画一笔加一；末尾 `v1.4.0` 用来确认新代码已加载。

操作台的快捷键：`1`~`7` 或 `R/A/L/P/T/M/C` 直接切工具，`⌘Z` 撤销，`⌘C` 复制，`⌘S` 保存，`Esc` 关闭（第一下 Esc 只取消正在画的那一笔）。

**自查入口**：页面地址带 `?dshot_selftest=1` 打开编辑台，约 1 秒后控制台会打印：被遮挡的按钮（含遮挡者 z-index）、画布显示尺寸 vs 位图尺寸、连画两笔后的 `shapes` 数量。正常是 `shapes= 2`。注意：它会**真的在图上画两笔**，排查完请撤销或重截。

## 改完代码怎么让它生效（重要）

| 改的是 | 让谁生效 | 怎么确认 |
| --- | --- | --- |
| `client.js`（界面、编辑台） | 插件面板里先「停用」再「启用」即可，不需要重启 App | 编辑台底部版本徽标变化 |
| `index.js` / `helpers/src/main.swift`（宿主、截图助手） | **停用→启用通常不会重新加载宿主模块**，需要退出并重开 DeepSeek Harness（改了 Swift 还要先重编译 `helpers/bin/dsh-shot-helper`） | 把鼠标悬停在编辑台的版本徽标上，tooltip 会同时给出「界面 vX / 宿主模块 vY」；两者不一致就说明宿主还是旧的 |

编译截图助手：

```bash
cd dsh-shot
swiftc -O -module-cache-path .build/cache -o helpers/bin/dsh-shot-helper helpers/src/main.swift
```

权限（辅助功能、屏幕录制）跟着**新编译出来的二进制**走：重新编译后第一次按快捷键，系统可能再问一次，允许即可。
