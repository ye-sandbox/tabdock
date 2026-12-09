# Prompt 2 — Add & Edit Service Stage (`ServiceForm.svelte`)

Refactor `src/ui/components/ServiceForm.svelte` (handling both `stageMode === 'add-service'` and `stageMode === 'edit-service'`) using Tablyn tactile OKLCH surfaces, styled controls, and Svelte 5 runes.

## Screen & Navigation

- **Screen Name:** Add / Edit Service
- **Stage Modes:** `'add-service'` and `'edit-service'` (triggered from Sidebar `+`, empty stage CTA, slim service strip `Edit`, service row `Edit`, or Command Palette)
- **User Goal:** Register a new self-hosted web UI or edit an existing service's URL, group, launch mode, pin/hibernation policy, and operational notes.
- **Entities:** `ServiceItem`, `ServiceGroup`, `CreateServiceInput`, `UpdateServiceInput`, `OpenMode` (`'embed' | 'tab'`).

## Main Regions & Actions

1. **Centered Stage Panel (`max-w-xl`, scrollable container on `--canvas`):**
   - Header displaying mode-aware title (`Add Service` or `Edit {editingService.name}`), concise subtitle explaining HTTP/HTTPS embed vs. external tab behavior, and a top-right `Back to Stage` button (`aria-label="Cancel and return to stage"`).
2. **Form Card (`bg-surface`, `--radius-card`, `--card-shadow`):**
   - **Name** (`required`, text input, placeholder `Grafana`).
   - **URL** (`required`, URL input, placeholder `https://grafana.lan/` — normalized by `normalizeServiceUrl` on submit; surface validation error clearly if protocol is invalid).
   - **Group & Open Mode (2-column grid on `sm:`+, stacked on narrow viewports):**
     - Group selector (`bits-ui` Select or `controls.css`-styled `<select>`) listing `store.groups`.
     - Open Mode segmented control / radio group (`Embedded Stage` vs. `Browser Tab`) with concise inline hint explaining when `Browser Tab` helps (`SameSite=Strict` cookies / OAuth redirects in Extension mode).
   - **Pin & Keep Live Row:** Elevated inner card (`--radius-button` matching nested-radii math) with `bits-ui` Switch or `controls.css` `.switch` binding `pinned` (`sleepPolicy: 'never'` when pinned, `'idle'` when unpinned).
   - **Notes:** Multi-line `<textarea>` (optional operational hints, e.g., LAN port or SSO notes).
   - **Action Footer:** `Cancel` (`store.setStageMode('surface')`) and primary tactile submit button (`Add Service` / `Save Changes`, disabled with busy state while `saving`).

## States to Support

- **Create vs. Edit Hydration:** Populates defaults for `'add-service'` and syncs fields from `editingService` for `'edit-service'` without mutating props or triggering infinite `$effect` loops.
- **Validation & Error State:** Inline `role="alert"` banner using Tablyn `--danger-soft` / `--danger` tokens when `addService()` / `updateService()` throws (e.g., empty name, unsupported URL scheme).
- **Submitting State:** Disables submit button and prevents duplicate submissions while `saving` is true.
- **No Groups Edge Case:** Gracefully falls back when `store.groups` is empty instead of rendering a broken select.

## Responsive & Accessibility Requirements

- Explicit `<label for>` bindings, `aria-invalid` + `aria-describedby` on validation error, and integer spacing steps (`p-6`, `gap-4`, `space-y-4`).
- Keep `ServiceForm.svelte` under 200 LOC; isolate helper sub-blocks via `{#snippet}`.

## Carry-Forward Context

- **Shell & Stage:** Collapsible left sidebar (`--sidebar`) + non-overlapping main stage (`--canvas`); `ServiceForm` replaces the stage viewport.
- **Tokens & Controls:** Tablyn OKLCH tokens + `controls.css` (`layer(base)`) + `bits-ui` primitives; nested corner radii (`--radius-card` outer, `--radius-button` inner).
- **Existing Screens:** `WorkspaceApp.svelte`, `Sidebar*`, `SurfaceStage.svelte` (with slim service strip), `ServiceForm.svelte`.
- **Shared State:** `store.stageMode`, `store.editingService`, `store.groups`, `store.addService()`, `store.updateService()`.
- **Stable Decisions:** Svelte 5 runes, `<= 250` LOC/file, zero raw hex/Tailwind palette classes, zero floating overlays over WebViews.

## Change Boundary

- **Adds / Updates:** Refactors `src/ui/components/ServiceForm.svelte` and updates form tests in `tests/`.
- **Must Not Change:** `CreateServiceInput` / `UpdateServiceInput` contracts, `normalizeServiceUrl` rules, or Sidebar/SurfaceStage layout.
