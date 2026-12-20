# TabDock

Unified single-tab workspace hub for self-hosted services and web apps, combining OneTab-style link/group organization with AutoIDLE-style live and hibernated panels.

Status: `v0.1.0` — Phase 1 MV3 Browser Extension and Phase 2 Tauri v2 Desktop Shell implemented (Rust/Cargo build pending local Rust toolchain verification).

## Features

- **MV3 Browser Extension (Chrome & Firefox):** Built with Svelte 5 (Runes), TypeScript, Tailwind CSS v4, and WXT. Organizes services into reorderable groups, opens them in a single workspace tab, keeps pinned services live while hibernating idle ones, strips `X-Frame-Options` / `CSP frame-ancestors` via `declarativeNetRequest`, captures tabs/windows from the popup, and supports workspace JSON import/export.
- **Tauri v2 Desktop Shell:** Reuses `src/core/` and `src/ui/` with native child WebViews (`TauriSurfaceHostAdapter`), `sysinfo` process resource telemetry, and a Rust-side Bitwarden (`bw` / `rbw`) CLI vault bridge with non-overlapping `VaultPanel` autofill and TOTP copy.
- **Observability & Productivity:** Service health checks with bounded latency history, JSONL metrics/telemetry persistence, `Ctrl+K` command palette, and English / `pt-BR` localization.

See [`docs/vision.md`](docs/vision.md) for the product specification, [`docs/architecture.md`](docs/architecture.md) for the Phase 1 → Phase 2 architecture, [`docs/adr/decisions.md`](docs/adr/decisions.md) for architectural decisions, [`CHANGELOG.md`](CHANGELOG.md) for release notes, and [`.agent/TASK.md`](.agent/TASK.md) for the roadmap. Broader personal command hub evolution is documented in [`docs/helm-blueprint.md`](docs/helm-blueprint.md).

## Architecture

```text
src/
  core/                # Domain models, WorkspaceStore (.svelte.ts), i18n, metrics, and ports
  ui/                  # Runtime-agnostic Svelte 5 workspace & popup UI (non-overlapping stage)
  adapters/extension/  # MV3 adapter (chrome.storage, declarativeNetRequest, chrome.tabs)
  adapters/tauri/      # Tauri v2 adapter (IPC, native WebView host, vault, sysinfo metrics)
entrypoints/           # WXT MV3 entrypoints (background, popup, workspace)
tauri/                 # Vite frontend entrypoint for the Tauri v2 shell
src-tauri/             # Rust backend (WebView management, health checks, metrics, bw/rbw vault)
```

## Development

```bash
pnpm install

# Browser extension (MV3)
pnpm run dev                  # Chrome MV3 dev server with HMR
pnpm run dev:firefox          # Firefox MV3 dev server
pnpm run build                # Production Chrome MV3 bundle (.output/)
pnpm run build:firefox        # Production Firefox MV3 bundle (.output/)

# Tauri v2 desktop shell
pnpm run dev:tauri-frontend   # Frontend dev server for Tauri
pnpm run build:tauri-frontend # Production frontend bundle (dist-tauri/)
pnpm run tauri:dev            # Run desktop app (requires Rust toolchain)
pnpm run tauri:build          # Build desktop app (requires Rust toolchain)

# Quality gates
pnpm test                     # Vitest unit & component tests
pnpm run check                # svelte-check --fail-on-warnings + tsc --noEmit
pnpm run lint                 # prettier --check . && eslint .
```

## License

Licensed under the [AGPL-3.0-only](LICENSE) license.
