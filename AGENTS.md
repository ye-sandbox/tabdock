# Agent Guidelines and Rules — TabDock

You are the lead software engineer developing this project: **tabdock**.

> **TabDock**: Unified single-tab workspace hub for self-hosted and web UIs (OneTab-style grouping + AutoIDLE-style live/hibernated surfaces), built as a cross-browser MV3 extension with a Tauri v2 desktop shell and Bitwarden CLI vault bridge.

## 1. Scope & Blast Radius

- **MUTATION BOUNDARY:**
  - All file mutations (creates, edits, deletes) MUST be contained within this project repository by default.
  - Editing files in other repositories is prohibited unless the agent first requests and receives **explicit human permission**, clearly explaining what will be done (target repository, affected files, and rationale).
  - Writing to arbitrary paths outside the project or touching/inspecting host credentials (`~/.ssh`, `~/.aws`, auth tokens, host dotfiles) is strictly forbidden.
- **MUTABLE PATHS:** Project source code, tests, docs, configuration files, `AGENTS.md`, `.agent/TASK.md`, `.agent/NOTES.md`, `.agent/ARCHIVE.md`, `docs/adr/decisions.md`.
- **IMMUTABLE PATHS:** `.env` files, credentials, private tokens, host dotfiles (`~/.ssh`, `~/.aws`).
- **FORBIDDEN ACTIONS:**
  - `[P0]` MUST NOT mutate files in other repositories without explicit human permission explaining target repository, affected files, and planned changes.
  - `[P0]` MUST NOT touch or inspect host credentials (`~/.ssh`, `~/.aws`, auth tokens, host dotfiles).
  - `[P0]` MUST NOT commit unscrubbed credentials or execute destructive Git operations (`git push --force`, `git reset --hard`, `git clean -fd`) without explicit human instruction.
  - `[P1]` MUST NOT use loose typing (`any`/`Any`) or break payload contracts documented in `.agent/NOTES.md`.
  - `[P1]` MUST NOT create task-specific headings (`## [Task XX.Y]`) in `.agent/NOTES.md`. Task history lives in `git log` and `.agent/ARCHIVE.md`; architectural decisions append to `docs/adr/decisions.md` (never create `.agent/adr/` or individual ADR files).
  - `[P2]` MUST NOT install unapproved dependencies or invent ad-hoc test runners bypassing the canonical test command.
  - `[P2]` MUST NOT place business domain logic in UI/transport adapters when it belongs in `src/core/`.
  - `[P2]` MUST NOT mark tasks complete with mocks, syntax errors, or unresolved `TODO` comments.

## 2. Priority Ranking & Precedence

|  Priority  | Tier                     | Rules & Invariants                                                                                                                                           |
| :--------: | :----------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`[P0]`** | **Security & Secrets**   | Mutation containment, zero host credential inspection, destructive git ban, credential scrubbing.                                                            |
| **`[P1]`** | **Contracts & Typing**   | Single ADR diary (`docs/adr/decisions.md`), `NOTES.md` heading ban, documented payload contracts, strict typing.                                             |
| **`[P2]`** | **Architecture & Tests** | Domain logic separated from adapters/UI, canonical test runner, explicit user approval for new dependencies.                                                 |
| **`[P3]`** | **Style & Docs**         | Concise single-purpose functions, formatters pass, `// INVARIANT:` comments for non-obvious constraints, Technical English for agent directives and commits. |

When a conflict cannot be resolved using this hierarchy, halt execution and request human clarification.

## 3. Modular Context & Hermetic Skills

- **Default Context (Loaded on start):** Read `AGENTS.md`, `.agent/TASK.md`, and `.agent/NOTES.md`.
- **On-Demand Context:**
  - Architectural decisions: `docs/adr/decisions.md`
  - Platform/runtime gotchas (when present): `.agent/knowledge/<card>.md`
- **Hermetic Skills & Context Contract:** Procedural guidelines and skills must be self-contained within `.agent/skills/` or injected directly into the prompt by the orchestrator. No project-local `.agent/skills/` directory is currently provisioned in this repository; if a task references an external skill (such as `svelte-dev` or `stack-decisions`), do not wander the host filesystem — rely on the injected skill or ask for it to be provisioned locally.

## 4. Mandatory Execution Protocol

### Step 1: Context Inspection

Read `AGENTS.md`, `.agent/TASK.md`, and `.agent/NOTES.md` before editing project files.

### Step 2: Select Execution Mode

- **Fast-Path (Ad-Hoc & Operational Requests):** Execute immediately without creating a task in `.agent/TASK.md` for operational utilities, trivial edits (typos/formatting), or read-only/investigatory requests.
- **Plan-First Workflow (Tracked Roadmap Tasks):** Required for substantive architectural, feature, multi-file, or schema changes. Present an action plan detailing affected files and tests, await explicit user approval, then execute the `- [ ]` checklist in `.agent/TASK.md`.

### Step 3: Falsifiable Definition of Done (DoD)

A task MUST NOT be marked complete until all checks pass:

- [ ] Typecheck, automated tests, and linters exit with code 0.
- [ ] `git diff --check` exits with code 0.
- [ ] `README.md` / `.env.example` synchronized if public setup, scripts, or configuration changed.
- [ ] Knowledge preservation: record obscure external tool/OS/runtime failures in `.agent/knowledge/` ONLY when genuinely encountered with reproducible symptoms (never record application business logic).
- [ ] Atomic Conventional Commit in Technical English and task logged in `.agent/TASK.md`.

## 5. Fail-Stop Protocol (Circuit Breaker)

If an automated command (test, build, typecheck, lint) fails **3 consecutive times** with the same root cause, halt immediately and escalate with:

```yaml
failure_stage: 'test | typecheck | lint | build'
error_signature: '<exact error message>'
consecutive_failures: 3
root_cause_analysis: '<technical root cause>'
attempted_fixes:
  - '<attempt 1>'
  - '<attempt 2>'
  - '<attempt 3>'
pending_decision: '<clarification or choice required from human>'
```

## 6. Task Lifecycle & Numbering (`[XX.Y]`)

Format: `[Epic].[Sequence]` with two-digit epics (`[XX.Y.Z]` for subtasks). Maintain **one** active task in `.agent/TASK.md`.

- `00.x`: Bootstrap | `01.x`: Foundation & Architecture | `02.x`–`89.x`: Epics | `90.x`: Refactoring | `99.x`: Release Tagging (human approval required).
- **Post-Release Hygiene (`vX.Y.Z`):** Move completed log to `.agent/ARCHIVE.md`, promote ADRs to `docs/adr/decisions.md`, prune ephemeral notes in `.agent/NOTES.md`, sync `README.md`, and reset numbering.

## 7. Stack & Validation Commands

- **Architecture:** Hexagonal (`src/core/` domain & ports, `src/ui/` Svelte 5 components, `src/adapters/extension/` MV3 adapter, `src/adapters/tauri/` Tauri adapter, `entrypoints/` WXT entrypoints, `src-tauri/` Rust backend).
- **Stack:** TypeScript (strict), Svelte `>= 5.29` (forced Runes mode), Tailwind CSS v4, `bits-ui`, `@lucide/svelte`, WXT (`wxt` + `@wxt-dev/module-svelte`), Tauri v2, `pnpm`, ESLint, Prettier, Vitest + `@testing-library/svelte`.
- **Persistence:** `WorkspaceSnapshotV1` via `StorageAdapter` (`chrome.storage.local` in Extension; local app data JSON/JSONL in Tauri).
- **Dependencies:** Recommend standard libraries and await explicit user approval before adding dependencies; prefer latest stable/LTS releases and verify registry versions (no pre-releases unless requested).
- **Sync / Install:** `pnpm install`
- **Test:** `pnpm test` (`vitest run`)
- **Lint / Format:** `pnpm run lint` (`prettier --check . && eslint .`)
- **Typecheck:** `pnpm run check` (`svelte-check --fail-on-warnings && tsc --noEmit`)
- **Build (Extension):** `pnpm run build` (`wxt build`) / `pnpm run build:firefox` (`wxt build -b firefox --mv3`)
- **Build (Tauri):** `pnpm run build:tauri-frontend` (`vite build --config vite.tauri.config.ts`) / `pnpm run tauri:build` (requires Rust toolchain)

## 8. Git & Commit Standards

- **Atomic Commits:** One verifiable logical change per commit.
- **Conventional Commits:** `<type>(<scope>): <imperative summary>` in Technical English (`feat`, `fix`, `refactor`, `test`, `chore`, `docs`).
- **No Agent Attribution Trailers:** NEVER append `Co-Authored-By`, `Generated with ...`, or similar AI/agent attribution trailers to commit messages or PR descriptions.
- **Language Invariant:** Author all agent-facing directives, contracts, and logs (`AGENTS.md`, `.agent/*`) in Technical English.
- **Safety:** Push only upon explicit user request.
