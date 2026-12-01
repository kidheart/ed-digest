use chrono::Local;
use once_cell::sync::Lazy;
use parking_lot::Mutex;
use regex::Regex;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;

static REDACT: Lazy<Vec<Regex>> = Lazy::new(|| {
    vec![
        Regex::new(r"(?i)(bearer\s+)[a-z0-9._\-]+").unwrap(),
        Regex::new(r"(?i)(sk-[a-z0-9\-_]{8,})").unwrap(),
        Regex::new(r#"(?i)(api[_-]?key["'\s:=]+)([^\s,"']+)"#).unwrap(),
        Regex::new(r#"(?i)(edToken|aiApiKey|localApiToken)(["'\s:=]+)([^\s,"']+)"#).unwrap(),
    ]
});

pub struct AppLogger {
    dir: PathBuf,
    lock: Mutex<()>,
}

impl AppLogger {
    pub fn init(base_dir: PathBuf) -> Self {
        let dir = base_dir.join("logs");
        let _ = fs::create_dir_all(&dir);
        Self {
            dir,
            lock: Mutex::new(()),
        }
    }

    fn redact(message: &str) -> String {
        let mut out = message.to_string();
        for re in REDACT.iter() {
            out = re.replace_all(&out, "$1***").to_string();
        }
        out
    }

    pub fn write(&self, level: &str, scope: &str, message: &str) {
        let _guard = self.lock.lock();
        let day = Local::now().format("%Y-%m-%d");
        let path = self.dir.join(format!("{day}.log"));
        if let Ok(meta) = fs::metadata(&path) {
            if meta.len() > 2 * 1024 * 1024 {
                let _ = fs::rename(&path, self.dir.join(format!("{day}.1.log")));
            }
        }
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&path) {
            let line = format!(
                "{} [{}] [{}] {}\n",
                Local::now().format("%Y-%m-%d %H:%M:%S"),
                level,
                scope,
                Self::redact(message)
            );
            let _ = file.write_all(line.as_bytes());
        }
        // prune old logs (keep ~7)
        if let Ok(entries) = fs::read_dir(&self.dir) {
            let mut files: Vec<_> = entries.flatten().map(|e| e.path()).filter(|p| p.extension().and_then(|e| e.to_str()) == Some("log")).collect();
            files.sort();
            while files.len() > 14 {
                let old = files.remove(0);
                let _ = fs::remove_file(old);
            }
        }
    }

    pub fn info(&self, scope: &str, message: &str) {
        self.write("INFO", scope, message);
    }

    pub fn error(&self, scope: &str, message: &str) {
        self.write("ERROR", scope, message);
    }

    pub fn dir(&self) -> &PathBuf {
        &self.dir
    }
}
