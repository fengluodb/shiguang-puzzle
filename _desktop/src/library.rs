use base64::{engine::general_purpose::STANDARD, Engine};
use rusqlite::{params, Connection, DatabaseName, OptionalExtension};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{Manager, State};

type Result<T> = std::result::Result<T, String>;
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
pub struct Library {
    db: Mutex<Connection>,
    dir: PathBuf,
    pictures: PathBuf,
}
fn valid_key(key: &str) -> bool {
    key.len() == 32 && key.bytes().all(|b| b.is_ascii_hexdigit())
}
fn validate(text: &str) -> Result<()> {
    let v: serde_json::Value = serde_json::from_str(text).map_err(err)?;
    if !v["jobs"].is_object() || !v["collection"].is_object() {
        return Err("存档格式错误".into());
    }
    Ok(())
}
fn state(db: &Connection) -> Result<Option<String>> {
    db.query_row("select json from game where id=1", [], |r| r.get(0))
        .optional()
        .map_err(err)
}
fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
impl Library {
    pub fn open(dir: PathBuf, pictures: PathBuf) -> Result<Self> {
        fs::create_dir_all(&dir).map_err(err)?;
        let db = Connection::open(dir.join("library.sqlite3")).map_err(err)?;
        db.execute_batch("PRAGMA secure_delete=ON;
        CREATE TABLE IF NOT EXISTS game(id integer primary key check(id=1),json text not null);
        CREATE TABLE IF NOT EXISTS media(key text primary key,mime text not null,original blob not null,thumb blob not null);").map_err(err)?;
        let library = Self {
            db: Mutex::new(db),
            dir,
            pictures,
        };
        // Only replace yesterday's snapshot after today's copy is complete.
        let automatic = library.dir.join("auto.sqlite3");
        let due = automatic
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|time| time.elapsed().ok())
            .map(|d| d.as_secs() >= 86400)
            .unwrap_or(true);
        if due && state(&*library.lock()?)?.is_some() {
            if let Err(e) = library.snapshot("auto") {
                eprintln!("自动备份失败: {e}");
            }
        }
        Ok(library)
    }
    fn lock(&self) -> Result<std::sync::MutexGuard<'_, Connection>> {
        self.db.lock().map_err(err)
    }
    fn write(&self, text: &str, discard: &[String]) -> Result<()> {
        validate(text)?;
        let mut db = self.lock()?;
        let tx = db.transaction().map_err(err)?;
        tx.execute("insert or replace into game values(1,?1)", [text])
            .map_err(err)?;
        for key in discard {
            if !valid_key(key) || text.contains(key) {
                return Err("照片仍在使用".into());
            }
            tx.execute("delete from media where key=?1", [key])
                .map_err(err)?;
        }
        tx.commit().map_err(err)
    }
    fn put(&self, key: &str, mime: &str, original: &str, thumb: &str) -> Result<()> {
        if !valid_key(key)
            || !matches!(
                mime,
                "image/jpeg"
                    | "image/png"
                    | "image/webp"
                    | "image/heic"
                    | "image/heif"
                    | "image/avif"
                    | "image/gif"
            )
            || original.len() > 90_000_000
            || thumb.len() > 2_000_000
        {
            return Err("不支持的图片".into());
        }
        let (bytes, small) = (
            STANDARD.decode(original).map_err(err)?,
            STANDARD.decode(thumb).map_err(err)?,
        );
        if bytes.is_empty() || !small.starts_with(&[255, 216, 255]) {
            return Err("图片无效".into());
        }
        self.lock()?
            .execute(
                "insert into media values(?1,?2,?3,?4)",
                params![key, mime, bytes, small],
            )
            .map_err(err)?;
        Ok(())
    }
    fn get(&self, key: &str, small: bool) -> Result<(String, Vec<u8>)> {
        if !valid_key(key) {
            return Err("无效编号".into());
        }
        let sql = if small {
            "select 'image/jpeg',thumb from media where key=?1"
        } else {
            "select mime,original from media where key=?1"
        };
        self.lock()?
            .query_row(sql, [key], |r| Ok((r.get(0)?, r.get(1)?)))
            .map_err(err)
    }
    fn snapshot(&self, name: &str) -> Result<()> {
        let db = self.lock()?;
        let temp = self.dir.join("writing.sqlite3");
        db.backup(DatabaseName::Main, &temp, None).map_err(err)?;
        fs::rename(temp, self.dir.join(format!("{name}.sqlite3"))).map_err(err)
    }
    fn restore(&self, name: &str) -> Result<()> {
        if !matches!(name, "manual" | "auto" | "before") {
            return Err("无效备份".into());
        }
        let file = self.dir.join(format!("{name}.sqlite3"));
        let src = Connection::open_with_flags(&file, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(err)?;
        validate(&state(&src)?.ok_or("备份为空")?)?;
        let check: String = src
            .query_row("pragma quick_check", [], |r| r.get(0))
            .map_err(err)?;
        if check != "ok" {
            return Err("备份损坏".into());
        }
        src.prepare("select key,mime,original,thumb from media")
            .map_err(err)?;
        drop(src);
        if name != "before" {
            self.snapshot("before")?;
        }
        self.lock()?
            .restore(
                DatabaseName::Main,
                file,
                None::<fn(rusqlite::backup::Progress)>,
            )
            .map_err(err)
    }
}

#[tauri::command]
pub fn load_records(lib: State<Library>) -> Result<Vec<Option<String>>> {
    let db = lib.lock()?;
    Ok(vec![state(&db)?, None])
}
#[tauri::command]
pub fn write_record(
    lib: State<Library>,
    index: usize,
    value: String,
    discard: Option<Vec<String>>,
) -> Result<()> {
    if index != 0 {
        return Err("无效记录".into());
    }
    lib.write(&value, &discard.unwrap_or_default())
}
#[tauri::command]
pub fn import_photo(
    lib: State<Library>,
    key: String,
    mime: String,
    original: String,
    thumb: String,
) -> Result<()> {
    lib.put(&key, &mime, &original, &thumb)
}
#[tauri::command]
pub fn read_photo(lib: State<Library>, key: String) -> Result<String> {
    let (mime, bytes) = lib.get(&key, false)?;
    Ok(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}
pub fn asset(app: &tauri::AppHandle, path: &str) -> tauri::http::Response<Vec<u8>> {
    let response = tauri::http::Response::builder()
        .header("X-Content-Type-Options", "nosniff")
        .header("Cache-Control", "no-store");
    if let Some((kind, key)) = path.trim_start_matches('/').split_once('-') {
        if let Ok((mime, bytes)) = app.state::<Library>().get(key, kind == "thumb") {
            return response.header("Content-Type", mime).body(bytes).unwrap();
        }
    }
    response.status(404).body(Vec::new()).unwrap()
}
#[tauri::command]
pub async fn backups(lib: State<'_, Library>, action: String) -> Result<Vec<u64>> {
    match action.as_str() {
        "save" => lib.snapshot("manual")?,
        "list" => (),
        "reveal" => {
            std::process::Command::new("/usr/bin/open")
                .arg(&lib.dir)
                .spawn()
                .map_err(err)?;
        }
        other => lib.restore(other)?,
    }
    Ok(["manual", "auto", "before"]
        .iter()
        .map(|n| {
            lib.dir
                .join(format!("{n}.sqlite3"))
                .metadata()
                .and_then(|m| m.modified())
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|t| t.as_secs())
                .unwrap_or(0)
        })
        .collect())
}
fn export(dir: &Path, kind: &str, encoded: &str) -> Result<String> {
    let bytes = STANDARD.decode(encoded).map_err(err)?;
    if !bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("无效 PNG".into());
    }
    fs::create_dir_all(dir).map_err(err)?;
    for i in 0..100 {
        let name = format!(
            "拾光{}-{}-{i}.png",
            match kind {
                "wall" => "壁纸",
                "frame" => "相框画",
                _ => "纪念卡",
            },
            now()
        );
        match fs::File::create_new(dir.join(&name)) {
            Ok(mut f) => {
                f.write_all(&bytes).map_err(err)?;
                return Ok(name);
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(err(e)),
        }
    }
    Err("无法创建文件".into())
}
#[tauri::command]
pub fn export_png(lib: State<Library>, kind: String, encoded: String) -> Result<String> {
    export(&lib.pictures, &kind, &encoded)
}
#[tauri::command]
pub fn reveal_exports(lib: State<Library>) -> Result<()> {
    fs::create_dir_all(&lib.pictures).map_err(err)?;
    std::process::Command::new("/usr/bin/open")
        .arg(&lib.pictures)
        .spawn()
        .map_err(err)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn restore_media_and_saves_atomically() {
        let tmp =
            std::env::temp_dir().join(format!("shiguang-album-{}-{}", std::process::id(), now()));
        let lib = Library::open(tmp.clone(), tmp.clone()).unwrap();
        let key = "01ab".repeat(8);
        let image = "/9j/AA==";
        assert!(lib.put("../bad", "image/jpeg", image, image).is_err());
        lib.put(&key, "image/jpeg", image, image).unwrap();
        let original = format!(r#"{{"jobs":{{}},"collection":{{}},"key":"{key}"}}"#);
        lib.write(&original, &[]).unwrap();
        assert!(lib.write("{", &[]).is_err());
        assert!(lib.write(&original, std::slice::from_ref(&key)).is_err());
        lib.snapshot("manual").unwrap();
        lib.write(r#"{"jobs":{},"collection":{}}"#, &[key.clone()])
            .unwrap();
        assert!(lib.get(&key, true).is_err());
        lib.restore("manual").unwrap();
        assert_eq!(lib.get(&key, false).unwrap().1.len(), 4);
        assert_eq!(state(&*lib.lock().unwrap()).unwrap().unwrap(), original);
        assert!(lib.restore("../x").is_err());
        drop(lib);
        let lib = Library::open(tmp.clone(), tmp.clone()).unwrap();
        assert!(tmp.join("auto.sqlite3").is_file());
        assert!(export(&tmp, "wall", image).is_err());
        drop(lib);
        fs::remove_dir_all(tmp).unwrap();
    }
}
