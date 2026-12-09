# Prompt 6 — Desktop Vault Credentials Stage (`VaultPanel.svelte`)

Refactor `src/ui/components/VaultPanel.svelte` (`stageMode === 'vault'`, Tauri Desktop only when `adapters.vault` is provided) and decompose it under `src/ui/components/vault/` so every component stays `<= 250` LOC (fixing the current 312-LOC file and fractional spacing violations).

## Screen & Navigation

- **Screen Name:** Vault Credentials (Bitwarden / `rbw` CLI)
- **Stage Mode:** `'vault'` (available only when `Boolean(adapters.vault)`)
- **User Goal:** Unlock the local Bitwarden (`bw`) or `rbw` CLI vault, find credentials matching the active service, copy TOTP codes, or autofill credentials directly into the active embedded Tauri WebView.
- **Entities:** `VaultAdapter`, `VaultStatus` (`provider: 'bw' | 'rbw' | 'none'`, `status: 'unavailable' | 'locked' | 'unlocked'`), `VaultItemSummary` (`id, name, username?, uris, hasTotp`), `VaultTotpResult` (`copied, expiresInSeconds?`).

## Main Regions & Actions (Decompose into `VaultPanel.svelte` + `VaultUnlockForm.svelte` + `VaultItemList.svelte`)

1. **Header (`VaultPanel.svelte`):**
   - Title (`Vault Credentials` + `KeyRound` icon), metadata strip showing Provider (`bw` / `rbw`), Lock Status badge (`unlocked` / `locked` / `unavailable`), and Active Target Service (if any).
   - Actions: `Lock Vault` (when `unlocked`, calls `vault.lock()` and clears `items` from memory) and `Back to Stage` (`store.setStageMode('surface')`).
2. **State-Driven Body:**
   - **Loading (`loading === true`):** Skeleton loader while querying `vault.getStatus()`.
   - **Unavailable (`status.status === 'unavailable'`):** Informational card showing `status.message` or default setup guidance for installing `bw` or `rbw` CLI.
   - **Locked (`status.status === 'locked'`, `VaultUnlockForm.svelte`):**
     - Clear security invariant note: master session key (`BW_SESSION`) stays strictly in Rust backend memory and is never persisted to frontend storage.
     - Password input (`type="password"`, `autocomplete="current-password"`, cleared immediately after `vault.unlock(password)`) rendered ONLY when `status.provider === 'bw'`; `rbw` shows a single `Unlock Vault` button.
   - **Unlocked (`status.status === 'unlocked'`, `VaultItemList.svelte`):**
     - Search bar pre-seeded from `activeService.url` hostname (or `activeService.name`) with `Search` submit button (`vault.search(query, activeService?.url)`).
     - Credential list cards (`bg-surface`, `--radius-card`): item name, username, primary URI, plus actions:
       - `Copy TOTP` (rendered when `item.hasTotp`, calls `vault.copyTotp(item.id)` and shows clipboard confirmation + `expiresInSeconds` in `tabular-nums` if returned).
       - `Autofill {activeService.name}` (rendered ONLY when `activeService && activeService.openMode === 'embed'`, calls `vault.autofillService(activeService.id, item.id)` and transitions back to `'surface'`).

## States to Support

- `loading`, `unavailable`, `locked` (`bw` vs `rbw`), `unlocked` with results, `unlocked` empty search result (`No matching vault entries found.`), `busy` disabled controls during IPC calls, `errorMsg` (`role="alert"` with `--danger-soft`/`--danger`), and `feedback` (`--surface-raised`/`--ink`).
- **Security & Synthetic Data Rule:** NEVER put real passwords, real tokens, or real vault entries in code, fixtures, or tests. Use clearly synthetic placeholders (`demo-user@example.test`, `https://grafana.lan/`).

## Code Hygiene Fixes Required

- Eliminate ALL fractional Tailwind classes currently in `VaultPanel.svelte` (`mt-0.5`, `py-1.5`, `px-2.5`, `size-3.5`, `top-2.5`, `gap-1.5`) — replace with integer `--spacing` steps (`mt-1`, `py-2`, `px-3`, `size-4`, `gap-2`).
- Keep every `.svelte` file `<= 250` LOC.

## Carry-Forward Context

- **Shell & Stage:** Collapsible sidebar + non-overlapping main stage (`stageMode === 'vault'`).
- **Tokens & Controls:** Tablyn OKLCH 4-tier tokens, `controls.css` inputs/buttons, integer spacing steps, `tabular-nums`.
- **Existing Screens:** `WorkspaceApp`, `Sidebar*`, `SurfaceStage` (with slim service strip), `ServiceForm`, `CommandPalette`, `SettingsPanel*`, `MetricsPanel*` (with `layerchart`), `VaultPanel*`.
- **Shared State:** `adapters.vault`, `store.activeService`, `store.setStageMode('surface')`.
- **Stable Decisions:** Svelte 5 runes, `<= 250` LOC/file, `BW_SESSION` strictly in Rust memory, zero floating overlays over WebViews.

## Change Boundary

- **Adds / Updates:** Refactors `src/ui/components/VaultPanel.svelte`, extracts `src/ui/components/vault/VaultUnlockForm.svelte` and `VaultItemList.svelte`, updates vault component tests.
- **Must Not Change:** `VaultAdapter` IPC contract in `src/core/ports.ts` or Rust `src-tauri/` vault commands.
