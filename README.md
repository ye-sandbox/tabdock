# TabDock

Unified single-tab workspace hub for self-hosted services and web apps, combining OneTab-style link/group organization with AutoIDLE-style live and hibernated panels.

Status: Pre-MVP (Phase 1 Browser Extension bootstrap).

## Vision & Roadmap

- **Phase 1 (Current) — MV3 Browser Extension:** Svelte 5 + TypeScript + Tailwind CSS v4 via WXT (Chrome & Firefox). Organizes services into groups, opens them inside a single workspace tab, keeps pinned services live while hibernating idle ones, strips `X-Frame-Options` / `CSP frame-ancestors` via `declarativeNetRequest`, and leverages the browser's native Bitwarden extension.
- **Phase 2 (Planned) — Tauri v2 Desktop + Bitwarden CLI:** Reuses `src/core/` and `src/ui/` inside a Tauri v2 shell (`WebviewBuilder` multi-webview with isolated `data_directory` / `data_store_identifier` sessions) plus Rust-side `bw` / `rbw` CLI integration for credential & TOTP autofill across Windows, Linux, and macOS.

See [`docs/vision.md`](docs/vision.md) for the product specification, [`docs/architecture.md`](docs/architecture.md) for the Phase 1 → Phase 2 migration design, [`docs/adr/decisions.md`](docs/adr/decisions.md) for architectural decisions, and [`.agent/TASK.md`](.agent/TASK.md) for the roadmap.

## Architecture

```text
src/
  core/                # Domain models, WorkspaceStore (.svelte.ts), and adapter ports
  ui/                  # Runtime-agnostic Svelte 5 workspace components (non-overlapping stage layout)
  adapters/extension/  # Browser implementation (chrome.storage, declarativeNetRequest, chrome.tabs)
entrypoints/           # WXT MV3 entrypoints (background, popup, workspace)
```

## Development

```bash
pnpm install
pnpm run dev           # Chrome MV3 dev server with HMR
pnpm run dev:firefox   # Firefox MV3 dev server
pnpm test              # Vitest unit & component tests
pnpm run check         # svelte-check + tsc --noEmit
pnpm run lint          # prettier --check + eslint
pnpm run build         # Production MV3 bundle (.output/)
```
