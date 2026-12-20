---
author_type: human
author: Architecture Team
reviewed_by: Human Lead
date: 2026-12-02
status: accepted
type: architectural-decision-log
---

# Architectural Decisions Log

> **Progressive Disclosure:** Historical and cumulative decisions live here so AI agents do not load them into working context on every interaction.
> Active runtime contracts stay in [`.agent/NOTES.md`](../../.agent/NOTES.md).

---

## How to Record Architectural Decisions

1. When a substantive design decision or trade-off is approved, append it here chronologically.
2. Maintain decisions compact and falsifiable using the canonical schema below.
3. If an extraordinary architectural decision requires a massive specification or complex C4 diagrams, create an attachment at `docs/adr/ADR-XXX-<name>.md` and link it directly from the entry here.
4. In `.agent/NOTES.md`, maintain only **Active Contracts** and link to this file for background rationale.

---

## Cumulative Decisions

### [2026-12-02] Two-Phase Delivery: MV3 Browser Extension First, Tauri v2 Desktop Second

- **Context:** The user operates multiple self-hosted web UIs and web apps across Windows and Linux today (with planned migration to macOS) and wants a unified single-tab workspace combining OneTab-style tab/link grouping with AutoIDLE-style live/hibernated panels and Bitwarden support.
- **Decision:** Build Phase 1 as a cross-browser Manifest V3 extension (Chrome/Chromium + Firefox via WXT) to get immediate Windows/Linux/macOS portability, low build friction, and native Bitwarden browser extension usage. Design domain state and runtime boundaries so Phase 2 can wrap the same Svelte 5 UI and core domain inside a Tauri v2 desktop shell (native `WebviewBuilder` multi-webview or local Rust proxy + `bw`/`rbw` CLI Bitwarden autofill).
- **Alternatives Considered:** Building Tauri v2 multi-webview directly on day 1 (higher initial complexity across WebView2, WebKitGTK, and macOS WKWebView `data_store_identifier`, plus no browser Bitwarden extension); building a plain web app + reverse proxy (requires Traefik/Caddy edits per service and breaks external URLs).
- **Consequences:** Phase 1 ships fast inside the browser; services with strict `SameSite=Strict` cookies or OAuth frame blocks must fall back to "Open in native browser tab" until Phase 2 Tauri desktop or optional proxy support.

### [2026-12-02] Frontend Stack: Svelte 5 (Forced Runes) + TypeScript Strict + Tailwind v4 + WXT

- **Context:** User requested Svelte 5 + TypeScript. Organization standards (`stack-decisions`, `svelte-dev`) require Svelte `>= 5.29` with forced runes mode, strict TypeScript, Tailwind CSS v4, `pnpm`, `bits-ui`, `@lucide/svelte`, Vitest, ESLint, and Prettier.
- **Decision:** Standardize on WXT (`wxt` + `@wxt-dev/module-svelte`) with Vite, Svelte 5 (`runes: true` enforced in `svelte.config.js`), Tailwind CSS v4 (`@tailwindcss/vite`), `bits-ui`, `@lucide/svelte`, and Vitest + `@testing-library/svelte`.
- **Alternatives Considered:** Plain Vite + manual `manifest.json` or `@crxjs/vite-plugin` (harder multi-browser MV3 builds for Chrome + Firefox); SvelteKit (unnecessary SSR/router overhead inside extension entrypoints and Tauri static shell).
- **Consequences:** Single toolchain targets Chrome MV3, Firefox MV3, and later a static Vite frontend bundle for Tauri v2.

### [2026-12-02] Hexagonal Adapter Separation & Non-Overlapping Surface Layout

- **Context:** Tauri v2 native child WebViews sit in OS native layers and cannot appear beneath HTML/CSS overlays (`z-index`), whereas browser `<iframe>` surfaces can. Extension APIs (`chrome.storage`, `declarativeNetRequest`, `chrome.tabs`) also do not exist in Tauri.
- **Decision:** Isolate runtime capabilities behind explicit TypeScript ports in `src/core/ports.ts` (`StorageAdapter`, `SurfaceHostAdapter`, `FramePolicyAdapter`, `TabCaptureAdapter`). Enforce a non-overlapping layout invariant in UI components: dialogs, settings panels, and add/edit forms either live inside the sidebar or replace the active surface area rather than floating over the embedded viewport.
- **Alternatives Considered:** Coupling Svelte components directly to `chrome.*` APIs and floating modal overlays over `<iframe>`s (would force UI/state rewrites when porting to Tauri).
- **Consequences:** `src/core/` and `src/ui/` remain 100% runtime-agnostic and portable to Tauri v2 with zero layout redesign.

### [2026-12-20] Spin Out Personal Command Hub Evolution as New Repository: `helm`

- **Context:** The user wants to evolve TabDock's single-tab workspace concept beyond a browser/service dock into a broader personal command hub covering a Homepage/dashboard view, Uptime Kuma monitoring, TabDock live/hibernated surfaces, local AI token consumption, recurring subscriptions/costs, and Hermes assistant integration. Product and layout inspiration draws from **[Glance](https://github.com/glanceapp/glance)** (fast, multi-page, flexible column sizes, composable/custom widgets, strong themeability, declarative config) and PC Hub (top-level domain navigation and AI token usage dashboard).
- **Decision:** Keep this repository (`tabdock`) intact as the MV3 browser extension / companion tab-capture tool, and spin out the modular desktop hub as a **new repository named `helm`** (planned at `~/github/ye-sandbox/helm`), targeting **Tauri v2** as the primary runtime. Preserve the hexagonal adapter boundary, the non-overlapping native WebView viewport invariant, and Rust-only secret handling. Start external integrations (`HermesAdapter`, and `UptimeKumaAdapter` until configured) behind mock/fallback implementations. See [`docs/helm-blueprint.md`](../helm-blueprint.md) for the full handoff specification.
- **Alternatives Considered:** Expanding `tabdock` directly into a multi-domain super-app (couples MV3 extension constraints with desktop-only capabilities like local AI log parsing, `sysinfo` telemetry, and native WebViews).
- **Consequences:** `tabdock` stays focused and lightweight; `helm` is free to adopt a Glance-inspired composable multi-page widget architecture and Tauri-first capabilities from day one while reusing `src-tauri/` and core contracts from `tabdock`.
