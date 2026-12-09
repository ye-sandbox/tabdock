<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import Copy from '@lucide/svelte/icons/copy';
  import Download from '@lucide/svelte/icons/download';
  import FileCode2 from '@lucide/svelte/icons/file-code-2';
  import Upload from '@lucide/svelte/icons/upload';
  import { getTabDockStore } from '../../../core/workspace.svelte';

  const store = getTabDockStore();

  let exportedJson = $state('');
  let importText = $state('');
  let successMessage = $state<string | null>(null);
  let errorMessage = $state<string | null>(null);

  function handleExportJson() {
    errorMessage = null;
    exportedJson = store.exportSnapshotJson();
    successMessage = store.t.settings.backup.exportSuccess(
      store.services.length,
      store.groups.length
    );
  }

  async function handleCopyJson() {
    errorMessage = null;
    const json = exportedJson || store.exportSnapshotJson();
    if (!exportedJson) {
      exportedJson = json;
    }
    try {
      await navigator.clipboard.writeText(json);
      successMessage = store.t.settings.backup.copySuccess;
    } catch {
      errorMessage = store.t.settings.backup.copyUnavailable;
      successMessage = null;
    }
  }

  function handleDownloadJson() {
    errorMessage = null;
    const json = exportedJson || store.exportSnapshotJson();
    if (!exportedJson) {
      exportedJson = json;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `tabdock-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    successMessage = store.t.settings.backup.downloadSuccess;
  }

  async function handleImportSnapshot() {
    errorMessage = null;
    successMessage = null;
    try {
      const res = await store.importSnapshotJson(importText);
      importText = '';
      successMessage = store.t.settings.backup.importSuccess(res.serviceCount, res.groupCount);
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : store.t.settings.backup.importFailed;
    }
  }
</script>

<section
  aria-labelledby="settings-backup-heading"
  class="rounded-card bg-surface border border-border p-6 flex flex-col gap-5"
>
  <div class="flex flex-col gap-1">
    <h2 id="settings-backup-heading" class="font-display text-base font-semibold text-ink">
      {store.t.settings.backup.heading}
    </h2>
    <p class="text-sm text-ink-muted">
      {store.t.settings.backup.descriptionPrefix}
      <span class="font-mono text-xs">WorkspaceSnapshotV1</span>
      {store.t.settings.backup.descriptionSuffix}
    </p>
  </div>

  {#if errorMessage}
    <div
      role="alert"
      class="px-4 py-3 rounded-inner bg-danger-soft text-danger border border-danger/30 text-sm flex items-start gap-2"
    >
      <CircleAlert class="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
      <span>{errorMessage}</span>
    </div>
  {/if}

  {#if successMessage}
    <div
      role="status"
      class="px-4 py-3 rounded-inner bg-success-soft text-ink border border-success/30 text-sm flex items-start gap-2"
    >
      <Check class="w-4 h-4 shrink-0 mt-1 text-success" aria-hidden="true" />
      <span>{successMessage}</span>
    </div>
  {/if}

  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onclick={handleExportJson}
        class="inline-flex items-center gap-2 px-4 h-10 rounded-button bg-canvas border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
      >
        <FileCode2 class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{store.t.settings.backup.exportJson}</span>
      </button>

      <button
        type="button"
        onclick={() => void handleCopyJson()}
        class="inline-flex items-center gap-2 px-4 h-10 rounded-button bg-canvas border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
      >
        <Copy class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{store.t.settings.backup.copyJson}</span>
      </button>

      <button
        type="button"
        onclick={handleDownloadJson}
        class="inline-flex items-center gap-2 px-4 h-10 rounded-button bg-canvas border border-border text-sm font-medium text-ink hover:bg-hover tablyn-interactive whitespace-nowrap cursor-pointer"
      >
        <Download class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{store.t.settings.backup.download}</span>
      </button>
    </div>

    {#if exportedJson}
      <div class="flex flex-col gap-2">
        <label for="settings-export-output" class="text-xs font-medium text-ink-muted">
          {store.t.settings.backup.exportOutputLabel}
        </label>
        <textarea
          id="settings-export-output"
          readonly
          rows={7}
          value={exportedJson}
          class="w-full p-3 font-mono text-xs tabular-nums bg-canvas"
        ></textarea>
      </div>
    {/if}
  </div>

  <div class="pt-5 border-t border-border flex flex-col gap-3">
    <label for="settings-import-input" class="text-sm font-medium text-ink">
      {store.t.settings.backup.importSnapshot}
    </label>
    <textarea
      id="settings-import-input"
      rows={5}
      bind:value={importText}
      oninput={() => {
        if (errorMessage) errorMessage = null;
      }}
      aria-invalid={Boolean(errorMessage) || undefined}
      placeholder={store.t.settings.backup.importPlaceholder}
      class="w-full p-3 font-mono text-xs"
    ></textarea>
    <div class="flex items-center justify-end">
      <button
        type="button"
        onclick={() => void handleImportSnapshot()}
        disabled={!importText.trim()}
        class="inline-flex items-center gap-2 px-4 h-10 rounded-button bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed tablyn-interactive whitespace-nowrap cursor-pointer"
      >
        <Upload class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{store.t.settings.backup.importSnapshot}</span>
      </button>
    </div>
  </div>
</section>
