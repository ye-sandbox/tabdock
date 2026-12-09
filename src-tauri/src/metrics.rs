use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};
use tauri::{AppHandle, Manager};

use crate::utc_now_iso;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessResourceMetrics {
    pub rss_bytes: u64,
    pub cpu_percent: f32,
    pub process_count: usize,
    pub sampled_at: String,
}

fn metrics_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app_data_dir: {err}"))?;
    fs::create_dir_all(&dir).map_err(|err| format!("Failed to create app_data_dir: {err}"))?;
    Ok(dir.join("metrics.jsonl"))
}

#[tauri::command]
pub fn collect_system_metrics() -> Result<Option<ProcessResourceMetrics>, String> {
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
pub fn load_metrics_jsonl(app: AppHandle) -> Result<String, String> {
    let path = metrics_file_path(&app)?;
    if !path.exists() {
        return Ok(String::new());
    }
    fs::read_to_string(&path).map_err(|err| format!("Failed to read metrics.jsonl: {err}"))
}

#[tauri::command]
pub fn append_metrics_jsonl(app: AppHandle, content: String) -> Result<(), String> {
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
pub fn compact_metrics_jsonl(app: AppHandle, content: String) -> Result<(), String> {
    let path = metrics_file_path(&app)?;
    fs::write(&path, content).map_err(|err| format!("Failed to compact metrics.jsonl: {err}"))
}
