use serde::Deserialize;
use std::io::Write;
use std::process::{Command, Stdio};

use super::VaultItemSummary;

#[derive(Debug, Deserialize)]
struct BwUri {
    uri: Option<String>,
}

#[derive(Debug, Deserialize)]
struct BwLogin {
    username: Option<String>,
    password: Option<String>,
    totp: Option<String>,
    uris: Option<Vec<BwUri>>,
}

#[derive(Debug, Deserialize)]
struct BwItem {
    id: String,
    name: String,
    login: Option<BwLogin>,
}

pub(super) fn unlock(password: &str) -> Result<String, String> {
    // INVARIANT: Pass master password via stdin so it never appears in process arguments.
    let mut child = Command::new("bw")
        .args(["unlock", "--raw"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|err| format!("Failed to launch bw unlock: {err}"))?;

    if let Some(mut stdin) = child.stdin.take() {
        stdin
            .write_all(format!("{password}\n").as_bytes())
            .map_err(|err| format!("Failed to write password to bw stdin: {err}"))?;
    }

    let output = child
        .wait_with_output()
        .map_err(|err| format!("Failed waiting for bw unlock: {err}"))?;
    if !output.status.success() {
        let err_msg = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if err_msg.is_empty() {
            "bw unlock failed".to_string()
        } else {
            err_msg
        });
    }

    let session = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if session.is_empty() {
        return Err("bw unlock returned an empty session key".to_string());
    }
    Ok(session)
}

pub(super) fn lock() {
    let _ = Command::new("bw").arg("lock").status();
}

pub(super) fn search(session: &str, query: &str) -> Result<Vec<VaultItemSummary>, String> {
    let mut cmd = Command::new("bw");
    cmd.args(["list", "items"]);
    if !query.is_empty() {
        cmd.args(["--search", query]);
    }
    let output = cmd
        .env("BW_SESSION", session)
        .output()
        .map_err(|err| format!("Failed to run bw list items: {err}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }

    let items: Vec<BwItem> = serde_json::from_slice(&output.stdout)
        .map_err(|err| format!("Failed to parse bw items JSON: {err}"))?;

    Ok(items
        .into_iter()
        .filter_map(|item| {
            let login = item.login?;
            let uris = login
                .uris
                .unwrap_or_default()
                .into_iter()
                .filter_map(|u| u.uri)
                .collect();
            Some(VaultItemSummary {
                id: item.id,
                name: item.name,
                username: login.username,
                uris,
                has_totp: login.totp.is_some(),
            })
        })
        .collect())
}

pub(super) fn get_totp(session: &str, item_id: &str) -> Result<String, String> {
    let output = Command::new("bw")
        .args(["get", "totp", item_id])
        .env("BW_SESSION", session)
        .output()
        .map_err(|err| format!("Failed to run bw get totp: {err}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

pub(super) fn get_credentials(
    session: &str,
    item_id: &str,
) -> Result<(Option<String>, String), String> {
    let output = Command::new("bw")
        .args(["get", "item", item_id])
        .env("BW_SESSION", session)
        .output()
        .map_err(|err| format!("Failed to run bw get item: {err}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let item: BwItem = serde_json::from_slice(&output.stdout)
        .map_err(|err| format!("Failed to parse bw item JSON: {err}"))?;
    let login = item
        .login
        .ok_or_else(|| "Selected vault item has no login credentials".to_string())?;
    let password = login
        .password
        .ok_or_else(|| "Selected vault item has no password".to_string())?;
    Ok((login.username, password))
}
