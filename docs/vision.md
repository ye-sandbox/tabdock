# TabDock — Product Vision & Feature Specification

TabDock combines the tab/link organization of **OneTab** with the persistent multi-panel workspace and resource control of **AutoIDLE**, tailored for developers and homelab operators running multiple self-hosted UIs and web tools.

---

## 1. Core Problem

Managing 10–30 self-hosted dashboards (Portainer, Grafana, Home Assistant, qBittorrent, Proxmox, Traefik, Forgejo, etc.) alongside daily web tools creates three recurring issues:

1. **Tab sprawl:** Dozens of open browser tabs make navigation slow and clutter the browser window.
2. **Cold reloads vs. RAM waste:** Closing tabs forces repeated logins and reloads; leaving every tab open consumes gigabytes of RAM.
3. **Security & frame restrictions:** Simple HTML dashboards using `<iframe>` break on `X-Frame-Options`, `Content-Security-Policy: frame-ancestors`, `SameSite` cookies, or mixed HTTP/HTTPS contexts.

---

## 2. Product Pillars

### A. Single-Tab Unified Workspace (Phase 1 — Browser Extension)

- Open and switch between all registered services inside **one dedicated browser tab** (`workspace.html`).
- Group services by domain or workflow (`Homelab`, `Monitoring`, `Dev`, `Web & Tools`) with quick filtering and collapsible groups.
- Capture any open browser tab (or all open tabs in a window, OneTab-style) directly into a TabDock group via the extension popup.

### B. Pinned Live vs. Hibernated Surfaces (AutoIDLE-Inspired)

Every `embed` service runs under one of two lifecycle states:

| State                                       | Lifecycle Behavior                                                                                                            | Ideal For                                                         |
| :------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
| **Pinned (`sleepPolicy: 'never'`)**         | Stays mounted in memory (hidden container when inactive) so state, scroll position, WebSockets, and live logs remain intact.  | Monitoring dashboards, chat/queues, active admin consoles.        |
| **Sleeping / Idle (`sleepPolicy: 'idle'`)** | Unmounts when put to sleep (manually or via idle timer) to free memory while keeping metadata and URL ready for 1-click wake. | Rarely checked settings panels, one-off utilities, reference UIs. |

- **Bulk Action ("Sleep Idle"):** Immediately unmounts all non-pinned services while leaving pinned panels untouched.
- **Planned Idle Timer (`[01.2]`):** Automatically puts unpinned surfaces to sleep after a configurable inactivity window.

### C. Explicit Fallback for Strict Auth (`openMode: 'tab'`)

Some services enforce `SameSite=Strict` cookies or OAuth/SSO anti-framing flows (e.g., Authelia/Authentik redirects) that cannot complete inside a cross-origin `<iframe>`.

- Any service can be configured with `openMode: 'tab'`, or opened via the toolbar **Open Tab** button at any time.
- Phase 2 (Tauri v2 desktop) eliminates iframe and `SameSite` restrictions entirely by running each panel inside a native top-level WebView.

---

## 3. Two-Phase Evolution

### Phase 1: Cross-Browser MV3 Extension (Current)

- **Platforms:** Identical behavior across Windows, Linux, and macOS in Chromium-based browsers (Chrome, Brave, Edge) and Firefox MV3.
- **Unblocking:** Scoped `declarativeNetRequest` rules strip `X-Frame-Options` and `Content-Security-Policy` headers only for `sub_frame` requests targeting registered service origins.
- **Bitwarden Integration:** Relies on the official Bitwarden browser extension already installed in the user's browser (inline menu, popup copy/fill).

### Phase 2: Tauri v2 Desktop App + Bitwarden CLI (`[03.1]`–`[03.2]`)

When isolated sessions, true per-service memory hibernation, or 100% compatibility with strict auth panels are needed:

- **Multi-Webview Shell:** Reuse `src/core/` and `src/ui/` inside Tauri v2 (`WebviewBuilder` + `window.add_child`), turning each service into a native top-level WebView rather than an `<iframe>`.
- **Per-Service Cookie/Session Isolation:**
  - Windows (WebView2) & Linux (WebKitGTK): dedicated `data_directory` per service/profile.
  - macOS 14+ (WKWebView): dedicated 16-byte `data_store_identifier` per service/profile.
- **Bitwarden / Vaultwarden Integration:**
  - Rust backend connects to official Bitwarden CLI (`bw`) or Rust client (`rbw`), holding `BW_SESSION` strictly in backend memory (never in frontend storage) and auto-locking on idle.
  - Shortcut (`Ctrl+Shift+L`) or toolbar lock button queries items matching the active WebView URL, injects credentials via `webview.eval(...)` into login inputs, and copies TOTP 2FA codes to clipboard.
