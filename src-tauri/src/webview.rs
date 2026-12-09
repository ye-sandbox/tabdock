use serde::{Deserialize, Serialize};
#[cfg(not(target_os = "macos"))]
use std::fs;
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, Webview, WebviewBuilder, WebviewUrl};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SurfaceBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

pub(crate) fn service_webview_label(service_id: &str) -> String {
    let sanitized: String = service_id
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '-'
            }
        })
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

fn position_and_show_webview(webview: &Webview, bounds: &SurfaceBounds) -> Result<(), String> {
    webview
        .set_position(LogicalPosition::new(bounds.x, bounds.y))
        .map_err(|err| format!("Failed to position webview: {err}"))?;
    webview
        .set_size(LogicalSize::new(bounds.width, bounds.height))
        .map_err(|err| format!("Failed to resize webview: {err}"))?;
    webview
        .show()
        .map_err(|err| format!("Failed to show webview: {err}"))
}

#[tauri::command]
pub fn open_service_webview(
    app: AppHandle,
    service_id: String,
    url: String,
    bounds: SurfaceBounds,
) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    if let Some(existing) = app.get_webview(&label) {
        return position_and_show_webview(&existing, &bounds);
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
pub fn focus_service_webview(
    app: AppHandle,
    service_id: String,
    bounds: SurfaceBounds,
) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    if let Some(webview) = app.get_webview(&label) {
        position_and_show_webview(&webview, &bounds)?;
    }
    Ok(())
}

#[tauri::command]
pub fn hide_service_webview(app: AppHandle, service_id: String) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    if let Some(webview) = app.get_webview(&label) {
        webview
            .hide()
            .map_err(|err| format!("Failed to hide webview: {err}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn close_service_webview(app: AppHandle, service_id: String) -> Result<(), String> {
    let label = service_webview_label(&service_id);
    if let Some(webview) = app.get_webview(&label) {
        webview
            .close()
            .map_err(|err| format!("Failed to close webview: {err}"))?;
    }
    Ok(())
}
