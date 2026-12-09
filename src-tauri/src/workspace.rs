use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager};

fn workspace_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app_data_dir: {err}"))?;
    fs::create_dir_all(&dir).map_err(|err| format!("Failed to create app_data_dir: {err}"))?;
    Ok(dir.join("workspace.json"))
}

#[tauri::command]
pub fn load_workspace(app: AppHandle) -> Result<Option<serde_json::Value>, String> {
    let path = workspace_file_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let content =
        fs::read_to_string(&path).map_err(|err| format!("Failed to read workspace: {err}"))?;
    let value: serde_json::Value =
        serde_json::from_str(&content).map_err(|err| format!("Invalid workspace JSON: {err}"))?;
    Ok(Some(value))
}

#[tauri::command]
pub fn save_workspace(app: AppHandle, snapshot: serde_json::Value) -> Result<(), String> {
    let path = workspace_file_path(&app)?;
    let content = serde_json::to_string_pretty(&snapshot)
        .map_err(|err| format!("Failed to serialize workspace: {err}"))?;
    fs::write(&path, content).map_err(|err| format!("Failed to write workspace: {err}"))
}

#[tauri::command]
pub fn focus_main_window(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_window("main") {
        window
            .set_focus()
            .map_err(|err| format!("Failed to focus main window: {err}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    let parsed: tauri::Url = url.parse().map_err(|err| format!("Invalid URL: {err}"))?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("Only http and https URLs are allowed".to_string());
    }

    #[cfg(target_os = "linux")]
    let status = Command::new("xdg-open").arg(parsed.as_str()).status();
    #[cfg(target_os = "macos")]
    let status = Command::new("open").arg(parsed.as_str()).status();
    #[cfg(target_os = "windows")]
    let status = Command::new("cmd")
        .args(["/C", "start", "", parsed.as_str()])
        .status();

    status
        .map_err(|err| format!("Failed to launch browser: {err}"))
        .and_then(|s| {
            if s.success() {
                Ok(())
            } else {
                Err("Browser command failed".to_string())
            }
        })
}
