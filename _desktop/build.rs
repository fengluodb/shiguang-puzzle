use std::process::Command;

fn main() {
    for name in [
        "scripts/prepare.cjs",
        "bridge.js",
        "desktop.js",
        "album.js",
        "album.css",
        "studio-mac.js",
        "calm.js",
        "scripts/space.cjs",
        "scripts/steady.js",
        "scripts/still.cjs",
        "scripts/tabletop.js",
        "spaces.js",
        "props.js",
        "spaces.css",
        "trays.js",
        "windowlight.js",
        "finder.js",
        "windowlight.css",
        "scripts/touch.js",
        "workspace.js",
        "workspace.css",
        "reference.js",
        "scripts/workspace.cjs",
        "scripts/bench.js",
        "arrange.js",
        "calm.css",
        "mixer.js",
        "scripts/calm.cjs",
        "scripts/soundtrack.js",
        "scripts/rect.cjs",
        "scripts/integrate.cjs",
        "desktop.css",
        "scripts/adapt.cjs",
        "icons/icon.png",
        "src",
        "tauri.conf.json",
    ] {
        println!("cargo:rerun-if-changed={name}");
    }
    let status = Command::new("node")
        .arg("scripts/prepare.cjs")
        .status()
        .expect("需要安装 Node.js");
    assert!(status.success(), "无法准备离线资源");
    tauri_build::build();
}
