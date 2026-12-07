use serde::{Deserialize, Serialize};
use std::io::Write;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

use crate::service_webview_label;

pub struct VaultState {
    // INVARIANT: BW_SESSION is kept strictly in process memory and never persisted or sent to frontend IPC.
    bw_session: Mutex<Option<String>>,
}

impl Default for VaultState {
    fn default() -> Self {
        Self {
            bw_session: Mutex::new(None),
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

fn write_bw_session(state: &State<'_, VaultState>, value: Option<String>) -> Result<(), String> {
    let mut guard = state
        .bw_session
        .lock()
        .map_err(|_| "Vault state lock poisoned".to_string())?;
    *guard = value;
    Ok(())
}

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

#[tauri::command]
pub fn vault_status(state: State<'_, VaultState>) -> Result<VaultStatus, String> {
    match detect_provider() {
        VaultProvider::Rbw => {
            let unlocked = Command::new("rbw")
                .arg("unlocked")
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
                .map(|s| s.success())
                .unwrap_or(false);
            Ok(VaultStatus {
                provider: VaultProvider::Rbw,
                status: if unlocked {
                    VaultLockStatus::Unlocked
                } else {
                    VaultLockStatus::Locked
                },
                message: None,
            })
        }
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
    match detect_provider() {
        VaultProvider::Rbw => {
            let status = Command::new("rbw")
                .arg("unlock")
                .status()
                .map_err(|err| format!("Failed to run rbw unlock: {err}"))?;
            if !status.success() {
                return Err("rbw unlock failed".to_string());
            }
            vault_status(state)
        }
        VaultProvider::Bw => {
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
    match detect_provider() {
        VaultProvider::Rbw => {
            let _ = Command::new("rbw").arg("lock").status();
            Ok(VaultStatus {
                provider: VaultProvider::Rbw,
                status: VaultLockStatus::Locked,
                message: None,
            })
        }
        VaultProvider::Bw => {
            let _ = Command::new("bw").arg("lock").status();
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
    let effective_query = if !query.trim().is_empty() {
        query.trim().to_string()
    } else if let Some(hint) = url_hint {
        hint.parse::<tauri::Url>()
            .ok()
            .and_then(|u| u.host_str().map(str::to_string))
            .unwrap_or_default()
    } else {
        String::new()
    };

    match detect_provider() {
        VaultProvider::Bw => {
            let session = read_bw_session(&state)?
                .ok_or_else(|| "Bitwarden vault is locked".to_string())?;
            let mut cmd = Command::new("bw");
            cmd.args(["list", "items"]);
            if !effective_query.is_empty() {
                cmd.args(["--search", &effective_query]);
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
        VaultProvider::Rbw => {
            let output = Command::new("rbw")
                .args(["list", "--fields", "id,name,user"])
                .output()
                .map_err(|err| format!("Failed to run rbw list: {err}"))?;
            if !output.status.success() {
                return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
            }

            let needle = effective_query.to_lowercase();
            let stdout = String::from_utf8_lossy(&output.stdout);
            Ok(stdout
                .lines()
                .filter_map(|line| {
                    let mut parts = line.split('\t');
                    let id = parts.next()?.trim().to_string();
                    let name = parts.next()?.trim().to_string();
                    let user = parts.next().map(|u| u.trim().to_string()).filter(|u| !u.is_empty());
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
        VaultProvider::None => Err("No Bitwarden CLI (bw or rbw) found on PATH".to_string()),
    }
}

#[tauri::command]
pub fn vault_copy_totp(
    state: State<'_, VaultState>,
    item_id: String,
) -> Result<VaultTotpResult, String> {
    let code = match detect_provider() {
        VaultProvider::Bw => {
            let session = read_bw_session(&state)?
                .ok_or_else(|| "Bitwarden vault is locked".to_string())?;
            let output = Command::new("bw")
                .args(["get", "totp", &item_id])
                .env("BW_SESSION", session)
                .output()
                .map_err(|err| format!("Failed to run bw get totp: {err}"))?;
            if !output.status.success() {
                return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
            }
            String::from_utf8_lossy(&output.stdout).trim().to_string()
        }
        VaultProvider::Rbw => {
            let output = Command::new("rbw")
                .args(["code", &item_id])
                .output()
                .map_err(|err| format!("Failed to run rbw code: {err}"))?;
            if !output.status.success() {
                return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
            }
            String::from_utf8_lossy(&output.stdout).trim().to_string()
        }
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
    match detect_provider() {
        VaultProvider::Bw => {
            let session = read_bw_session(state)?
                .ok_or_else(|| "Bitwarden vault is locked".to_string())?;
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
        VaultProvider::Rbw => {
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

    let script = format!(
        r#"(function() {{
  const username = {user_json};
  const password = {pass_json};
  const setNativeValue = (el, val) => {{
    if (!el) return;
    const proto = Object.getPrototypeOf(el);
    const desc = Object.getOwnPropertyDescriptor(proto, 'value');
    if (desc && desc.set) desc.set.call(el, val);
    else el.value = val;
    el.dispatchEvent(new Event('input', {{ bubbles: true }}));
    el.dispatchEvent(new Event('change', {{ bubbles: true }}));
  }};
  const passInput = document.querySelector('input[type="password"]:not([disabled])');
  if (passInput) setNativeValue(passInput, password);
  if (username) {{
    const userInput = document.querySelector(
      'input[type="email"]:not([disabled]), input[name*="user" i]:not([disabled]), input[name*="email" i]:not([disabled]), input[type="text"]:not([disabled])'
    );
    if (userInput) setNativeValue(userInput, username);
  }}
}})();"#,
    );

    webview
        .eval(&script)
        .map_err(|err| format!("Failed to inject credentials into WebView: {err}"))
}
