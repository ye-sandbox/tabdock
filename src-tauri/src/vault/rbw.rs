use std::process::{Command, Stdio};

use super::VaultItemSummary;

pub(super) fn is_unlocked() -> bool {
    Command::new("rbw")
        .arg("unlocked")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

pub(super) fn unlock() -> Result<(), String> {
    let status = Command::new("rbw")
        .arg("unlock")
        .status()
        .map_err(|err| format!("Failed to run rbw unlock: {err}"))?;
    if !status.success() {
        return Err("rbw unlock failed".to_string());
    }
    Ok(())
}

pub(super) fn lock() {
    let _ = Command::new("rbw").arg("lock").status();
}

pub(super) fn search(query: &str) -> Result<Vec<VaultItemSummary>, String> {
    let output = Command::new("rbw")
        .args(["list", "--fields", "id,name,user"])
        .output()
        .map_err(|err| format!("Failed to run rbw list: {err}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }

    let needle = query.to_lowercase();
    let stdout = String::from_utf8_lossy(&output.stdout);
    Ok(stdout
        .lines()
        .filter_map(|line| {
            let mut parts = line.split('\t');
            let id = parts.next()?.trim().to_string();
            let name = parts.next()?.trim().to_string();
            let user = parts
                .next()
                .map(|u| u.trim().to_string())
                .filter(|u| !u.is_empty());
            if !needle.is_empty()
                && !name.to_lowercase().contains(&needle)
                && !user
                    .as_ref()
                    .map(|u| u.to_lowercase().contains(&needle))
                    .unwrap_or(false)
            {
                return None;
            }
            Some(VaultItemSummary {
                id,
                name,
                username: user,
                uris: Vec::new(),
                has_totp: true,
            })
        })
        .collect())
}

pub(super) fn get_totp(item_id: &str) -> Result<String, String> {
    let output = Command::new("rbw")
        .args(["code", item_id])
        .output()
        .map_err(|err| format!("Failed to run rbw code: {err}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

pub(super) fn get_credentials(item_id: &str) -> Result<(Option<String>, String), String> {
    let output = Command::new("rbw")
        .args(["get", "--full", item_id])
        .output()
        .map_err(|err| format!("Failed to run rbw get: {err}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let text = String::from_utf8_lossy(&output.stdout);
    let mut lines = text.lines();
    let password = lines
        .next()
        .map(|s| s.to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Selected rbw item has no password".to_string())?;
    let username = lines.find_map(|line| {
        line.strip_prefix("Username:")
            .map(|val| val.trim().to_string())
    });
    Ok((username, password))
}
