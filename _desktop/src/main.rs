#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
};
use tauri::{
    menu::{AboutMetadata, Menu, MenuItem, SubmenuBuilder},
    Manager, WebviewUrl, WebviewWindowBuilder,
};

struct Saves(PathBuf);
const FILES: [&str; 2] = ["progress.json", "photo.b64"];

fn read(dir: &Path, name: &str) -> io::Result<Option<String>> {
    match fs::read_to_string(dir.join(name)) {
        Ok(value) => Ok(Some(value)),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(err),
    }
}

#[tauri::command]
fn load_records(dir: tauri::State<Saves>) -> Result<Vec<Option<String>>, String> {
    FILES
        .iter()
        .map(|name| read(&dir.0, name).map_err(|e| e.to_string()))
        .collect()
}

// The webview supplies an index, never a path. Replace only after the new file
// is completely written, so interruption during a save leaves a valid record.
fn commit(dir: &Path, index: usize, value: &str) -> io::Result<()> {
    let name = FILES.get(index).ok_or(io::ErrorKind::InvalidInput)?;
    if index == 0 {
        let data: serde_json::Value = serde_json::from_str(value)?;
        if !data["jobs"].is_object() || !data["collection"].is_object() {
            return Err(io::ErrorKind::InvalidData.into());
        }
    }
    fs::create_dir_all(dir)?;
    let temp = dir.join(format!(".{name}.new"));
    let mut file = fs::File::create(&temp)?;
    file.write_all(value.as_bytes())?;
    file.sync_all()?;
    fs::rename(temp, dir.join(name))
}

#[tauri::command]
fn write_record(dir: tauri::State<Saves>, index: usize, value: String) -> Result<(), String> {
    commit(&dir.0, index, &value).map_err(|e| e.to_string())
}

fn menu(handle: &tauri::AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let app = SubmenuBuilder::new(handle, "拾光拼图")
        .about_with_text(
            "关于拾光拼图",
            Some(AboutMetadata {
                name: Some("拾光拼图".into()),
                version: Some(env!("CARGO_PKG_VERSION").into()),
                copyright: Some("我的拼图桌  ·  慢慢拼，慢慢生活".into()),
                ..Default::default()
            }),
        )
        .separator()
        .services_with_text("服务")
        .separator()
        .hide_with_text("隐藏拾光拼图")
        .hide_others_with_text("隐藏其他")
        .show_all_with_text("全部显示")
        .separator()
        .quit_with_text("退出拾光拼图")
        .build()?;
    let mut game = SubmenuBuilder::new(handle, "拼图");
    for (id, title, key) in [
        ("home", "首页", "1"),
        ("library", "图库", "2"),
        ("gallery", "画廊", "3"),
        ("me", "我的", "4"),
        ("focus", "局部专注", "J"),
        ("sound", "声音与氛围", "M"),
    ] {
        if id == "focus" {
            game = game.separator();
        }
        let accelerator = if id == "sound" {
            "CmdOrCtrl+Shift+M".to_string()
        } else {
            format!("CmdOrCtrl+{key}")
        };
        game = game.item(&MenuItem::with_id(
            handle,
            id,
            title,
            true,
            Some(accelerator),
        )?);
    }
    let game = game.build()?;
    let edit = SubmenuBuilder::new(handle, "编辑")
        .item(&MenuItem::with_id(
            handle,
            "undo",
            "撤销",
            true,
            Some("CmdOrCtrl+Z"),
        )?)
        .redo_with_text("重做")
        .separator()
        .cut_with_text("剪切")
        .copy_with_text("复制")
        .paste_with_text("粘贴")
        .select_all_with_text("全选")
        .build()?;
    let window = SubmenuBuilder::new(handle, "窗口")
        .minimize_with_text("最小化")
        .maximize_with_text("缩放")
        .fullscreen_with_text("切换全屏")
        .separator()
        .close_window_with_text("关闭窗口")
        .build()?;
    let help = SubmenuBuilder::new(handle, "帮助")
        .text("help", "玩法说明")
        .build()?;
    Menu::with_items(handle, &[&app, &game, &edit, &window, &help])
}

#[cfg(feature = "smoke-test")]
#[tauri::command]
fn test_result(app: tauri::AppHandle, passed: bool, report: String) {
    println!("WEBVIEW: {report}");
    app.exit(if passed { 0 } else { 1 });
}
fn main() {
    let builder = tauri::Builder::default()
        .menu(menu)
        .on_menu_event(|app, event| {
            let action = event.id().as_ref();
            if let Some(window) = app.get_webview_window("main") {
                let arg = serde_json::json!(action);
                let _ = window.eval(format!("window.gameAction?.({arg})"));
            }
        })
        .setup(|app| {
            #[cfg(not(feature = "smoke-test"))]
            let dir = app.path().app_data_dir()?;
            #[cfg(feature = "smoke-test")]
            let dir =
                PathBuf::from(std::env::var_os("SHIGUANG_TEST_DIR").expect("Run scripts/smoke.sh"));
            app.manage(Saves(dir));
            let view = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("拾光拼图 · 我的拼图桌")
                .inner_size(1160., 760.)
                .min_inner_size(840., 600.)
                .resizable(true)
                .center()
                .on_navigation(|url| {
                    url.scheme() == "tauri" && url.host_str() == Some("localhost")
                });
            #[cfg(feature = "smoke-test")]
            let view = view
                // A hosted Mac has its own session. Keep WebKit active there even
                // when the runner throttles hidden windows and animation frames.
                .visible(std::env::var_os("SHIGUANG_TEST_WINDOW").is_some())
                .initialization_script(include_str!("../scripts/smoke.js"));
            view.build()?;
            Ok(())
        });
    #[cfg(feature = "smoke-test")]
    let builder = builder.invoke_handler(tauri::generate_handler![
        load_records,
        write_record,
        test_result
    ]);
    #[cfg(not(feature = "smoke-test"))]
    let builder = builder.invoke_handler(tauri::generate_handler![load_records, write_record]);

    builder
        .run(tauri::generate_context!())
        .expect("无法启动拾光拼图");
}

#[test]
fn interrupted_or_invalid_write_does_not_replace_a_save() {
    let dir = std::env::temp_dir().join(format!("shiguang-test-{}", std::process::id()));
    assert!(read(&dir, FILES[0]).unwrap().is_none());
    let original = r#"{"jobs":{},"collection":{}}"#;
    commit(&dir, 0, original).unwrap();
    assert!(commit(&dir, 0, "{").is_err());
    assert!(commit(&dir, 2, original).is_err());
    assert_eq!(read(&dir, FILES[0]).unwrap().as_deref(), Some(original));
    fs::remove_file(dir.join(FILES[0])).unwrap();
    fs::remove_dir(dir).unwrap();
}
