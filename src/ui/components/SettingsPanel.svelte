<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import Download from '@lucide/svelte/icons/download';
  import FileUp from '@lucide/svelte/icons/file-up';
  import Upload from '@lucide/svelte/icons/upload';
  import { getTabDockStore } from '../../core/workspace.svelte';

  const store = getTabDockStore();

  let backupJson = $state('');
  let statusMessage = $state<string | null>(null);
  let errorMessage = $state<string | null>(null);

  const IDLE_OPTIONS = [
    { value: 0, label: 'Off (never auto-sleep)' },
    { value: 5, label: '5 minutes' },
    { value: 15, label: '15 minutes' },
    { value: 30, label: '30 minutes' },
    { value: 60, label: '60 minutes' },
  ];

  async function handleIdleChange(event: Event) {
    const target = event.currentTarget as HTMLSelectElement;
    await store.setIdleSleepMinutes(Number(target.value));
    errorMessage = null;
    statusMessage =
      store.idleSleepMinutes === 0
        ? 'Idle auto-sleep disabled.'
        : `Unpinned surfaces will sleep after ${store.idleSleepMinutes} minutes of inactivity.`;
  }

  function triggerJsonDownload(json: string): boolean {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return false;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const objectUrl = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `tabdock-workspace-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
    return true;
  }

  function handleExport() {
    errorMessage = null;
    backupJson = store.exportSnapshotJson();
    const downloaded = triggerJsonDownload(backupJson);
    statusMessage = downloaded
      ? 'Snapshot exported and JSON backup file downloaded.'
      : 'Snapshot generated. Copy or save this JSON backup.';
  }

  async function runImport(raw: string) {
    errorMessage = null;
    statusMessage = null;
    if (!raw.trim()) {
      errorMessage = 'Backup JSON cannot be empty.';
      return;
    }
    try {
      const summary = await store.importSnapshotJson(raw);
      statusMessage = `Restored ${summary.serviceCount} services across ${summary.groupCount} groups.`;
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : 'Failed to import JSON.';
    }
  }

  async function handleImport() {
    await runImport(backupJson);
  }

  async function handleFileUpload(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      backupJson = text;
      await runImport(text);
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : 'Failed to read backup file.';
    } finally {
      input.value = '';
    }
  }
</script>

<div class="flex h-full flex-col overflow-y-auto bg-background p-6">
  <div class="mx-auto w-full max-w-2xl">
    <button
      type="button"
      onclick={() => store.setStageMode('surface')}
      class="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft class="size-4" aria-hidden="true" />
      Back to workspace
    </button>

    <div class="rounded-md border border-border bg-card p-6">
      <h1 class="text-lg font-semibold">Workspace Settings &amp; Backup</h1>
      <p class="mt-1 text-sm text-muted-foreground">
        Portable <code class="font-mono">WorkspaceSnapshotV1</code> schema shared between the Browser
        Extension and future Tauri v2 desktop runtime.
      </p>

      <div class="mt-4 grid grid-cols-3 gap-3">
        <div class="rounded-md border border-border bg-background p-3">
          <div class="text-xs text-muted-foreground">Services</div>
          <div class="mt-1 font-mono text-xl font-semibold tabular-nums">
            {store.services.length}
          </div>
        </div>
        <div class="rounded-md border border-border bg-background p-3">
          <div class="text-xs text-muted-foreground">Live Surfaces</div>
          <div class="mt-1 font-mono text-xl font-semibold tabular-nums text-success">
            {store.liveCount}
          </div>
        </div>
        <div class="rounded-md border border-border bg-background p-3">
          <div class="text-xs text-muted-foreground">Groups</div>
          <div class="mt-1 font-mono text-xl font-semibold tabular-nums">
            {store.groups.length}
          </div>
        </div>
      </div>

      <div class="mt-6 rounded-md border border-border bg-background p-4">
        <label class="flex items-center justify-between gap-4 text-sm">
          <div>
            <div class="font-medium">Idle Auto-Sleep</div>
            <div class="text-xs text-muted-foreground">
              Automatically sleep unpinned surfaces after inactivity. Pinned services stay live.
            </div>
          </div>
          <select
            aria-label="Idle Auto-Sleep timeout"
            value={String(store.idleSleepMinutes)}
            onchange={handleIdleChange}
            class="td-select w-48 shrink-0"
          >
            {#each IDLE_OPTIONS as option (option.value)}
              <option value={String(option.value)}>{option.label}</option>
            {/each}
          </select>
        </label>
      </div>

      <div class="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onclick={handleExport}
          class="inline-flex items-center gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-sm hover:opacity-90"
        >
          <Download class="size-4" aria-hidden="true" />
          Export JSON
        </button>
        <label
          class="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-sm hover:opacity-90"
        >
          <FileUp class="size-4" aria-hidden="true" />
          <span>Upload JSON File</span>
          <input
            type="file"
            accept=".json,application/json"
            onchange={handleFileUpload}
            class="sr-only"
          />
        </label>
        <button
          type="button"
          onclick={handleImport}
          disabled={!backupJson.trim()}
          class="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Upload class="size-4" aria-hidden="true" />
          Import JSON
        </button>
      </div>

      {#if errorMessage}
        <p role="alert" class="mt-3 text-sm text-destructive">{errorMessage}</p>
      {/if}
      {#if statusMessage}
        <p role="status" class="mt-3 text-sm text-primary">{statusMessage}</p>
      {/if}

      <textarea
        bind:value={backupJson}
        rows={10}
        placeholder="Exported JSON appears here, or paste a TabDock backup to restore..."
        aria-label="Workspace backup JSON"
        class="mt-4 w-full rounded-md border border-input bg-background p-3 font-mono text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      ></textarea>
    </div>
  </div>
</div>
