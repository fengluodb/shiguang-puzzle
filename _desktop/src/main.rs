#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod library;
use library::*;
use std::fs;
#[cfg(feature = "smoke-test")]
use std::path::PathBuf;
use tauri::{
    menu::{AboutMetadata, Menu, MenuItem, SubmenuBuilder},
    Manager, WebviewUrl, WebviewWindowBuilder,
};

fn menu(handle: &tauri::AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let app = SubmenuBuilder::new(handle, "拾光拼图")
        .about_with_text(
            "关于拾光拼图",
            Some(AboutMetadata {
                name: Some("拾光拼图".into()),
                version: Some(env!("CARGO_PKG_VERSION").into()),
                copyright: Some("我的生活角落  ·  慢慢拼，慢慢生活".into()),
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
        ("me", "偏好设置", "4"),
        ("albums", "我的相册", "5"),
        ("saves", "正在拼", "6"),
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
        .register_uri_scheme_protocol("shiguang", |ctx, req| {
            asset(ctx.app_handle(), req.uri().path())
        })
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
            let dir = dir.join("Albums-v3");
            #[cfg(feature = "smoke-test")]
            let pictures = dir.join("exports");
            #[cfg(not(feature = "smoke-test"))]
            let pictures = app.path().picture_dir()?.join("拾光拼图");
            let window_path = dir.join("window.json");
            let size = fs::read(&window_path)
                .ok()
                .and_then(|v| serde_json::from_slice::<[f64; 2]>(&v).ok())
                .unwrap_or([1160., 760.]);
            app.manage(Library::open(dir, pictures)?);
            let view = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("拾光拼图 · 我的生活角落")
                .disable_drag_drop_handler()
                .inner_size(size[0], size[1])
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
            let window = view.build()?;
            let w = window.clone();
            window.on_window_event(move |ev| {
                if let tauri::WindowEvent::Resized(size) = ev {
                    if !w.is_fullscreen().unwrap_or(false) && size.width > 0 && size.height > 0 {
                        let logical = size.to_logical::<f64>(w.scale_factor().unwrap_or(1.0));
                        let _ = fs::write(
                            &window_path,
                            format!("[{},{}]", logical.width, logical.height),
                        );
                    }
                }
            });
            Ok(())
        });
    #[cfg(feature = "smoke-test")]
    let builder = builder.invoke_handler(tauri::generate_handler![
        load_records,
        write_record,
        import_photo,
        read_photo,
        backups,
        export_png,
        reveal_exports,
        test_result
    ]);
    #[cfg(not(feature = "smoke-test"))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        load_records,
        write_record,
        import_photo,
        read_photo,
        backups,
        export_png,
        reveal_exports
    ]);

    builder
        .run(tauri::generate_context!())
        .expect("无法启动拾光拼图");
}
