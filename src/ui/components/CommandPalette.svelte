<script lang="ts">
  import Search from '@lucide/svelte/icons/search';
  import X from '@lucide/svelte/icons/x';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import CommandPaletteRows from './CommandPaletteRows.svelte';
  import {
    buildGroupedPaletteResults,
    clampSelectedIndex,
    getOptionDomId,
    stepSelectedIndex,
    type PaletteOption,
  } from './commandPaletteModel';

  const LISTBOX_ID = 'command-palette-listbox';
  const store = getTabDockStore();

  let query = $state('');
  let rawSelectedIndex = $state(0);
  let inputEl: HTMLInputElement | null = null;

  function focusOnMount(el: HTMLInputElement) {
    inputEl = el;
    el.focus();
  }

  const results = $derived(
    buildGroupedPaletteResults({
      services: store.services,
      surfaceStatusById: store.surfaceStatusById,
      healthByServiceId: store.healthByServiceId,
      hasVault: store.hasVault,
      query,
      locale: store.locale,
    })
  );

  const activeIndex = $derived(clampSelectedIndex(rawSelectedIndex, results.flat.length));
  const activeOption = $derived(results.flat[activeIndex] ?? null);

  function executeOption(option: PaletteOption) {
    if (option.kind === 'service') {
      void store.selectService(option.service.id);
      return;
    }
    if (option.actionId === 'add-service') store.setStageMode('add-service');
    else if (option.actionId === 'settings') store.setStageMode('settings');
    else if (option.actionId === 'metrics') store.setStageMode('metrics');
    else if (option.actionId === 'vault') store.setStageMode('vault');
    else if (option.actionId === 'sleep-unpinned') {
      void store.sleepAllUnpinned();
      store.closeCommandPalette();
    } else if (option.actionId === 'check-health') {
      void store.checkAllServicesHealth();
      store.closeCommandPalette();
    }
  }

  function scrollOptionIntoView(nextIndex: number) {
    const next = results.flat[nextIndex];
    if (!next) return;
    document.getElementById(getOptionDomId(next.id))?.scrollIntoView({ block: 'nearest' });
  }

  function handleKeyDown(event: KeyboardEvent) {
    const count = results.flat.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = stepSelectedIndex(activeIndex, event.key === 'ArrowDown' ? 1 : -1, count);
      rawSelectedIndex = next;
      scrollOptionIntoView(next);
    } else if ((event.key === 'Home' || event.key === 'End') && count > 0) {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : count - 1;
      rawSelectedIndex = next;
      scrollOptionIntoView(next);
    } else if (event.key === 'Enter' && activeOption) {
      event.preventDefault();
      executeOption(activeOption);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      store.closeCommandPalette();
    }
  }

  function clearQuery() {
    query = '';
    rawSelectedIndex = 0;
    inputEl?.focus();
  }
</script>

<div class="flex-1 min-h-0 flex flex-col bg-canvas px-4 py-8 overflow-y-auto tablyn-instant">
  <div
    class="w-full max-w-xl mx-auto rounded-card bg-surface border border-border shadow-card overflow-hidden flex flex-col tablyn-instant"
  >
    <div class="px-4 h-14 border-b border-border flex items-center gap-3">
      <Search class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
      <input
        {@attach focusOnMount}
        type="text"
        role="combobox"
        aria-expanded={true}
        aria-autocomplete="list"
        aria-controls={LISTBOX_ID}
        aria-activedescendant={activeOption ? getOptionDomId(activeOption.id) : undefined}
        aria-label={store.t.commandPalette.searchAria}
        value={query}
        oninput={(e) => {
          query = (e.currentTarget as HTMLInputElement).value;
          rawSelectedIndex = 0;
        }}
        onkeydown={handleKeyDown}
        placeholder={store.t.commandPalette.searchPlaceholder}
        class="flex-1 min-w-0 bg-transparent border-0 px-1 py-1 text-sm text-ink"
      />
      <kbd class="kbd shrink-0" aria-hidden="true">Esc</kbd>
      <button
        type="button"
        onclick={() => store.closeCommandPalette()}
        aria-label={store.t.commandPalette.closeAria}
        class="inline-flex items-center justify-center w-10 h-10 rounded-control text-ink-muted hover:text-ink hover:bg-hover tablyn-instant cursor-pointer shrink-0"
      >
        <X class="w-4 h-4" aria-hidden="true" />
      </button>
    </div>

    <div
      id={LISTBOX_ID}
      role="listbox"
      aria-label={store.t.commandPalette.listboxAria}
      class="max-h-96 overflow-y-auto p-2 flex flex-col gap-1"
    >
      {#if results.flat.length === 0}
        <CommandPaletteRows
          kind="empty"
          onClear={clearQuery}
          onAddService={() => store.setStageMode('add-service')}
        />
      {:else}
        {#if results.services.length > 0}
          <div role="group" aria-labelledby="palette-group-services" class="flex flex-col gap-1">
            <div id="palette-group-services" class="px-3 py-1 text-xs font-medium text-subtle">
              {store.t.commandPalette.servicesGroup}
            </div>
            {#each results.services as item (item.id)}
              <CommandPaletteRows
                kind="service"
                {item}
                selected={item.flatIndex === activeIndex}
                onHighlight={(idx) => (rawSelectedIndex = idx)}
                onSelect={executeOption}
              />
            {/each}
          </div>
        {/if}

        {#if results.services.length > 0 && results.commands.length > 0}
          <div class="my-1 border-t border-border" role="separator"></div>
        {/if}

        {#if results.commands.length > 0}
          <div role="group" aria-labelledby="palette-group-commands" class="flex flex-col gap-1">
            <div id="palette-group-commands" class="px-3 py-1 text-xs font-medium text-subtle">
              {store.t.commandPalette.commandsGroup}
            </div>
            {#each results.commands as cmd (cmd.id)}
              <CommandPaletteRows
                kind="command"
                item={cmd}
                selected={cmd.flatIndex === activeIndex}
                onHighlight={(idx) => (rawSelectedIndex = idx)}
                onSelect={executeOption}
              />
            {/each}
          </div>
        {/if}
      {/if}
    </div>

    <CommandPaletteRows kind="footer" count={results.flat.length} />
  </div>
</div>
