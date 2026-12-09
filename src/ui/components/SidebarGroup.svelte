<script lang="ts">
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Settings from '@lucide/svelte/icons/settings';
  import type {
    ServiceGroup,
    ServiceHealthState,
    ServiceItem,
    SurfaceStatus,
  } from '../../core/types';
  import { getTabDockStore } from '../../core/workspace.svelte';
  import SidebarServiceRow from './SidebarServiceRow.svelte';

  type Props = {
    group: ServiceGroup;
    services: ServiceItem[];
    isFirst: boolean;
    isLast: boolean;
    activeServiceId: string | null;
    stageIsSurface: boolean;
    surfaceStatusById: Record<string, SurfaceStatus>;
    healthByServiceId: Record<string, ServiceHealthState>;
    onToggleCollapse: (id: string) => void | Promise<void>;
    onMoveGroup: (id: string, direction: 'up' | 'down') => void | Promise<void>;
    onOpenGroupSettings: (id: string) => void;
    onSelectService: (id: string) => void | Promise<void>;
    onTogglePin: (id: string) => void | Promise<void>;
    onSleepService: (id: string) => void | Promise<void>;
    onWakeService: (id: string) => void | Promise<void>;
    onEditService: (id: string) => void;
    onRemoveService: (id: string) => void | Promise<void>;
  };

  let {
    group,
    services,
    isFirst,
    isLast,
    activeServiceId,
    stageIsSurface,
    surfaceStatusById,
    healthByServiceId,
    onToggleCollapse,
    onMoveGroup,
    onOpenGroupSettings,
    onSelectService,
    onTogglePin,
    onSleepService,
    onWakeService,
    onEditService,
    onRemoveService,
  }: Props = $props();

  const store = getTabDockStore();
</script>

<section aria-label={group.name} class="flex flex-col gap-1">
  <div
    class="group/hdr flex items-center justify-between gap-1 px-2 min-h-10 rounded-control hover:bg-hover tablyn-instant"
  >
    <button
      type="button"
      onclick={() => void onToggleCollapse(group.id)}
      aria-expanded={!group.collapsed}
      class="flex flex-1 min-w-0 items-center gap-2 py-2 text-left text-xs font-semibold text-ink-muted hover:text-ink tablyn-interactive cursor-pointer"
    >
      {#if group.collapsed}
        <ChevronRight class="w-4 h-4 shrink-0 text-subtle" aria-hidden="true" />
      {:else}
        <ChevronDown class="w-4 h-4 shrink-0 text-subtle" aria-hidden="true" />
      {/if}
      <span class="truncate">{group.name}</span>
      <span class="font-mono tabular-nums text-subtle font-normal">{services.length}</span>
    </button>

    <div
      class="flex items-center gap-1 opacity-0 group-hover/hdr:opacity-100 focus-within:opacity-100 tablyn-interactive shrink-0"
    >
      <button
        type="button"
        disabled={isFirst}
        onclick={() => void onMoveGroup(group.id, 'up')}
        aria-label={store.t.sidebar.moveGroupUp(group.name)}
        title={store.t.sidebar.moveGroupUpTitle}
        class="inline-flex items-center justify-center w-7 h-7 rounded-control text-ink-muted hover:text-ink hover:bg-surface disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
      >
        <ArrowUp class="w-3 h-3" aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={isLast}
        onclick={() => void onMoveGroup(group.id, 'down')}
        aria-label={store.t.sidebar.moveGroupDown(group.name)}
        title={store.t.sidebar.moveGroupDownTitle}
        class="inline-flex items-center justify-center w-7 h-7 rounded-control text-ink-muted hover:text-ink hover:bg-surface disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
      >
        <ArrowDown class="w-3 h-3" aria-hidden="true" />
      </button>
      <button
        type="button"
        onclick={() => onOpenGroupSettings(group.id)}
        aria-label={store.t.sidebar.groupSettings(group.name)}
        title={store.t.sidebar.groupSettingsTitle}
        class="inline-flex items-center justify-center w-7 h-7 rounded-control text-ink-muted hover:text-ink hover:bg-surface cursor-pointer"
      >
        <Settings class="w-3 h-3" aria-hidden="true" />
      </button>
    </div>
  </div>

  {#if !group.collapsed}
    <div class="flex flex-col gap-1">
      {#if services.length === 0}
        <p class="px-4 py-2 text-xs text-subtle">{store.t.sidebar.noServicesInGroup}</p>
      {:else}
        {#each services as service (service.id)}
          <SidebarServiceRow
            {service}
            isActive={stageIsSurface && activeServiceId === service.id}
            surfaceStatus={surfaceStatusById[service.id] ?? 'sleeping'}
            health={healthByServiceId[service.id]}
            onSelect={onSelectService}
            {onTogglePin}
            onSleep={onSleepService}
            onWake={onWakeService}
            onEdit={onEditService}
            onRemove={onRemoveService}
          />
        {/each}
      {/if}
    </div>
  {/if}
</section>
