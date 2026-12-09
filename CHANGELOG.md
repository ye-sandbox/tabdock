# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-09

### Added

- Phase 1 cross-browser MV3 extension (WXT, Svelte 5, TypeScript, Tailwind CSS v4) with OneTab-style service groups, live/hibernated iframe surfaces, idle auto-sleep, and JSON workspace import/export.
- MV3 `declarativeNetRequest` frame-unblocking rules, origin permission handling, and OneTab-style window/tab capture from the popup and settings panel.
- Service health checks with bounded latency history, telemetry/metrics JSONL persistence, and a `Ctrl+K` command palette.
- Phase 2 Tauri v2 desktop shell with native child WebViews (`TauriSurfaceHostAdapter`), `sysinfo` process metrics, and a Bitwarden (`bw`/`rbw`) CLI vault bridge with non-overlapping `VaultPanel`.
- Tablyn design system UI for workspace and popup views with English and `pt-BR` localization.

### Changed

- Segregated hexagonal domain ports (`WorkspaceAdapters`), decomposed `TabDockStore` helpers, consolidated shared UI primitives, and modularized Tauri Rust backend commands.
