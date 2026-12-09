use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::net::{TcpStream, ToSocketAddrs};
use std::path::PathBuf;
use std::process::Command;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};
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
    pub dns_ms: Option<u64>,
    pub tcp_ms: Option<u64>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessResourceMetrics {
    pub rss_bytes: u64,
    pub cpu_percent: f32,
    pub process_count: usize,
    pub sampled_at: String,
}

fn utc_now_iso() -> String {
    let duration = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or(Duration::ZERO);
    let total_secs = duration.as_secs();
    let millis = duration.subsec_millis();

    let days = (total_secs / 86_400) as i64;
    let secs_of_day = total_secs % 86_400;
    let hour = secs_of_day / 3_600;
    let minute = (secs_of_day % 3_600) / 60;
    let second = secs_of_day % 60;

    // Howard Hinnant's civil_from_days algorithm (days since 1970-01-01)
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + if m <= 2 { 1 } else { 0 };

    format!("{year:04}-{m:02}-{d:02}T{hour:02}:{minute:02}:{second:02}.{millis:03}Z")
}

fn metrics_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app_data_dir: {err}"))?;
    fs::create_dir_all(&dir).map_err(|err| format!("Failed to create app_data_dir: {err}"))?;
    Ok(dir.join("metrics.jsonl"))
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
    let checked_at = utc_now_iso();
    let parsed = match url.parse::<tauri::Url>() {
        Ok(u) => u,
        Err(err) => {
            return HealthCheckResult {
                reachable: false,
                checked_at,
                latency_ms: None,
                dns_ms: None,
                tcp_ms: None,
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
                dns_ms: None,
                tcp_ms: None,
                error: Some("Missing host".to_string()),
            };
        }
    };

    let port = parsed.port_or_known_default().unwrap_or(80);
    let dns_started = Instant::now();
    let addr = match (host, port).to_socket_addrs().ok().and_then(|mut it| it.next()) {
        Some(a) => a,
        None => {
            return HealthCheckResult {
                reachable: false,
                checked_at,
                latency_ms: None,
                dns_ms: Some(dns_started.elapsed().as_millis() as u64),
                tcp_ms: None,
                error: Some("DNS resolution failed".to_string()),
            };
        }
    };
    let dns_ms = dns_started.elapsed().as_millis() as u64;

    let tcp_started = Instant::now();
    match TcpStream::connect_timeout(&addr, Duration::from_secs(4)) {
        Ok(_) => {
            let tcp_ms = tcp_started.elapsed().as_millis() as u64;
            HealthCheckResult {
                reachable: true,
                checked_at,
                latency_ms: Some(dns_ms + tcp_ms),
                dns_ms: Some(dns_ms),
                tcp_ms: Some(tcp_ms),
                error: None,
            }
        }
        Err(err) => HealthCheckResult {
            reachable: false,
            checked_at,
            latency_ms: None,
            dns_ms: Some(dns_ms),
            tcp_ms: None,
            error: Some(err.to_string()),
        },
    }
}

#[tauri::command]
fn collect_system_metrics() -> Result<Option<ProcessResourceMetrics>, String> {
    let mut sys = System::new();
    sys.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::nothing().with_memory().with_cpu(),
    );

    let root_pid = Pid::from_u32(std::process::id());
    let mut tree_pids: HashSet<Pid> = HashSet::from([root_pid]);
    let mut expanded = true;
    while expanded {
        expanded = false;
        for (pid, process) in sys.processes() {
            if let Some(parent_pid) = process.parent() {
                if tree_pids.contains(&parent_pid) && tree_pids.insert(*pid) {
                    expanded = true;
                }
            }
        }
    }

    let mut rss_bytes: u64 = 0;
    let mut cpu_percent: f32 = 0.0;
    let mut process_count: usize = 0;
    for pid in &tree_pids {
        if let Some(process) = sys.process(*pid) {
            rss_bytes = rss_bytes.saturating_add(process.memory());
            cpu_percent += process.cpu_usage();
            process_count += 1;
        }
    }

    Ok(Some(ProcessResourceMetrics {
        rss_bytes,
        cpu_percent,
        process_count,
        sampled_at: utc_now_iso(),
    }))
}

#[tauri::command]
fn load_metrics_jsonl(app: AppHandle) -> Result<String, String> {
    let path = metrics_file_path(&app)?;
    if !path.exists() {
        return Ok(String::new());
    }
    fs::read_to_string(&path).map_err(|err| format!("Failed to read metrics.jsonl: {err}"))
}

#[tauri::command]
fn append_metrics_jsonl(app: AppHandle, content: String) -> Result<(), String> {
    if content.is_empty() {
        return Ok(());
    }
    let path = metrics_file_path(&app)?;
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|err| format!("Failed to open metrics.jsonl: {err}"))?;
    file.write_all(content.as_bytes())
        .map_err(|err| format!("Failed to append metrics.jsonl: {err}"))
}

#[tauri::command]
fn compact_metrics_jsonl(app: AppHandle, content: String) -> Result<(), String> {
    let path = metrics_file_path(&app)?;
    fs::write(&path, content).map_err(|err| format!("Failed to compact metrics.jsonl: {err}"))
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
            collect_system_metrics,
            load_metrics_jsonl,
            append_metrics_jsonl,
            compact_metrics_jsonl,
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
