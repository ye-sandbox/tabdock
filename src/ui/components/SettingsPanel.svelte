<script lang="ts">
  import Download from '@lucide/svelte/icons/download';
  import FolderDown from '@lucide/svelte/icons/folder-down';
  import Upload from '@lucide/svelte/icons/upload';
  import type { WorkspaceAdapters } from '../../core/ports';
  import { getTabDockStore } from '../../core/workspace.svelte';

  type Props = {
    tabCapture: WorkspaceAdapters['tabCapture'];
  };

  let { tabCapture }: Props = $props();
  const store = getTabDockStore();

  let idleMinutes = $state(store.idleSleepMinutes);
  let captureGroupId = $state(store.groups[0]?.id ?? '');
  let newGroupName = $state('');
  let closeCapturedTabs = $state(false);
  let captureMessage = $state<string | null>(null);
  let importJsonText = $state('');
  let backupMessage = $state<string | null>(null);
  let exportedJson = $state('');

  $effect(() => {
    idleMinutes = store.idleSleepMinutes;
    if (!captureGroupId && store.groups[0]) {
      captureGroupId = store.groups[0].id;
    }
  });

  async function handleSaveIdle(event: SubmitEvent) {
    event.preventDefault();
    await store.setIdleSleepMinutes(Number(idleMinutes) || 0);
    captureMessage = 'Idle auto-sleep updated.';
  }

  async function handleCaptureTabs(event: SubmitEvent) {
    event.preventDefault();
    captureMessage = null;
    try {
      const tabs = await tabCapture.listWindowTabs();
      const trimmedNew = newGroupName.trim();
      const result = await store.captureTabsToGroup({
        ...(trimmedNew
          ? { newGroupName: trimmedNew }
          : captureGroupId
            ? { groupId: captureGroupId }
            : {}),
        tabs,
      });
      if (closeCapturedTabs && result.added.length > 0) {
        const capturedUrls = new Set(result.added.map((svc) => svc.url));
        const idsToClose = tabs
          .filter((tab) => tab.id !== undefined && capturedUrls.has(tab.url))
          .map((tab) => tab.id as number);
        if (idsToClose.length > 0) {
          await tabCapture.closeTabs(idsToClose);
        }
      }
      newGroupName = '';
      captureMessage = `Captured ${result.added.length} tab(s), skipped ${result.skippedCount}.`;
    } catch (err) {
      captureMessage = err instanceof Error ? err.message : String(err);
    }
  }

  function handleExport() {
    exportedJson = store.exportSnapshotJson();
    backupMessage = 'Workspace JSON generated below.';
  }

  async function handleImport(event: SubmitEvent) {
    event.preventDefault();
    backupMessage = null;
    try {
      const result = await store.importSnapshotJson(importJsonText);
      importJsonText = '';
      backupMessage = `Imported ${result.groupCount} group(s) and ${result.serviceCount} service(s).`;
    } catch (err) {
      backupMessage = err instanceof Error ? err.message : String(err);
    }
  }
</script>

<section
  aria-label="Workspace Settings"
  class="mx-auto h-full w-full max-w-2xl overflow-y-auto p-6"
>
  <div class="space-y-6">
    <header class="flex items-center justify-between">
      <div>
        <h2 class="text-base font-semibold">Workspace Settings</h2>
        <p class="text-xs text-muted-foreground">
          Configure idle hibernation, OneTab-style tab capture, and JSON backups.
        </p>
      </div>
      <button
        type="button"
        class="rounded-md border border-border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
        onclick={() => store.setStageMode('surface')}
      >
        Back to Stage
      </button>
    </header>

    <form
      class="space-y-3 rounded-lg border border-border bg-card p-4 text-card-foreground"
      onsubmit={handleSaveIdle}
    >
      <h3 class="text-sm font-medium">Idle Auto-Sleep</h3>
      <div class="flex items-center gap-3">
        <label for="idle-minutes" class="text-xs text-muted-foreground">
          Sleep unpinned services after (minutes, 0 = off):
        </label>
        <input
          id="idle-minutes"
          type="number"
          min="0"
          max="1440"
          bind:value={idleMinutes}
          class="w-24 appearance-none rounded border border-input bg-background px-2 py-1 text-xs tabular-nums focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        <button
          type="submit"
          class="rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
        >
          Save
        </button>
      </div>
    </form>

    <form
      class="space-y-3 rounded-lg border border-border bg-card p-4 text-card-foreground"
      onsubmit={handleCaptureTabs}
    >
      <h3 class="flex items-center gap-2 text-sm font-medium">
        <FolderDown class="size-4" aria-hidden="true" />
        Capture Open Window Tabs
      </h3>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="capture-group" class="block text-xs text-muted-foreground">Target Group</label
          >
          <select
            id="capture-group"
            bind:value={captureGroupId}
            class="mt-1 w-full appearance-none rounded border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {#each store.groups as grp (grp.id)}
              <option value={grp.id}>{grp.name}</option>
            {/each}
          </select>
        </div>
        <div>
          <label for="capture-new-group" class="block text-xs text-muted-foreground">
            Or New Group Name
          </label>
          <input
            id="capture-new-group"
            type="text"
            bind:value={newGroupName}
            placeholder="Captured Session"
            class="mt-1 w-full appearance-none rounded border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>
      </div>
      <div class="flex items-center justify-between pt-1">
        <button
          type="button"
          role="switch"
          aria-checked={closeCapturedTabs}
          class="rounded border border-border bg-background px-3 py-1 text-xs"
          onclick={() => (closeCapturedTabs = !closeCapturedTabs)}
        >
          {closeCapturedTabs ? 'Close tabs after capture: On' : 'Close tabs after capture: Off'}
        </button>
        <button
          type="submit"
          class="rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
        >
          Capture Open Tabs
        </button>
      </div>
      {#if captureMessage}
        <p class="text-xs text-muted-foreground">{captureMessage}</p>
      {/if}
    </form>

    <div class="space-y-3 rounded-lg border border-border bg-card p-4 text-card-foreground">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-medium">Workspace JSON Backup</h3>
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded border border-border bg-secondary px-3 py-1 text-xs font-medium"
          onclick={handleExport}
        >
          <Download class="size-3" aria-hidden="true" />
          Export JSON
        </button>
      </div>

      {#if exportedJson}
        <textarea
          readonly
          rows={4}
          aria-label="Exported Workspace JSON"
          value={exportedJson}
          class="w-full appearance-none rounded border border-input bg-background p-2 font-mono text-xs"
        ></textarea>
      {/if}

      <form class="space-y-2" onsubmit={handleImport}>
        <label for="import-json" class="block text-xs text-muted-foreground">
          Paste `WorkspaceSnapshotV1` JSON to restore:
        </label>
        <textarea
          id="import-json"
          rows={3}
          bind:value={importJsonText}
          placeholder="Paste JSON snapshot..."
          class="w-full appearance-none rounded border border-input bg-background p-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        ></textarea>
        <div class="flex items-center justify-between">
          <span class="text-xs text-muted-foreground">{backupMessage ?? ''}</span>
          <button
            type="submit"
            disabled={!importJsonText.trim()}
            class="inline-flex items-center gap-1 rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            <Upload class="size-3" aria-hidden="true" />
            Import Snapshot
          </button>
        </div>
      </form>
    </div>
  </div>
</section>
