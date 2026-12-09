<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import CircleAlert from '@lucide/svelte/icons/circle-alert';
  import FolderInput from '@lucide/svelte/icons/folder-input';
  import Info from '@lucide/svelte/icons/info';
  import type { CapturedTabInfo } from '../../../core/ports';
  import { getTabDockStore } from '../../../core/workspace.svelte';
  import { NEW_GROUP_OPTION, resolveCaptureTarget } from './settingsModel';

  const store = getTabDockStore();

  let targetGroupId = $state<string>(store.groups[0]?.id ?? NEW_GROUP_OPTION);
  let newGroupName = $state(store.t.settings.capture.defaultNewGroupName);
  let closeAfterCapture = $state(false);
  let capturing = $state(false);
  let lastCaptured = $state<CapturedTabInfo[]>([]);
  let successMessage = $state<string | null>(null);
  let noticeMessage = $state<string | null>(null);
  let errorMessage = $state<string | null>(null);

  $effect(() => {
    if (
      targetGroupId !== NEW_GROUP_OPTION &&
      !store.groups.some((group) => group.id === targetGroupId)
    ) {
      targetGroupId = store.groups[0]?.id ?? NEW_GROUP_OPTION;
    }
  });

  const creatingNewGroup = $derived(
    targetGroupId === NEW_GROUP_OPTION || store.groups.length === 0
  );

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    errorMessage = null;
    successMessage = null;
    noticeMessage = null;

    const target = resolveCaptureTarget(targetGroupId, newGroupName, store.groups, store.locale);
    if (!target.ok) {
      errorMessage = target.error;
      return;
    }

    const tabCapture = store.adapters.tabCapture;
    if (!tabCapture) {
      noticeMessage =
        store.runtimeMode === 'tauri'
          ? store.t.settings.capture.noTabsTauri
          : store.t.settings.capture.noTabsExtension;
      return;
    }

    capturing = true;
    try {
      const openTabs = await tabCapture.listWindowTabs();
      if (openTabs.length === 0) {
        lastCaptured = [];
        noticeMessage =
          store.runtimeMode === 'tauri'
            ? store.t.settings.capture.noTabsTauri
            : store.t.settings.capture.noTabsExtension;
        return;
      }

      const result = await store.captureTabsToGroup(
        target.mode === 'existing'
          ? { groupId: target.groupId, tabs: openTabs }
          : { newGroupName: target.groupName, tabs: openTabs }
      );

      let closedTabs = 0;
      if (closeAfterCapture && result.added.length > 0) {
        const capturedUrls = new Set(result.added.map((svc) => svc.url));
        const idsToClose = openTabs
          .filter((tab) => tab.id !== undefined && capturedUrls.has(tab.url))
          .map((tab) => tab.id as number);
        if (idsToClose.length > 0) {
          await tabCapture.closeTabs(idsToClose);
          closedTabs = idsToClose.length;
        }
      }

      lastCaptured = openTabs;
      successMessage = store.t.settings.capture.captureSuccess(
        result.added.length,
        result.group.name,
        closedTabs > 0
      );
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : store.t.settings.capture.captureFailed;
    } finally {
      capturing = false;
    }
  }
</script>

<section
  aria-labelledby="settings-capture-heading"
  class="rounded-card bg-surface border border-border p-6 flex flex-col gap-5"
>
  <div class="flex flex-col gap-1">
    <h2 id="settings-capture-heading" class="font-display text-base font-semibold text-ink">
      {store.t.settings.capture.heading}
    </h2>
    <p class="text-sm text-ink-muted">{store.t.settings.capture.description}</p>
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

  {#if noticeMessage}
    <div
      role="status"
      class="px-4 py-3 rounded-inner bg-canvas text-ink-muted border border-border text-sm flex items-start gap-2"
    >
      <Info class="w-4 h-4 shrink-0 mt-1 text-ink-muted" aria-hidden="true" />
      <span>{noticeMessage}</span>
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

  <form onsubmit={handleSubmit} class="flex flex-col gap-4">
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div class="flex flex-col gap-2">
        <label for="settings-capture-target" class="text-sm font-medium text-ink">
          {store.t.settings.capture.targetGroup}
        </label>
        <select
          id="settings-capture-target"
          value={creatingNewGroup ? NEW_GROUP_OPTION : targetGroupId}
          disabled={capturing}
          onchange={(e) => {
            targetGroupId = (e.currentTarget as HTMLSelectElement).value;
            errorMessage = null;
          }}
          class="h-10 px-3"
        >
          {#each store.groups as group (group.id)}
            <option value={group.id}>{group.name}</option>
          {/each}
          <option value={NEW_GROUP_OPTION}>{store.t.settings.capture.createNewGroup}</option>
        </select>
      </div>

      {#if creatingNewGroup}
        <div class="flex flex-col gap-2">
          <label for="settings-capture-new-group" class="text-sm font-medium text-ink">
            {store.t.settings.capture.newGroupName}
          </label>
          <input
            id="settings-capture-new-group"
            type="text"
            bind:value={newGroupName}
            disabled={capturing}
            oninput={() => {
              errorMessage = null;
            }}
            placeholder={store.t.settings.capture.newGroupPlaceholder}
            class="h-10 px-3"
          />
        </div>
      {/if}
    </div>

    <div class="py-3 border-y border-border flex items-center justify-between gap-4">
      <div class="min-w-0 flex flex-col gap-1">
        <label
          id="settings-close-tabs-label"
          for="settings-close-tabs-switch"
          class="text-sm font-medium text-ink cursor-pointer"
        >
          {store.t.settings.capture.closeAfterCapture}
        </label>
        <span class="text-xs text-ink-muted">
          {store.t.settings.capture.closeAfterCaptureDescription}
        </span>
      </div>
      <button
        id="settings-close-tabs-switch"
        type="button"
        role="switch"
        aria-checked={closeAfterCapture}
        aria-labelledby="settings-close-tabs-label"
        disabled={capturing}
        onclick={() => (closeAfterCapture = !closeAfterCapture)}
        class="switch"
      >
        <span class="switch-thumb" aria-hidden="true"></span>
      </button>
    </div>

    <div class="flex items-center justify-between gap-4">
      <span class="text-xs text-ink-muted font-mono tabular-nums">
        {store.t.settings.capture.runtimeLabel}:
        {store.runtimeMode === 'tauri'
          ? store.t.common.desktopRuntime
          : store.t.common.extensionRuntime}
      </span>
      <button
        type="submit"
        disabled={capturing}
        aria-busy={capturing || undefined}
        class="inline-flex items-center gap-2 px-4 h-10 rounded-button bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover disabled:opacity-50 tablyn-interactive whitespace-nowrap cursor-pointer"
      >
        <FolderInput class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          {capturing
            ? store.t.settings.capture.capturing
            : store.t.settings.capture.captureOpenTabs}
        </span>
      </button>
    </div>
  </form>

  {#if lastCaptured.length > 0}
    <ul class="divide-y divide-border rounded-inner border border-border bg-canvas">
      {#each lastCaptured as tab (tab.url)}
        <li class="px-4 py-2 flex items-center justify-between gap-4 text-xs">
          <span class="font-medium text-ink truncate">{tab.title}</span>
          <span class="font-mono text-subtle truncate">{tab.url}</span>
        </li>
      {/each}
    </ul>
  {/if}
</section>
