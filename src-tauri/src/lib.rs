use serde::{Deserialize, Serialize};
use std::fs;
use std::net::{TcpStream, ToSocketAddrs};
use std::path::PathBuf;
use std::process::Command;
use std::time::{Duration, Instant};
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, WebviewBuilder, WebviewUrl};

mod vault;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SurfaceBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthCheckResult {
    pub reachable: bool,
    pub checked_at: String,
    pub latency_ms: Option<u64>,
    pub error: Option<String>,
}

fn workspace_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app_data_dir: {err}"))?;
    fs::create_dir_all(&dir).map_err(|err| format!("Failed to create app_data_dir: {err}"))?;
    Ok(dir.join("workspace.json"))
}

pub(crate) fn service_webview_label(service_id: &str) -> String {
    let sanitized: String = service_id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .collect();
    format!("svc-{sanitized}")
}

#[cfg(target_os = "macos")]
fn service_store_id(service_id: &str) -> [u8; 16] {
    // INVARIANT: Deterministic 16-byte identifier per serviceId so WKWebView isolates cookies/storage across restarts.
    let mut bytes = [0u8; 16];
    for (idx, b) in service_id.as_bytes().iter().enumerate() {
        bytes[idx % 16] ^= *b;
    }
    bytes
}

#[tauri::command]
fn load_workspace(app: AppHandle) -> Result<Option<serde_json::Value>, String> {
    let path = workspace_file_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(&path).map_err(|err| format!("Failed to read workspace: {err}"))?;
    let value: serde_json::Value =
        serde_json::from_str(&content).map_err(|err| format!("Invalid workspace JSON: {err}"))?;
    Ok(Some(value))
}

#[tauri::command]
fn save_workspace(app: AppHandle, snapshot: serde_json::Value) -> Result<(), String> {
    let path = workspace_file_path(&app)?;
    let content =
        serde_json::to_string_pretty(&snapshot).map_err(|err| format!("Failed to serialize workspace: {err}"))?;
    fs::write(&path, content).map_err(|err| format!("Failed to write workspace: {err}"))
}

#[tauri::command]
fn focus_main_window(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_window("main") {
        window
            .set_focus()
            .map_err(|err| format!("Failed to focus main window: {err}"))?;
    }
    Ok(())
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let parsed: tauri::Url = url.parse().map_err(|err| format!("Invalid URL: {err}"))?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("Only http and https URLs are allowed".to_string());
    }

    #[cfg(target_os = "linux")]
    let status = Command::new("xdg-open").arg(parsed.as_str()).status();
    #[cfg(target_os = "macos")]
    let status = Command::new("open").arg(parsed.as_str()).status();
    #[cfg(target_os = "windows")]
    let status = Command::new("cmd").args(["/C", "start", "", parsed.as_str()]).status();

    status
        .map_err(|err| format!("Failed to launch browser: {err}"))
        .and_then(|s| if s.success() { Ok(()) } else { Err("Browser command failed".to_string()) })
}

#[tauri::command]
fn check_service_health(url: String) -> HealthCheckResult {
    let checked_at = "now".to_string();
    let parsed = match url.parse::<tauri::Url>() {
        Ok(u) => u,
        Err(err) => {
            return HealthCheckResult {
                reachable: false,
                checked_at,
                latency_ms: None,
                error: Some(format!("Invalid URL: {err}")),
            };
        }
    };

    let host = match parsed.host_str() {
        Some(h) => h,
        None => {
            return HealthCheckResult {
                reachable: false,
                checked_at,
                latency_ms: None,
                error: Some("Missing host".to_string()),
            };
        }
    };

    let port = parsed.port_or_known_default().unwrap_or(80);
    let addr = match (host, port).to_socket_addrs().ok().and_then(|mut it| it.next()) {
        Some(a) => a,
        None => {
            return HealthCheckResult {
                reachable: false,
                checked_at,
                latency_ms: None,
                error: Some("DNS resolution failed".to_string()),
            };
        }
    };

    let started = Instant::now();
    match TcpStream::connect_timeout(&addr, Duration::from_secs(4)) {
        Ok(_) => HealthCheckResult {
            reachable: true,
            checked_at,
            latency_ms: Some(started.elapsed().as_millis() as u64),
            error: None,
        },
        Err(err) => HealthCheckResult {
            reachable: false,
            checked_at,
            latency_ms: None,
            error: Some(err.to_string()),
        },
    }
}

#[tauri::command]
fn open_service_webview(
    app: AppHandle,
    service_id: String,
    url: String,
    bounds: SurfaceBounds,
) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    if let Some(existing) = app.get_webview(&label) {
        existing
            .set_position(LogicalPosition::new(bounds.x, bounds.y))
            .map_err(|err| format!("Failed to position webview: {err}"))?;
        existing
            .set_size(LogicalSize::new(bounds.width, bounds.height))
            .map_err(|err| format!("Failed to resize webview: {err}"))?;
        existing
            .show()
            .map_err(|err| format!("Failed to show webview: {err}"))?;
        return Ok(());
    }

    let window = app
        .get_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;
    let parsed: tauri::Url = url.parse().map_err(|err| format!("Invalid URL: {err}"))?;
    let mut builder = WebviewBuilder::new(&label, WebviewUrl::External(parsed));

    #[cfg(not(target_os = "macos"))]
    {
        let profile_dir = app
            .path()
            .app_data_dir()
            .map_err(|err| format!("Failed to resolve app_data_dir: {err}"))?
            .join("profiles")
            .join(&label);
        fs::create_dir_all(&profile_dir)
            .map_err(|err| format!("Failed to create profile dir: {err}"))?;
        builder = builder.data_directory(profile_dir);
    }

    #[cfg(target_os = "macos")]
    {
        builder = builder.data_store_identifier(service_store_id(&service_id));
    }

    window
        .add_child(
            builder,
            LogicalPosition::new(bounds.x, bounds.y),
            LogicalSize::new(bounds.width, bounds.height),
        )
        .map_err(|err| format!("Failed to create child webview: {err}"))?;

    Ok(())
}

#[tauri::command]
fn focus_service_webview(
    app: AppHandle,
    service_id: String,
    bounds: SurfaceBounds,
) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    if let Some(webview) = app.get_webview(&label) {
        webview
            .set_position(LogicalPosition::new(bounds.x, bounds.y))
            .map_err(|err| format!("Failed to position webview: {err}"))?;
        webview
            .set_size(LogicalSize::new(bounds.width, bounds.height))
            .map_err(|err| format!("Failed to resize webview: {err}"))?;
        webview
            .show()
            .map_err(|err| format!("Failed to show webview: {err}"))?;
    }
    Ok(())
}

#[tauri::command]
fn hide_service_webview(app: AppHandle, service_id: String) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    if let Some(webview) = app.get_webview(&label) {
        webview
            .hide()
            .map_err(|err| format!("Failed to hide webview: {err}"))?;
    }
    Ok(())
}

#[tauri::command]
fn close_service_webview(app: AppHandle, service_id: String) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    if let Some(webview) = app.get_webview(&label) {
        webview
            .close()
            .map_err(|err| format!("Failed to close webview: {err}"))?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(vault::VaultState::default())
        .invoke_handler(tauri::generate_handler![
            load_workspace,
            save_workspace,
            focus_main_window,
            open_external_url,
            check_service_health,
            open_service_webview,
            focus_service_webview,
            hide_service_webview,
            close_service_webview,
            vault::vault_status,
            vault::vault_unlock,
            vault::vault_lock,
            vault::vault_search,
            vault::vault_copy_totp,
            vault::vault_autofill_service,
        ])
        .run(tauri::generate_context!())
        .expect("error while running TabDock Tauri application");
}
