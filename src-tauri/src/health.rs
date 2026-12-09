use serde::{Deserialize, Serialize};
use std::net::{TcpStream, ToSocketAddrs};
use std::time::{Duration, Instant};

use crate::utc_now_iso;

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

fn failed_health_result(
    checked_at: String,
    dns_ms: Option<u64>,
    error: impl Into<String>,
) -> HealthCheckResult {
    HealthCheckResult {
        reachable: false,
        checked_at,
        latency_ms: None,
        dns_ms,
        tcp_ms: None,
        error: Some(error.into()),
    }
}

#[tauri::command]
pub fn check_service_health(url: String) -> HealthCheckResult {
    let checked_at = utc_now_iso();
    let parsed = match url.parse::<tauri::Url>() {
        Ok(u) => u,
        Err(err) => return failed_health_result(checked_at, None, format!("Invalid URL: {err}")),
    };

    let Some(host) = parsed.host_str() else {
        return failed_health_result(checked_at, None, "Missing host");
    };

    let port = parsed.port_or_known_default().unwrap_or(80);
    let dns_started = Instant::now();
    let addr = match (host, port).to_socket_addrs().ok().and_then(|mut it| it.next()) {
        Some(a) => a,
        None => {
            let dns_ms = dns_started.elapsed().as_millis() as u64;
            return failed_health_result(checked_at, Some(dns_ms), "DNS resolution failed");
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
        Err(err) => failed_health_result(checked_at, Some(dns_ms), err.to_string()),
    }
}
