# 拾光拼图 Desktop V0.2 · 我的拼图桌

macOS 13 及以上，本次安装包面向 Apple 芯片。双击 DMG，把「拾光拼图」拖入「应用程序」，推出磁盘映像后从「应用程序」打开。安装与游玩不需要账号。此次构建采用本地临时签名，未使用 Developer ID 或 Apple 公证。

## 在 Mac 上玩

- 左侧导航可直达图库、画廊、日记和个人设置。首页海报可以继续上次的拼图。
- 右侧常驻参考图，点击查看大图。按 Tab 或标题栏箭头收放侧栏。轻松模式收起参考图后，选片区仍可用。
- 在自由拼图中，左键拖动碎片或组合，右键打开碎片菜单，双击碎片居中查看，双击空白处全览。拖动空白处或按住中键平移，滚轮围绕光标缩放。按 ⌘Z 撤销上一次操作。
- 自由拼图可以把单片或组合拖进右侧暂存托盘，再点按或拖回桌面。局部专注期间收起托盘，参考图会标出当前区域。

- 拖动碎片自由拼合，或在轻松模式下依次点击碎片和位置。玩法、画廊、日记、回放、照片和声音沿用网页版 V0.7。
- 绿灯或「窗口 → 切换全屏」控制系统全屏。游戏内 F 键切换沉浸模式。空格查看原图，H 打开提示，Z 撤回自由拼图操作。
- ⌘1 至 ⌘4 分别打开首页、图库、画廊和个人设置。拼图时按 ⌘J 选择专注区域，按 ⇧⌘M 打开声音与氛围。
- 首次启动使用独立的 Mac 存档，暂不导入浏览器记录。存档与个人照片分别为 `progress.json`、`photo.b64`，保存在 `~/Library/Application Support/com.fengluodb.shiguang-puzzle/`。照片使用 Base64 存储，没有加密。退出应用后可以复制整个目录备份。更新安装时保留此目录即可继续拼图。

## 开发与打包

此目录包含 Tauri 2 应用、构建脚本与安装器素材。网页仍以仓库根目录下的 `index.html` 为入口。桌面构建只读取游戏文件，按清单将脚本、样式、16 张插画及缩略图、5 段音频写入被忽略的 `web/`，编译后嵌入应用程序。无需启动本地服务器，也不连接 GitHub Pages。

桌面界面与事件在 `desktop.css` 和 `desktop.js` 中维护。`scripts/adapt.cjs` 只向构建副本插入接口，共享脚本结构变动时会检查每处接口是否仍然唯一。

需要 macOS、Command Line Tools、Rust 和 Cargo、Node.js 及 Python 3。先从仓库根目录执行以下命令。首次构建需要联网获取依赖。

```sh
cd _desktop
cargo test --locked --release
./scripts/smoke.sh
cargo run --locked --release
```

`smoke.sh` 使用独立的临时存档启动两次隐藏窗口，检查 WebKit 中的图片、音频解码、自由拼合、重启恢复、轻松模式完成与日记。GitHub 的 macOS 运行器设置 `SHIGUANG_TEST_WINDOW=1` 显示测试窗口，避免隐藏窗口暂停动画。正式包不含测试入口。

在目标架构的 Mac 上创建本地签名的应用及 DMG。

```sh
python3 -m venv target/dmgtools
target/dmgtools/bin/python -m pip install dmgbuild==1.6.5
DMGBUILD="$PWD/target/dmgtools/bin/dmgbuild" ./scripts/package.sh
```

输出在 `dist/`。构建脚本由 PNG 生成多尺寸图标，校验应用签名、磁盘映像并输出 SHA-256。编辑图标或安装界面时，源文件位于 `icons/`，需将同名 PNG 一并更新。版本号由 Cargo.toml、tauri.conf.json 和 Info.plist 共同维护。


## 测试与发布

`.github/workflows/verify.yml` 在向 main 提交、发起合并请求、手动运行及推送 `desktop-v*` 标签时执行。Linux 检查网页版、离线单文件和桌面交互。Apple 芯片的 macOS 构建检查格式、存档写入、两次 WebKit 启动、签名与磁盘映像，保存 DMG 和校验文件 14 天。原有 GitHub Pages 发布方式保持不变。

本地运行浏览器测试时，在仓库根目录安装 Playwright 与 Chromium，然后执行以下命令。

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node --test --test-concurrency=1 *.test.cjs
node _desktop/scripts/prepare.cjs
node --test _desktop/desktop.test.cjs
```

仅推送形如 `desktop-v0.2.0` 的对应版本标签，且两组任务都通过后，工作流才会创建 GitHub Release。版本必须与 Cargo.toml、Cargo.lock、tauri.conf.json 和 Info.plist 一致。发布任务只下载本次构建的产物，复核 SHA-256 后上传 DMG 和校验文件。普通提交与合并请求没有写入发布的权限。
