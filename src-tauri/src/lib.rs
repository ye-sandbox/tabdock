use std::time::{Duration, SystemTime, UNIX_EPOCH};

mod health;
mod metrics;
mod vault;
mod webview;
mod workspace;

pub(crate) fn utc_now_iso() -> String {
    let duration = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or(Duration::ZERO);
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(vault::VaultState::default())
        .invoke_handler(tauri::generate_handler![
            workspace::load_workspace,
            workspace::save_workspace,
            workspace::focus_main_window,
            workspace::open_external_url,
            health::check_service_health,
            metrics::collect_system_metrics,
            metrics::load_metrics_jsonl,
            metrics::append_metrics_jsonl,
            metrics::compact_metrics_jsonl,
            webview::open_service_webview,
            webview::focus_service_webview,
            webview::hide_service_webview,
            webview::close_service_webview,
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
