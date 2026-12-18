# 拾光拼图 Desktop V0.1 · 初见拾光

macOS 13 及以上，首个安装包面向 Apple 芯片。双击 DMG，把「拾光拼图」拖入「应用程序」，推出磁盘映像后从「应用程序」打开。安装与游玩不需要账号。此次构建采用本地临时签名，未使用 Developer ID 或 Apple 公证。

## 在 Mac 上玩

- 拖动碎片自由拼合，或在轻松模式下依次点击碎片和位置。玩法、画廊、日记、回放、照片和声音沿用网页版 V0.7。
- 绿灯或「窗口 → 切换全屏」控制系统全屏。游戏内 F 键切换沉浸模式。空格查看原图，H 打开提示，Z 撤回自由拼图操作。
- ⌘1 至 ⌘4 分别打开首页、图库、画廊和个人设置。拼图时按 ⌘J 选择专注区域，按 ⇧⌘M 打开声音与氛围。
- 首次启动使用独立的 Mac 存档，暂不导入浏览器记录。存档与个人照片分别为 `progress.json`、`photo.b64`，保存在 `~/Library/Application Support/com.fengluodb.shiguang-puzzle/`。照片使用 Base64 存储，没有加密。退出应用后可以复制整个目录备份。更新安装时保留此目录即可继续拼图。

## 开发与打包

此目录包含 Tauri 2 应用、构建脚本与安装器素材。网页仍以仓库根目录下的 `index.html` 为入口。桌面构建只读取游戏文件，按清单将脚本、样式、16 张插画及缩略图、5 段音频写入被忽略的 `web/`，编译后嵌入应用程序。无需启动本地服务器，也不连接 GitHub Pages。

需要 macOS、Command Line Tools、Rust 和 Cargo、Node.js 及 Python 3。先从仓库根目录执行以下命令。首次构建需要联网获取依赖。

```sh
cd _desktop
cargo test --locked --release
./scripts/smoke.sh
cargo run --locked --release
```

`smoke.sh` 使用独立的临时存档启动两次隐藏窗口，检查 WebKit 中的图片、音频解码、自由拼合、重启恢复、轻松模式完成与日记。正式包不含测试入口。

在目标架构的 Mac 上创建本地签名的应用及 DMG。

```sh
python3 -m venv target/dmgtools
target/dmgtools/bin/python -m pip install dmgbuild==1.6.5
DMGBUILD="$PWD/target/dmgtools/bin/dmgbuild" ./scripts/package.sh
```

输出在 `dist/`。构建脚本由 PNG 生成多尺寸图标，校验应用签名、磁盘映像并输出 SHA-256。编辑图标或安装界面时，源文件位于 `icons/`，需将同名 PNG 一并更新。版本号由 Cargo.toml、tauri.conf.json 和 Info.plist 共同维护。
