//! Local-path policy for workspace directories.
//!
//! The check is pure string matching: it must never touch the filesystem,
//! so rejecting a network path cannot itself trigger SMB authentication or
//! a network wait. Only drives rooted at an explicit drive letter pass
//! (after stripping an extended-length local prefix); UNC paths, device
//! namespace paths and relative paths are refused before any `is_dir`,
//! `bd` spawn or registry lookup that could reach the network.

use crate::bridge::{BridgeError, BridgeErrorCode};

/// Strips an extended-length local prefix (`\\?\` verbatim or `\??\` NT
/// namespace) regardless of separator style, so `//?/C:/repo` counts too.
/// Anything else — including `\\.\` device paths and `\\?\UNC\...` —
/// is returned unchanged and fails the drive check below.
fn strip_extended_prefix(path: &str) -> &str {
    let bytes = path.as_bytes();
    let is_sep = |byte: u8| byte == b'\\' || byte == b'/';
    if bytes.len() < 4 {
        return path;
    }
    let verbatim = is_sep(bytes[0]) && is_sep(bytes[1]) && bytes[2] == b'?' && is_sep(bytes[3]);
    let namespace = is_sep(bytes[0]) && bytes[1] == b'?' && bytes[2] == b'?' && is_sep(bytes[3]);
    if verbatim || namespace {
        &path[4..]
    } else {
        path
    }
}

/// Whether `path` names a directory on a local drive, by string shape alone.
pub fn is_local_path(path: &str) -> bool {
    let body = strip_extended_prefix(path).as_bytes();
    body.len() >= 3
        && body[0].is_ascii_alphabetic()
        && body[1] == b':'
        && (body[2] == b'\\' || body[2] == b'/')
}

/// Rejects non-local workspace paths before anything touches the filesystem.
pub fn ensure_local(path: &str) -> Result<(), BridgeError> {
    if is_local_path(path) {
        Ok(())
    } else {
        Err(BridgeError::new(
            BridgeErrorCode::WsUnsupportedPath,
            format!("workspace path is not a local directory: {path}"),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn local_drive_paths_pass() {
        for path in [r"C:\Users\steven\repo", "D:/repo two", r"\\?\C:\repo"] {
            assert!(is_local_path(path), "expected local: {path}");
        }
        assert!(is_local_path("//?/D:/repo"), "forward-slash prefix");
    }

    #[test]
    fn network_device_and_relative_paths_fail_without_touching_the_filesystem() {
        for path in [
            r"\\server\share\repo",
            "//server/share/repo",
            r"\\?\UNC\server\share\repo",
            r"\\.\C:\repo",
            r"repo\relative",
            "C:repo",
            r"\repo",
        ] {
            assert!(!is_local_path(path), "expected non-local: {path}");
            let error = ensure_local(path).expect_err("non-local path is refused");
            assert_eq!(error.code, BridgeErrorCode::WsUnsupportedPath);
        }
    }
}
