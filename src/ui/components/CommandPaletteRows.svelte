<script lang="ts">
  import Activity from '@lucide/svelte/icons/activity';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import Moon from '@lucide/svelte/icons/moon';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import Settings from '@lucide/svelte/icons/settings';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import {
    getOptionDomId,
    type HealthTone,
    type PaletteCommandOption,
    type PaletteServiceOption,
  } from './commandPaletteModel';

  const HEALTH_TONE_CLASS: Record<HealthTone, string> = {
    danger: 'text-danger font-medium',
    warning: 'text-warning',
    success: 'text-success',
    subtle: 'text-subtle',
  };

  type Props =
    | {
        kind: 'service';
        item: PaletteServiceOption;
        selected: boolean;
        onHighlight: (index: number) => void;
        onSelect: (item: PaletteServiceOption) => void;
      }
    | {
        kind: 'command';
        item: PaletteCommandOption;
        selected: boolean;
        onHighlight: (index: number) => void;
        onSelect: (item: PaletteCommandOption) => void;
      }
    | {
        kind: 'empty';
        onClear: () => void;
        onAddService: () => void;
      }
    | {
        kind: 'footer';
        count: number;
      };

  let props: Props = $props();
  const store = getTabDockStore();
</script>

{#if props.kind === 'service'}
  {@const item = props.item}
  <button
    id={getOptionDomId(item.id)}
    type="button"
    role="option"
    tabindex={-1}
    aria-selected={props.selected}
    onmousedown={(e) => e.preventDefault()}
    onmouseenter={() => props.onHighlight(item.flatIndex)}
    onclick={() => props.onSelect(item)}
    class={`w-full px-3 py-2 min-h-10 rounded-control flex items-center justify-between gap-3 text-left tablyn-instant cursor-pointer ${
      props.selected ? 'bg-selected text-ink' : 'text-ink-muted hover:bg-hover hover:text-ink'
    }`}
  >
    <span class="flex items-center gap-3 min-w-0 flex-1">
      <span
        class={`w-2 h-2 rounded-full shrink-0 ${
          item.isDown ? 'bg-danger' : item.isLive ? 'bg-success' : 'bg-subtle'
        }`}
        aria-hidden="true"
      ></span>
      <span class="sr-only">
        {item.isExternal
          ? store.t.common.browserTab
          : item.isLive
            ? store.t.common.live
            : store.t.common.sleeping}
      </span>
      <span class="text-sm font-medium text-ink truncate">{item.service.name}</span>
      <span class="font-mono text-xs text-subtle truncate">{item.host}</span>
    </span>

    <span class="flex items-center gap-2 shrink-0">
      {#if item.service.pinned}
        <span
          class="inline-flex items-center gap-1 text-xs font-medium text-accent whitespace-nowrap"
        >
          <Pin class="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{store.t.common.pinned}</span>
        </span>
      {/if}
      {#if item.isExternal}
        <ExternalLink class="w-3 h-3 shrink-0 text-subtle" aria-hidden="true" />
      {/if}
      <span
        class={`font-mono text-xs tabular-nums whitespace-nowrap ${HEALTH_TONE_CLASS[item.healthTone]}`}
      >
        {item.healthLabel}
      </span>
    </span>
  </button>
{:else if props.kind === 'command'}
  {@const item = props.item}
  <button
    id={getOptionDomId(item.id)}
    type="button"
    role="option"
    tabindex={-1}
    aria-selected={props.selected}
    onmousedown={(e) => e.preventDefault()}
    onmouseenter={() => props.onHighlight(item.flatIndex)}
    onclick={() => props.onSelect(item)}
    class={`w-full px-3 py-2 min-h-10 rounded-control flex items-center justify-between gap-3 text-left tablyn-instant cursor-pointer ${
      props.selected ? 'bg-selected text-ink' : 'text-ink-muted hover:bg-hover hover:text-ink'
    }`}
  >
    <span class="flex items-center gap-3 min-w-0">
      {#if item.actionId === 'add-service'}
        <Plus class="w-4 h-4 shrink-0 text-accent" aria-hidden="true" />
      {:else if item.actionId === 'settings'}
        <Settings class="w-4 h-4 shrink-0 text-ink-muted" aria-hidden="true" />
      {:else if item.actionId === 'metrics'}
        <Activity class="w-4 h-4 shrink-0 text-ink-muted" aria-hidden="true" />
      {:else if item.actionId === 'vault'}
        <KeyRound class="w-4 h-4 shrink-0 text-ink-muted" aria-hidden="true" />
      {:else if item.actionId === 'sleep-unpinned'}
        <Moon class="w-4 h-4 shrink-0 text-ink-muted" aria-hidden="true" />
      {:else}
        <RefreshCw class="w-4 h-4 shrink-0 text-ink-muted" aria-hidden="true" />
      {/if}
      <span class="text-sm font-medium text-ink truncate">{item.label}</span>
    </span>
    <span class="text-xs text-subtle truncate hidden sm:inline">{item.description}</span>
  </button>
{:else if props.kind === 'empty'}
  <div class="px-4 py-10 text-center flex flex-col items-center gap-4">
    <p class="text-sm text-ink-muted">{store.t.commandPalette.noMatches}</p>
    <div class="flex items-center gap-2">
      <button
        type="button"
        onclick={props.onClear}
        class="px-4 h-10 rounded-button border border-border bg-surface text-sm font-medium text-ink hover:bg-hover tablyn-instant cursor-pointer whitespace-nowrap"
      >
        {store.t.commandPalette.clearSearch}
      </button>
      <button
        type="button"
        onclick={props.onAddService}
        class="px-4 h-10 rounded-button bg-accent text-sm font-medium text-accent-ink hover:bg-accent-hover tablyn-instant cursor-pointer whitespace-nowrap"
      >
        {store.t.commandPalette.addService}
      </button>
    </div>
  </div>
{:else}
  <footer
    class="px-4 py-2 border-t border-border bg-sidebar flex items-center justify-between gap-4 text-xs text-subtle"
  >
    <span class="flex items-center gap-2 whitespace-nowrap">
      <span class="font-mono">↑↓</span>
      <span>{store.t.commandPalette.navigate}</span>
      <span aria-hidden="true">·</span>
      <span class="font-mono">Enter</span>
      <span>{store.t.commandPalette.run}</span>
      <span aria-hidden="true">·</span>
      <span class="font-mono">Esc</span>
      <span>{store.t.commandPalette.close}</span>
    </span>
    <span class="font-mono tabular-nums shrink-0">
      {store.t.commandPalette.resultCount(props.count)}
    </span>
  </footer>
{/if}
