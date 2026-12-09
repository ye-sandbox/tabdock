use serde::{Deserialize, Serialize};
use std::io::Write;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

use crate::webview::service_webview_label;

mod bw;
mod rbw;

const AUTOFILL_SCRIPT: &str = include_str!("autofill.js");

pub struct VaultState {
    // INVARIANT: BW_SESSION is kept strictly in process memory and never persisted or sent to frontend IPC.
    bw_session: Mutex<Option<String>>,
    // INVARIANT: Cached provider avoids spawning `--version` probes on every IPC call once detected.
    provider: Mutex<Option<VaultProvider>>,
}

impl Default for VaultState {
    fn default() -> Self {
        Self {
            bw_session: Mutex::new(None),
            provider: Mutex::new(None),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum VaultProvider {
    Bw,
    Rbw,
    None,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum VaultLockStatus {
    Unavailable,
    Locked,
    Unlocked,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultStatus {
    pub provider: VaultProvider,
    pub status: VaultLockStatus,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultItemSummary {
    pub id: String,
    pub name: String,
    pub username: Option<String>,
    pub uris: Vec<String>,
    pub has_totp: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultTotpResult {
    pub copied: bool,
    pub expires_in_seconds: Option<u64>,
}

fn command_exists(bin: &str) -> bool {
    Command::new(bin)
        .arg("--version")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

fn detect_provider() -> VaultProvider {
    if command_exists("rbw") {
        VaultProvider::Rbw
    } else if command_exists("bw") {
        VaultProvider::Bw
    } else {
        VaultProvider::None
    }
}

fn resolve_provider(state: &State<'_, VaultState>) -> Result<VaultProvider, String> {
    let mut guard = state
        .provider
        .lock()
        .map_err(|_| "Vault provider lock poisoned".to_string())?;
    if let Some(provider) = *guard {
        if provider != VaultProvider::None {
            return Ok(provider);
        }
    }
    let detected = detect_provider();
    *guard = Some(detected);
    Ok(detected)
}

fn copy_to_clipboard(secret: &str) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    let candidates: &[(&str, &[&str])] = &[
        ("wl-copy", &[]),
        ("xclip", &["-selection", "clipboard"]),
        ("xsel", &["--clipboard", "--input"]),
    ];
    #[cfg(target_os = "macos")]
    let candidates: &[(&str, &[&str])] = &[("pbcopy", &[])];
    #[cfg(target_os = "windows")]
    let candidates: &[(&str, &[&str])] = &[("clip", &[])];

    for (bin, args) in candidates {
        let Ok(mut child) = Command::new(bin)
            .args(*args)
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
        else {
            continue;
        };

        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(secret.as_bytes());
        }
        if let Ok(status) = child.wait() {
            if status.success() {
                return Ok(());
            }
        }
    }

    Err("No clipboard utility succeeded (install wl-copy, xclip, or xsel on Linux)".to_string())
}

fn read_bw_session(state: &State<'_, VaultState>) -> Result<Option<String>, String> {
    state
        .bw_session
        .lock()
        .map(|guard| guard.clone())
        .map_err(|_| "Vault state lock poisoned".to_string())
}

fn require_bw_session(state: &State<'_, VaultState>) -> Result<String, String> {
    read_bw_session(state)?.ok_or_else(|| "Bitwarden vault is locked".to_string())
}

fn write_bw_session(state: &State<'_, VaultState>, value: Option<String>) -> Result<(), String> {
    let mut guard = state
        .bw_session
        .lock()
        .map_err(|_| "Vault state lock poisoned".to_string())?;
    *guard = value;
    Ok(())
}

fn effective_search_query(query: &str, url_hint: Option<&str>) -> String {
    if !query.trim().is_empty() {
        return query.trim().to_string();
    }
    if let Some(hint) = url_hint {
        return hint
            .parse::<tauri::Url>()
            .ok()
            .and_then(|u| u.host_str().map(str::to_string))
            .unwrap_or_default();
    }
    String::new()
}

#[tauri::command]
pub fn vault_status(state: State<'_, VaultState>) -> Result<VaultStatus, String> {
    match resolve_provider(&state)? {
        VaultProvider::Rbw => Ok(VaultStatus {
            provider: VaultProvider::Rbw,
            status: if rbw::is_unlocked() {
                VaultLockStatus::Unlocked
            } else {
                VaultLockStatus::Locked
            },
            message: None,
        }),
        VaultProvider::Bw => {
            let has_session = read_bw_session(&state)?.is_some();
            Ok(VaultStatus {
                provider: VaultProvider::Bw,
                status: if has_session {
                    VaultLockStatus::Unlocked
                } else {
                    VaultLockStatus::Locked
                },
                message: None,
            })
        }
        VaultProvider::None => Ok(VaultStatus {
            provider: VaultProvider::None,
            status: VaultLockStatus::Unavailable,
            message: Some("Install Bitwarden CLI (bw) or rbw to enable vault autofill".to_string()),
        }),
    }
}

#[tauri::command]
pub fn vault_unlock(state: State<'_, VaultState>, password: String) -> Result<VaultStatus, String> {
    match resolve_provider(&state)? {
        VaultProvider::Rbw => {
            rbw::unlock()?;
            vault_status(state)
        }
        VaultProvider::Bw => {
            let session = bw::unlock(&password)?;
            write_bw_session(&state, Some(session))?;
            Ok(VaultStatus {
                provider: VaultProvider::Bw,
                status: VaultLockStatus::Unlocked,
                message: None,
            })
        }
        VaultProvider::None => Err("No Bitwarden CLI (bw or rbw) found on PATH".to_string()),
    }
}

#[tauri::command]
pub fn vault_lock(state: State<'_, VaultState>) -> Result<VaultStatus, String> {
    write_bw_session(&state, None)?;
    match resolve_provider(&state)? {
        VaultProvider::Rbw => {
            rbw::lock();
            Ok(VaultStatus {
                provider: VaultProvider::Rbw,
                status: VaultLockStatus::Locked,
                message: None,
            })
        }
        VaultProvider::Bw => {
            bw::lock();
            Ok(VaultStatus {
                provider: VaultProvider::Bw,
                status: VaultLockStatus::Locked,
                message: None,
            })
        }
        VaultProvider::None => Ok(VaultStatus {
            provider: VaultProvider::None,
            status: VaultLockStatus::Unavailable,
            message: None,
        }),
    }
}

#[tauri::command]
pub fn vault_search(
    state: State<'_, VaultState>,
    query: String,
    url_hint: Option<String>,
) -> Result<Vec<VaultItemSummary>, String> {
    let effective_query = effective_search_query(&query, url_hint.as_deref());
    match resolve_provider(&state)? {
        VaultProvider::Bw => {
            let session = require_bw_session(&state)?;
            bw::search(&session, &effective_query)
        }
        VaultProvider::Rbw => rbw::search(&effective_query),
        VaultProvider::None => Err("No Bitwarden CLI (bw or rbw) found on PATH".to_string()),
    }
}

#[tauri::command]
pub fn vault_copy_totp(
    state: State<'_, VaultState>,
    item_id: String,
) -> Result<VaultTotpResult, String> {
    let code = match resolve_provider(&state)? {
        VaultProvider::Bw => {
            let session = require_bw_session(&state)?;
            bw::get_totp(&session, &item_id)?
        }
        VaultProvider::Rbw => rbw::get_totp(&item_id)?,
        VaultProvider::None => return Err("No Bitwarden CLI (bw or rbw) found on PATH".to_string()),
    };

    if code.is_empty() {
        return Err("No TOTP code available for this item".to_string());
    }

    copy_to_clipboard(&code)?;
    Ok(VaultTotpResult {
        copied: true,
        expires_in_seconds: Some(30),
    })
}

fn fetch_credentials(
    state: &State<'_, VaultState>,
    item_id: &str,
) -> Result<(Option<String>, String), String> {
    match resolve_provider(state)? {
        VaultProvider::Bw => {
            let session = require_bw_session(state)?;
            bw::get_credentials(&session, item_id)
        }
        VaultProvider::Rbw => rbw::get_credentials(item_id),
        VaultProvider::None => Err("No Bitwarden CLI (bw or rbw) found on PATH".to_string()),
    }
}

#[tauri::command]
pub fn vault_autofill_service(
    app: AppHandle,
    state: State<'_, VaultState>,
    service_id: String,
    item_id: String,
) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    let webview = app
        .get_webview(&label)
        .ok_or_else(|| "Active service WebView is not open".to_string())?;

    let (username, password) = fetch_credentials(&state, &item_id)?;
    let user_json = serde_json::to_string(&username.unwrap_or_default())
        .map_err(|err| format!("Failed to encode username: {err}"))?;
    let pass_json = serde_json::to_string(&password)
        .map_err(|err| format!("Failed to encode password: {err}"))?;

    let fn_expr = AUTOFILL_SCRIPT.trim().trim_end_matches(';');
    let script = format!("{fn_expr}({user_json}, {pass_json});");

    webview
        .eval(&script)
        .map_err(|err| format!("Failed to inject credentials into WebView: {err}"))
}
