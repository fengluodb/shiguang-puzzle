# 拾光拼图 Desktop V0.3「我的时光相册」

适用于 macOS 13 及以上的 Apple 芯片 Mac。打开 DMG，将「拾光拼图」拖到「应用程序」，推出磁盘映像后运行。应用使用本地临时签名，尚未通过 Developer ID 签名或 Apple 公证。游戏不需要联网或登录。

## 我的相册

- 按 ⌘5 打开相册。点击「导入照片」批量选择本机文件，或从访达把文件拖到首页、图库或相册。选中具体相册时，导入的照片会直接归入其中。
- 单张文件上限 64 MiB，支持 JPEG、PNG、WebP 等系统 WebKit 可解码的图片。动态图片只取当前画面制作拼图。导入时保存原始文件副本和独立缩略图，浏览相册时按需读取。
- 点爱心收藏，点照片旁的菜单改名、调整所属相册或移除本机副本。删除相册保留照片。移除原件副本后仍可玩已有构图，无法再用它重新裁剪。访达中的原始文件不受影响。
- 点击照片制作拼图。拖动构图，滚轮围绕指针缩放，可选原比例、正方形、横版 4∶3、竖版 3∶4、宽屏 16∶9。拼缝预览与实际切片共用轮廓。方图可选 16、36、64 或 100 片，其他比例自动选择偶数行列，让四个专注区片数相等。开始前可查看确切片数。
- 每次制作会保留一份独立的构图，长边最多 2400 像素。完成作品后，可在画廊中选择「纪念卡」，填写标题和心情、选边框，导出 1600 × 2000 PNG 或 3840 × 2160 壁纸。文件位于「图片/拾光拼图」，壁纸按比例留边。

## 进度、操作和氛围

- 按 ⌘6 打开「正在拼」。每个存档可独立续拼、改名、另开一局、重开或删除。另开一局沿用原图和片数，重新分散碎片。首页海报可直接继续最近一局。
- 左键拖动碎片或组合，右键打开菜单，双击碎片居中，双击空白全览。按住中键或拖动空白处平移，滚轮缩放。自由拼图支持拖动整组进出暂存托盘，局部专注时托盘收起。
- 按住空格看原图，Tab 收放参考栏，F 切换沉浸模式，H 查看提示，⌘Z 撤回。⌘1 至 ⌘4 打开首页、图库、画廊和偏好设置。拼图时 ⌘J 选择专注区域，⇧⌘M 调节音量与环境声。
- 拖动自由拼图侧栏左边缘调宽，双击复位。点击上方的太阳或打开「偏好设置 → 拼图桌与氛围」调整吸附、阴影、轮廓、亮度、参考图大小，也可保存个人组合。预设保留当前静音选择。

## 本地存储和恢复

V0.3 从空相册开始，不迁移或删除旧版的 progress.json 和 photo.b64。新资料库位于：

```
~/Library/Application Support/com.fengluodb.shiguang-puzzle/Albums-v3/
```

SQLite 的 game 表保存相册索引、各局状态、偏好与画廊，media 表独立保存原件、缩略图和裁剪图。窗口大小记录在 window.json。图片与数据库未加密，备份也包含私人照片，请妥善保管。

在「正在拼」或「偏好设置」中打开「备份与恢复」。手动备份更新 manual.sqlite3。已有进度时启动应用会检查 auto.sqlite3，间隔至少 24 小时才更新。恢复手动或自动快照前会保留一份 before.sqlite3，可撤回上次恢复。删除原件后旧快照仍可能包含该照片。所有快照都在同一台 Mac 上，建议退出应用后把整个目录另存到备份盘。

## 开发与验证

桌面端通过 Tauri 2 加载本地资源。构建脚本从网页目录读取 16 张插画、缩略图、5 段音频和游戏代码，只改写被忽略的 _desktop/web 构建副本。scripts/adapt.cjs、integrate.cjs 与 rect.cjs 检查共享代码接口。新增页面、裁剪和多局管理在 album.js 中，桌面偏好与导出在 studio-mac.js 中。

先在仓库根目录执行浏览器测试。

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node --test --test-concurrency=2 *.test.cjs
node _desktop/scripts/prepare.cjs
node --test _desktop/desktop.test.cjs
```

使用 macOS Command Line Tools、Rust、Node.js 和 Python 3。在仓库根目录执行下列命令。

```sh
cd _desktop
cargo fmt --check
cargo test --locked --release
SHIGUANG_TEST_WINDOW=1 ./scripts/smoke.sh
cargo run --locked --release
```

smoke.sh 使用独立的临时数据库启动两次 WebKit，验证本地导入、竖向切片、图片读取、导出、拼合、重启、日记及声音。正式构建不含测试入口。

```sh
python3 -m venv target/dmgtools
target/dmgtools/bin/python -m pip install dmgbuild==1.6.5
DMGBUILD="$PWD/target/dmgtools/bin/dmgbuild" ./scripts/package.sh
./scripts/verify-dmg.sh
```

## CI 和版本发布

向 main 提交、发起合并请求或手动启动工作流会运行两组浏览器用例及 macOS 构建。工作流检查 SQLite 事务、备份恢复、WebKit 运行、签名、磁盘映像和安装内容，保存 DMG 和 SHA-256 文件 14 天。GitHub Pages 沿用原部署方式。

只有推送匹配版本的 desktop-v* 标签且全部检查通过后，工作流才创建 GitHub Release。版本须与 Cargo.toml、Cargo.lock、tauri.conf.json 和 Info.plist 一致。发布任务只读取本次构建产物，重新验证 SHA-256 后上传。
