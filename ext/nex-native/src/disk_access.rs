//! Full Disk Access on macOS. Without it, macOS asks "Nex would like to
//! access data from other apps" each time a program in a terminal reads
//! another app's container (`~/Library/Containers`). Nothing asks for Full
//! Disk Access itself: a process either has it or is refused, so the way to
//! tell is to read a folder only it may read, TCC's own.

use std::io::ErrorKind;
use std::path::PathBuf;

/// The folder to read: null off macOS.
pub fn probe_dir() -> Option<PathBuf> {
    if !cfg!(target_os = "macos") {
        return None;
    }
    Some(PathBuf::from(std::env::var_os("HOME")?).join("Library/Application Support/com.apple.TCC"))
}

/// Whether this process has Full Disk Access: null off macOS, or when the
/// folder can't be read for another reason.
pub fn granted() -> Option<bool> {
    match std::fs::read_dir(probe_dir()?) {
        Ok(_) => Some(true),
        Err(e) if e.kind() == ErrorKind::PermissionDenied => Some(false),
        Err(_) => None,
    }
}
