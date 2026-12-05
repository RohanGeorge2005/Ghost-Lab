use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};

const ALLOWED_EXTENSIONS: &[&str] = &[
    "pdf", "doc", "docx", "ppt", "pptx", "txt", "csv", "xls", "xlsx", "jpg", "jpeg", "png",
    "webp", "mp3", "mp4", "zip", "rar",
];

const MAX_FILE_SIZE_BYTES: u64 = 500 * 1024 * 1024;
const MAX_SCAN_FILES: usize = 200;
const MAX_TRAVERSAL_DEPTH: usize = 12;

#[derive(Debug, Clone, Serialize)]
pub struct ScannedFileEntry {
    pub path: String,
    pub name: String,
    pub relative_path: String,
    pub size: u64,
    pub extension: String,
    pub supported: bool,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ScanResult {
    pub files: Vec<ScannedFileEntry>,
    pub total_size: u64,
    pub skipped_count: usize,
    pub is_folder_drop: bool,
}

fn is_supported_ext(path: &Path) -> (String, bool) {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    let ok = ALLOWED_EXTENSIONS.contains(&ext.as_str());
    (ext, ok)
}

fn visit_path(
    path: &Path,
    rel_prefix: &Path,
    depth: usize,
    out: &mut Vec<ScannedFileEntry>,
    skipped: &mut usize,
) {
    if depth > MAX_TRAVERSAL_DEPTH || out.len() >= MAX_SCAN_FILES {
        *skipped += 1;
        return;
    }

    let Ok(meta) = fs::symlink_metadata(path) else {
        *skipped += 1;
        return;
    };

    // Security: never follow symlinks or Windows junctions
    if meta.file_type().is_symlink() {
        *skipped += 1;
        return;
    }

    if meta.is_dir() {
        let Ok(entries) = fs::read_dir(path) else {
            *skipped += 1;
            return;
        };
        for entry in entries.flatten() {
            let child_path = entry.path();
            let child_name = entry.file_name();
            let next_rel = rel_prefix.join(child_name);
            visit_path(&child_path, &next_rel, depth + 1, out, skipped);
        }
        return;
    }

    if !meta.is_file() {
        *skipped += 1;
        return;
    }

    let size = meta.len();
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file")
        .to_string();
    let rel_str = rel_prefix.to_string_lossy().replace('\\', "/");
    let (ext, ext_ok) = is_supported_ext(path);

    let (supported, reason) = if size == 0 {
        (false, Some("Empty file (0 bytes)".to_string()))
    } else if size > MAX_FILE_SIZE_BYTES {
        (false, Some("Exceeds 500 MB per-file limit".to_string()))
    } else if !ext_ok {
        (false, Some(format!("Unsupported extension '.{ext}'")))
    } else if File::open(path).is_err() {
        (false, Some("File is unreadable".to_string()))
    } else {
        (true, None)
    };

    out.push(ScannedFileEntry {
        path: path.to_string_lossy().to_string(),
        name,
        relative_path: rel_str,
        size,
        extension: ext,
        supported,
        reason,
    });
}

pub fn scan_paths(raw_paths: Vec<String>) -> ScanResult {
    let mut files = Vec::new();
    let mut skipped = 0usize;
    let mut is_folder_drop = false;

    for raw in raw_paths {
        let p = PathBuf::from(&raw);
        if let Ok(meta) = fs::symlink_metadata(&p) {
            if meta.file_type().is_symlink() {
                skipped += 1;
                continue;
            }
            if meta.is_dir() {
                is_folder_drop = true;
            }
            let root_name = p
                .file_name()
                .map(PathBuf::from)
                .unwrap_or_else(|| PathBuf::from("item"));
            visit_path(&p, &root_name, 0, &mut files, &mut skipped);
        } else {
            skipped += 1;
        }
    }

    let total_size = files.iter().filter(|f| f.supported).map(|f| f.size).sum();
    ScanResult {
        files,
        total_size,
        skipped_count: skipped,
        is_folder_drop,
    }
}

pub fn compute_file_sha256(path: &str) -> Result<String, String> {
    let p = Path::new(path);
    let meta = fs::symlink_metadata(p).map_err(|e| format!("Cannot inspect file: {e}"))?;
    if meta.file_type().is_symlink() || !meta.is_file() {
        return Err("Invalid file target".to_string());
    }
    let mut file = File::open(p).map_err(|e| format!("Cannot open file: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buf).map_err(|e| format!("Read error: {e}"))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(format!("{:x}", hasher.finalize()))
}

pub fn read_file_chunk(path: &str, offset: u64, length: usize) -> Result<Vec<u8>, String> {
    let p = Path::new(path);
    let meta = fs::symlink_metadata(p).map_err(|e| format!("Cannot inspect file: {e}"))?;
    if meta.file_type().is_symlink() || !meta.is_file() {
        return Err("Invalid file target".to_string());
    }
    let mut file = File::open(p).map_err(|e| format!("Cannot open file: {e}"))?;
    file.seek(SeekFrom::Start(offset))
        .map_err(|e| format!("Seek error: {e}"))?;
    let mut buf = vec![0u8; length];
    let n = file.read(&mut buf).map_err(|e| format!("Read error: {e}"))?;
    buf.truncate(n);
    Ok(buf)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir(name: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("ghostdrop_test_{name}_{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn scans_folders_preserving_relative_paths_and_filtering_extensions() {
        let root = temp_dir("scan");
        let sub = root.join("docs");
        fs::create_dir_all(&sub).unwrap();
        fs::write(sub.join("notes.txt"), b"hello ghostdrop").unwrap();
        fs::write(root.join("bad.exe"), b"MZ").unwrap();

        let res = scan_paths(vec![root.to_string_lossy().to_string()]);
        assert!(res.is_folder_drop);
        assert_eq!(res.files.len(), 2);

        let txt = res.files.iter().find(|f| f.name == "notes.txt").unwrap();
        assert!(txt.supported);
        assert!(txt.relative_path.ends_with("docs/notes.txt"));

        let exe = res.files.iter().find(|f| f.name == "bad.exe").unwrap();
        assert!(!exe.supported);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn computes_sha256_and_reads_chunks() {
        let root = temp_dir("hash");
        let file_path = root.join("sample.txt");
        fs::write(&file_path, b"ghostlab").unwrap();

        let hash = compute_file_sha256(file_path.to_str().unwrap()).unwrap();
        assert_eq!(hash.len(), 64);

        let chunk = read_file_chunk(file_path.to_str().unwrap(), 5, 3).unwrap();
        assert_eq!(&chunk, b"lab");

        let _ = fs::remove_dir_all(&root);
    }
}
