<script lang="ts">
  import Search from '@lucide/svelte/icons/search';
  import { getTabDockStore } from '../../core/workspace.svelte';

  type Props = {
    hasVault?: boolean;
    onSleepAllUnpinned?: () => void | Promise<void>;
  };

  let { hasVault = false, onSleepAllUnpinned }: Props = $props();
  const store = getTabDockStore();

  let query = $state('');
  let selectedIndex = $state(0);

  type PaletteAction = {
    id: string;
    label: string;
    detail: string;
    run: () => void | Promise<void>;
  };

  const actions = $derived.by<PaletteAction[]>(() => {
    const q = query.trim().toLowerCase();
    const serviceActions: PaletteAction[] = store.services
      .filter(
        (svc) => !q || svc.name.toLowerCase().includes(q) || svc.url.toLowerCase().includes(q)
      )
      .map((svc) => ({
        id: `svc:${svc.id}`,
        label: svc.name,
        detail: `${store.getSurfaceStatus(svc.id)} · ${svc.url}`,
        run: () => store.selectService(svc.id),
      }));

    const quickActions: PaletteAction[] = [
      {
        id: 'act:add',
        label: 'Add Service',
        detail: 'Create a new embedded or external service',
        run: () => store.setStageMode('add-service'),
      },
      {
        id: 'act:settings',
        label: 'Open Settings',
        detail: 'Idle auto-sleep, tab capture, JSON backup',
        run: () => store.setStageMode('settings'),
      },
      ...(hasVault
        ? [
            {
              id: 'act:vault',
              label: 'Open Vault Credentials',
              detail: 'Bitwarden / rbw autofill and TOTP copy',
              run: () => store.setStageMode('vault'),
            },
          ]
        : []),
      {
        id: 'act:sleep-unpinned',
        label: 'Sleep All Unpinned',
        detail: 'Hibernate inactive unpinned services',
        run: () => (onSleepAllUnpinned ? onSleepAllUnpinned() : store.sleepAllUnpinned()),
      },
      {
        id: 'act:health',
        label: 'Check All Services Health',
        detail: 'Probe reachability and latency',
        run: async () => {
          await store.checkAllServicesHealth();
          store.closeCommandPalette();
        },
      },
    ].filter((act) => !q || act.label.toLowerCase().includes(q));

    return [...serviceActions, ...quickActions];
  });

  function focusOnMount(el: HTMLInputElement) {
    el.focus();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      store.closeCommandPalette();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      selectedIndex = actions.length > 0 ? (selectedIndex + 1) % actions.length : 0;
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      selectedIndex =
        actions.length > 0 ? (selectedIndex - 1 + actions.length) % actions.length : 0;
      return;
    }
    if (event.key === 'Enter') {
      const selected = actions[selectedIndex];
      if (!selected) return;
      event.preventDefault();
      void selected.run();
    }
  }
</script>

<section
  aria-label="Command Palette"
  class="mx-auto flex h-full w-full max-w-xl flex-col justify-center p-6"
>
  <div class="rounded-lg border border-border bg-card text-card-foreground">
    <div class="flex items-center gap-2 border-b border-border px-3 py-3">
      <Search class="size-4 text-muted-foreground" aria-hidden="true" />
      <input
        type="text"
        bind:value={query}
        placeholder="Jump to service or run command..."
        aria-label="Command Palette Search"
        class="w-full appearance-none bg-transparent text-sm text-foreground focus:outline-none"
        {@attach focusOnMount}
        onkeydown={handleKeydown}
      />
      <button
        type="button"
        class="rounded border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
        onclick={() => store.closeCommandPalette()}
      >
        Esc
      </button>
    </div>

    <ul role="listbox" aria-label="Command Results" class="max-h-80 overflow-y-auto p-2">
      {#each actions as action, idx (action.id)}
        <li>
          <button
            type="button"
            class={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs transition ${
              idx === selectedIndex
                ? 'bg-secondary text-foreground'
                : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
            }`}
            onclick={() => void action.run()}
          >
            <span class="font-medium text-foreground">{action.label}</span>
            <span class="truncate pl-4 text-muted-foreground">{action.detail}</span>
          </button>
        </li>
      {:else}
        <li class="px-3 py-4 text-center text-xs text-muted-foreground">No matching commands.</li>
      {/each}
    </ul>
  </div>
</section>
