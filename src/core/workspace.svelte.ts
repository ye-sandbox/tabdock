import { getContext, setContext } from 'svelte';
import {
  applyTabDockLocale,
  getTranslations,
  readTabDockLocale,
  type TabDockLocale,
  type Translations,
} from './i18n';
import { toServiceMetrics, type InternalServiceMetrics } from './metrics';
import type { CapturedTabInfo, SurfaceBounds, WorkspaceAdapters } from './ports';
import { parseWorkspaceSnapshotJson } from './rules';
import {
  applyTablynTheme,
  DEFAULT_THEME_STATE,
  readTablynTheme,
  type TablynThemeState,
} from './theme';
import {
  DEFAULT_AUTO_WAKE_ON_SELECT,
  DEFAULT_HEALTH_POLL_MINUTES,
  DEFAULT_IDLE_SLEEP_MINUTES,
  DEFAULT_OPEN_MODE,
  type CreateServiceInput,
  type MetricsEventV1,
  type OpenMode,
  type ProcessResourceMetrics,
  type ServiceGroup,
  type ServiceHealthState,
  type ServiceItem,
  type ServiceMetrics,
  type StageMode,
  type SurfaceStatus,
  type UpdateServiceInput,
  type WorkspaceMetricsSummary,
  type WorkspaceSnapshotV1,
} from './types';
import {
  appendAndCompactMetrics,
  collectSystemMetrics,
  computeWorkspaceMetrics,
  executeHealthCheck,
  loadPersistedMetricsState,
} from './workspace/health-metrics';
import {
  createServiceRecord,
  findIdleServicesToSleep,
  planGroupRemoval,
  planTabCapture,
  reorderGroupList,
  updateServiceRecord,
} from './workspace/lifecycle';
import {
  buildWorkspaceSnapshot,
  computeInitialMountedState,
  createDefaultSnapshot,
  createId,
  normalizeSnapshotState,
  nowIso,
} from './workspace/snapshot';
import {
  closeSurfaces,
  deleteServicesFromState,
  unmountServices,
  type ServiceTrackingMaps,
} from './workspace/teardown';

export { createDefaultSnapshot };

export class TabDockStore {
  groups = $state<ServiceGroup[]>([]);
  services = $state<ServiceItem[]>([]);
  activeServiceId = $state<string | null>(null);
  editingServiceId = $state<string | null>(null);
  mountedIds = $state<string[]>([]);
  searchQuery = $state('');
  stageMode = $state<StageMode>('surface');
  idleSleepMinutes = $state<number>(DEFAULT_IDLE_SLEEP_MINUTES);
  healthPollMinutes = $state<number>(DEFAULT_HEALTH_POLL_MINUTES);
  defaultOpenMode = $state<OpenMode>(DEFAULT_OPEN_MODE);
  autoWakeOnSelect = $state<boolean>(DEFAULT_AUTO_WAKE_ON_SELECT);
  sidebarCollapsed = $state(false);
  theme = $state<TablynThemeState>(readTablynTheme());
  locale = $state<TabDockLocale>(readTabDockLocale());
  t = $derived<Translations>(getTranslations(this.locale));
  statusMessage = $state<string | null>(null);
  surfaceBounds = $state<SurfaceBounds | null>(null);
  modalDepth = $state(0);
  hasModalOpen = $derived(this.modalDepth > 0);
  loaded = $state(false);
  errorMessage = $state<string | null>(null);
  healthByServiceId = $state<Record<string, ServiceHealthState>>({});
  metricsByServiceId = $state<Record<string, InternalServiceMetrics>>({});
  systemMetrics = $state<ProcessResourceMetrics | null>(null);
  isRefreshingSystem = $state(false);

  readonly adapters: WorkspaceAdapters;
  private lastActiveAtByServiceId: Record<string, number> = {};
  private liveStartedAtByServiceId: Record<string, number> = {};
  private bufferedMetricsEvents: MetricsEventV1[] = [];
  private idleTimerId: ReturnType<typeof setInterval> | null = null;
  private healthTimerId: ReturnType<typeof setInterval> | null = null;
  private statusTimerId: ReturnType<typeof setTimeout> | null = null;
  private stageModeBeforePalette: StageMode = 'surface';

  readonly hasVault: boolean;
  readonly hasSurfaceHost: boolean;
  readonly hasSystemMetrics: boolean;
  readonly runtimeMode: 'extension' | 'tauri';

  constructor(adapters: WorkspaceAdapters) {
    this.adapters = adapters;
    this.hasVault = Boolean(adapters.vault);
    this.hasSurfaceHost = Boolean(adapters.surfaceHost);
    this.hasSystemMetrics = Boolean(adapters.systemMetrics);
    this.runtimeMode = adapters.surfaceHost ? 'tauri' : 'extension';
  }

  private get trackingMaps(): ServiceTrackingMaps {
    return {
      lastActiveAtByServiceId: this.lastActiveAtByServiceId,
      liveStartedAtByServiceId: this.liveStartedAtByServiceId,
    };
  }

  surfaceStatusById = $derived.by<Record<string, SurfaceStatus>>(() => {
    const map: Record<string, SurfaceStatus> = {};
    for (const svc of this.services) {
      map[svc.id] = this.mountedIds.includes(svc.id) ? 'live' : 'sleeping';
    }
    return map;
  });

  activeService = $derived.by(() => {
    if (!this.activeServiceId) return null;
    return this.services.find((s) => s.id === this.activeServiceId) ?? null;
  });

  editingService = $derived.by(() => {
    if (!this.editingServiceId) return null;
    return this.services.find((s) => s.id === this.editingServiceId) ?? null;
  });

  filteredServices = $derived.by(() => {
    const query = this.searchQuery.trim().toLowerCase();
    if (!query) return this.services;
    return this.services.filter(
      (s) => s.name.toLowerCase().includes(query) || s.url.toLowerCase().includes(query)
    );
  });

  mountedServices = $derived.by(() => {
    return this.services.filter((s) => s.openMode === 'embed' && this.mountedIds.includes(s.id));
  });

  liveCount = $derived(this.mountedServices.length);

  isCheckingHealth = $derived(
    Object.values(this.healthByServiceId).some((entry) => entry.status === 'checking')
  );

  workspaceMetrics = $derived.by<WorkspaceMetricsSummary>(() =>
    computeWorkspaceMetrics({
      services: this.services,
      liveCount: this.liveCount,
      healthByServiceId: this.healthByServiceId,
      metricsByServiceId: this.metricsByServiceId,
    })
  );

  getSurfaceStatus(serviceId: string): SurfaceStatus {
    return this.mountedIds.includes(serviceId) ? 'live' : 'sleeping';
  }

  getServiceHealth(serviceId: string): ServiceHealthState {
    return this.healthByServiceId[serviceId] ?? { status: 'unknown', checkedAt: null };
  }

  getServiceMetrics(serviceId: string, nowMs = Date.now()): ServiceMetrics {
    return toServiceMetrics(
      serviceId,
      this.metricsByServiceId[serviceId],
      this.liveStartedAtByServiceId[serviceId],
      nowMs
    );
  }

  async refreshSystemMetrics(): Promise<ProcessResourceMetrics | null> {
    if (!this.adapters.systemMetrics) {
      this.systemMetrics = null;
      return null;
    }
    this.isRefreshingSystem = true;
    try {
      this.systemMetrics = await collectSystemMetrics(
        this.adapters.systemMetrics,
        this.systemMetrics
      );
      return this.systemMetrics;
    } finally {
      this.isRefreshingSystem = false;
    }
  }

  async checkServiceHealth(serviceId: string): Promise<ServiceHealthState> {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target || !this.adapters.healthCheck) {
      return { status: 'unknown', checkedAt: null };
    }

    this.healthByServiceId = {
      ...this.healthByServiceId,
      [serviceId]: { status: 'checking', checkedAt: null },
    };

    const { health, event } = await executeHealthCheck(this.adapters.healthCheck, target);
    this.healthByServiceId = { ...this.healthByServiceId, [serviceId]: health };
    await this.recordMetricsEvents([event]);
    return health;
  }

  async checkAllServicesHealth(): Promise<void> {
    if (!this.adapters.healthCheck || this.services.length === 0) return;
    await Promise.all(this.services.map((svc) => this.checkServiceHealth(svc.id)));
  }

  async load(): Promise<void> {
    const stored = await this.adapters.storage.load();
    this.applySnapshot(stored ?? createDefaultSnapshot());
    const hydrated = await loadPersistedMetricsState(
      this.adapters.metricsStorage,
      this.services.map((s) => s.id)
    );
    if (hydrated) {
      this.bufferedMetricsEvents = hydrated.bufferedEvents;
      this.metricsByServiceId = hydrated.metricsByServiceId;
    }
    // INVARIANT: Sync declarativeNetRequest rules before mounting iframes so initial sub_frame requests are unblocked.
    await this.syncFramePolicies();
    this.loaded = true;
  }

  private async recordMetricsEvents(events: MetricsEventV1[]): Promise<void> {
    if (events.length === 0) return;
    const next = await appendAndCompactMetrics({
      metricsStorage: this.adapters.metricsStorage,
      bufferedEvents: this.bufferedMetricsEvents,
      metricsByServiceId: this.metricsByServiceId,
      events,
      validServiceIds: this.services.map((s) => s.id),
    });
    this.bufferedMetricsEvents = next.bufferedEvents;
    this.metricsByServiceId = next.metricsByServiceId;
  }

  private applySnapshot(snapshot: WorkspaceSnapshotV1): void {
    const normalized = normalizeSnapshotState(snapshot);
    this.groups = normalized.groups;
    this.services = normalized.services;
    this.activeServiceId = normalized.activeServiceId;
    this.idleSleepMinutes = normalized.idleSleepMinutes;
    this.healthPollMinutes = normalized.healthPollMinutes;
    this.defaultOpenMode = normalized.defaultOpenMode;
    this.autoWakeOnSelect = normalized.autoWakeOnSelect;

    const mounted = computeInitialMountedState(snapshot.services, snapshot.activeServiceId);
    this.mountedIds = mounted.mountedIds;
    this.lastActiveAtByServiceId = mounted.lastActiveAtByServiceId;
    this.liveStartedAtByServiceId = mounted.liveStartedAtByServiceId;
  }

  private toSnapshot(): WorkspaceSnapshotV1 {
    return buildWorkspaceSnapshot({
      groups: $state.snapshot(this.groups),
      services: $state.snapshot(this.services),
      activeServiceId: this.activeServiceId,
      idleSleepMinutes: this.idleSleepMinutes,
      healthPollMinutes: this.healthPollMinutes,
      defaultOpenMode: this.defaultOpenMode,
      autoWakeOnSelect: this.autoWakeOnSelect,
    });
  }

  private async persist(syncRules = false): Promise<void> {
    await this.adapters.storage.save(this.toSnapshot());
    if (syncRules) {
      await this.syncFramePolicies();
    }
  }

  private async syncFramePolicies(): Promise<void> {
    if (!this.adapters.framePolicy) return;
    const embedUrls = this.services.filter((s) => s.openMode === 'embed').map((s) => s.url);
    await this.adapters.framePolicy.syncOrigins(embedUrls);
  }

  async selectService(serviceId: string): Promise<void> {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target) return;

    this.activeServiceId = target.id;
    this.stageMode = 'surface';

    if (target.openMode === 'tab') {
      await this.adapters.externalNavigation.openExternalTab(target.url);
      await this.recordMetricsEvents([
        { type: 'lifecycle', serviceId: target.id, action: 'activate', at: nowIso() },
      ]);
      await this.persist();
      return;
    }

    if (!this.autoWakeOnSelect && !this.mountedIds.includes(target.id)) {
      await this.persist();
      return;
    }

    await this.wakeService(target.id);
  }

  async wakeService(serviceId: string): Promise<void> {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target || target.openMode !== 'embed') return;

    this.activeServiceId = target.id;
    this.stageMode = 'surface';

    const nowMs = Date.now();
    if (!this.mountedIds.includes(target.id)) {
      this.mountedIds = [...this.mountedIds, target.id];
      this.liveStartedAtByServiceId[target.id] = nowMs;
    }
    this.touchService(target.id, nowMs);
    await this.recordMetricsEvents([
      { type: 'lifecycle', serviceId: target.id, action: 'activate', at: nowIso() },
    ]);
    await this.persist();
  }

  async addService(input: CreateServiceInput): Promise<ServiceItem> {
    this.errorMessage = null;
    const item = createServiceRecord(input);

    this.services = [...this.services, item];
    this.activeServiceId = item.id;
    this.stageMode = 'surface';

    // INVARIANT: Persist and sync DNR rules before mounting the iframe.
    await this.persist(true);
    if (item.openMode === 'embed') {
      const nowMs = Date.now();
      this.mountedIds = [...this.mountedIds, item.id];
      this.liveStartedAtByServiceId[item.id] = nowMs;
      this.touchService(item.id, nowMs);
      await this.recordMetricsEvents([
        { type: 'lifecycle', serviceId: item.id, action: 'activate', at: nowIso() },
      ]);
    }
    return item;
  }

  startEditService(serviceId: string): void {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target) return;
    this.errorMessage = null;
    this.editingServiceId = serviceId;
    this.stageMode = 'edit-service';
  }

  async updateService(serviceId: string, input: UpdateServiceInput): Promise<ServiceItem> {
    this.errorMessage = null;
    const existing = this.services.find((s) => s.id === serviceId);
    if (!existing) {
      throw new Error('Service not found.');
    }

    const { updated, needsRuleSync } = updateServiceRecord(existing, input);
    this.services = this.services.map((s) => (s.id === serviceId ? updated : s));
    this.syncMountedAfterServiceUpdate(updated);
    this.editingServiceId = null;
    this.stageMode = 'surface';
    await this.persist(needsRuleSync);
    return updated;
  }

  private syncMountedAfterServiceUpdate(updated: ServiceItem): void {
    if (updated.openMode === 'tab') {
      this.mountedIds = this.mountedIds.filter((id) => id !== updated.id);
      delete this.lastActiveAtByServiceId[updated.id];
      return;
    }
    if (
      (this.activeServiceId === updated.id || updated.pinned) &&
      !this.mountedIds.includes(updated.id)
    ) {
      this.mountedIds = [...this.mountedIds, updated.id];
      this.touchService(updated.id);
    }
  }

  async setServiceOpenMode(serviceId: string, openMode: OpenMode): Promise<void> {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target || target.openMode === openMode) return;

    this.services = this.services.map((s) =>
      s.id === serviceId ? { ...s, openMode, updatedAt: nowIso() } : s
    );

    if (openMode === 'tab') {
      this.mountedIds = this.mountedIds.filter((id) => id !== serviceId);
      await closeSurfaces(this.adapters.surfaceHost, [serviceId]);
      await this.persist(true);
      return;
    }

    await this.persist(true);
    if (
      (this.activeServiceId === serviceId || target.pinned) &&
      !this.mountedIds.includes(serviceId)
    ) {
      this.mountedIds = [...this.mountedIds, serviceId];
    }
    this.stageMode = 'surface';
  }

  async removeService(serviceId: string): Promise<void> {
    deleteServicesFromState(this, this.trackingMaps, [serviceId]);
    await closeSurfaces(this.adapters.surfaceHost, [serviceId]);
    await this.persist(true);
  }

  async togglePin(serviceId: string): Promise<void> {
    this.services = this.services.map((s) => {
      if (s.id !== serviceId) return s;
      const pinned = !s.pinned;
      return {
        ...s,
        pinned,
        sleepPolicy: pinned ? 'never' : 'idle',
        updatedAt: nowIso(),
      };
    });

    const updated = this.services.find((s) => s.id === serviceId);
    if (updated?.pinned && updated.openMode === 'embed' && !this.mountedIds.includes(serviceId)) {
      const nowMs = Date.now();
      this.mountedIds = [...this.mountedIds, serviceId];
      this.liveStartedAtByServiceId[serviceId] = nowMs;
      this.touchService(serviceId, nowMs);
      await this.recordMetricsEvents([
        { type: 'lifecycle', serviceId, action: 'activate', at: nowIso() },
      ]);
    } else if (updated && !updated.pinned) {
      this.touchService(serviceId);
    }
    await this.persist();
  }

  async sleepService(serviceId: string): Promise<void> {
    const { events } = unmountServices(this, this.trackingMaps, [serviceId], { action: 'sleep' });
    await this.recordMetricsEvents(events);
    await closeSurfaces(this.adapters.surfaceHost, [serviceId]);
    await this.persist();
  }

  async sleepAllUnpinned(): Promise<void> {
    const pinnedLiveIds = this.services
      .filter((s) => s.pinned && s.openMode === 'embed')
      .map((s) => s.id);
    const sleptIds = this.mountedIds.filter((id) => !pinnedLiveIds.includes(id));
    const { events } = unmountServices(this, this.trackingMaps, sleptIds, { action: 'sleep' });
    if (this.activeServiceId && !pinnedLiveIds.includes(this.activeServiceId)) {
      this.activeServiceId = null;
    }
    await closeSurfaces(this.adapters.surfaceHost, sleptIds);
    await this.recordMetricsEvents(events);
    await this.persist();
  }

  touchService(serviceId: string, nowMs = Date.now()): void {
    this.lastActiveAtByServiceId[serviceId] = nowMs;
  }

  async setIdleSleepMinutes(minutes: number): Promise<void> {
    this.idleSleepMinutes = Number.isFinite(minutes)
      ? Math.max(0, Math.floor(minutes))
      : DEFAULT_IDLE_SLEEP_MINUTES;
    await this.persist();
  }

  async sleepIdleServices(nowMs = Date.now()): Promise<string[]> {
    const toSleep = findIdleServicesToSleep({
      services: this.services,
      mountedIds: this.mountedIds,
      lastActiveAtByServiceId: this.lastActiveAtByServiceId,
      idleSleepMinutes: this.idleSleepMinutes,
      nowMs,
    });
    if (toSleep.length === 0) return [];

    const { events } = unmountServices(this, this.trackingMaps, toSleep, {
      action: 'idle-sleep',
      nowMs,
    });
    await closeSurfaces(this.adapters.surfaceHost, toSleep);
    await this.recordMetricsEvents(events);
    await this.persist();
    return toSleep;
  }

  async setDefaultOpenMode(mode: OpenMode): Promise<void> {
    this.defaultOpenMode = mode === 'tab' ? 'tab' : 'embed';
    await this.persist();
  }

  async setAutoWakeOnSelect(enabled: boolean): Promise<void> {
    this.autoWakeOnSelect = Boolean(enabled);
    await this.persist();
  }

  updateTheme(partial: Partial<TablynThemeState>): TablynThemeState {
    this.theme = applyTablynTheme(partial);
    return this.theme;
  }

  resetTheme(): TablynThemeState {
    this.theme =
      typeof window !== 'undefined' && window.TablynTheme
        ? window.TablynTheme.reset()
        : applyTablynTheme(DEFAULT_THEME_STATE);
    return this.theme;
  }

  setLocale(nextLocale: TabDockLocale): TabDockLocale {
    this.locale = applyTabDockLocale(nextLocale);
    return this.locale;
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  setSurfaceBounds(bounds: SurfaceBounds): void {
    this.surfaceBounds = bounds;
  }

  pushModal(): void {
    this.modalDepth += 1;
  }

  popModal(): void {
    this.modalDepth = Math.max(0, this.modalDepth - 1);
  }

  notify(message: string | null): void {
    if (this.statusTimerId !== null) {
      clearTimeout(this.statusTimerId);
      this.statusTimerId = null;
    }
    this.statusMessage = message;
    if (message) {
      this.statusTimerId = setTimeout(() => {
        this.statusMessage = null;
        this.statusTimerId = null;
      }, 4500);
    }
  }

  async setHealthPollMinutes(minutes: number): Promise<void> {
    this.healthPollMinutes = Number.isFinite(minutes)
      ? Math.max(0, Math.floor(minutes))
      : DEFAULT_HEALTH_POLL_MINUTES;
    if (this.healthTimerId !== null) {
      this.startHealthMonitor();
    }
    await this.persist();
  }

  startHealthMonitor(overrideIntervalMs?: number): () => void {
    this.stopHealthMonitor();
    const intervalMs =
      overrideIntervalMs ?? (this.healthPollMinutes > 0 ? this.healthPollMinutes * 60_000 : 0);
    if (intervalMs <= 0) {
      return () => this.stopHealthMonitor();
    }
    this.healthTimerId = setInterval(() => {
      void this.checkAllServicesHealth();
    }, intervalMs);
    return () => this.stopHealthMonitor();
  }

  stopHealthMonitor(): void {
    if (this.healthTimerId !== null) {
      clearInterval(this.healthTimerId);
      this.healthTimerId = null;
    }
  }

  startIdleMonitor(intervalMs = 30_000): () => void {
    this.stopIdleMonitor();
    this.idleTimerId = setInterval(() => {
      void this.sleepIdleServices();
    }, intervalMs);
    return () => this.stopIdleMonitor();
  }

  stopIdleMonitor(): void {
    if (this.idleTimerId !== null) {
      clearInterval(this.idleTimerId);
      this.idleTimerId = null;
    }
  }

  async addGroup(name: string): Promise<ServiceGroup> {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Group name cannot be empty.');
    }
    const group: ServiceGroup = {
      id: createId(),
      name: trimmed,
      collapsed: false,
      order: this.groups.length,
    };
    this.groups = [...this.groups, group];
    await this.persist();
    return group;
  }

  async updateGroup(groupId: string, name: string): Promise<void> {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Group name cannot be empty.');
    }
    this.groups = this.groups.map((g) => (g.id === groupId ? { ...g, name: trimmed } : g));
    await this.persist();
  }

  async removeGroup(
    groupId: string,
    options?: { targetGroupId?: string; deleteServices?: boolean }
  ): Promise<void> {
    const plan = planGroupRemoval(this.groups, this.services, groupId, options);
    if (!plan) return;

    if (plan.targetGroupId) {
      const targetGroupId = plan.targetGroupId;
      this.services = this.services.map((s) =>
        s.groupId === groupId ? { ...s, groupId: targetGroupId, updatedAt: nowIso() } : s
      );
    } else if (plan.deletedServiceIds.length > 0) {
      deleteServicesFromState(this, this.trackingMaps, plan.deletedServiceIds);
      await closeSurfaces(this.adapters.surfaceHost, plan.deletedServiceIds);
    }

    this.groups = plan.remainingGroups;
    await this.persist(plan.deletedServiceIds.length > 0);
  }

  async toggleGroupCollapsed(groupId: string): Promise<void> {
    this.groups = this.groups.map((g) =>
      g.id === groupId ? { ...g, collapsed: !g.collapsed } : g
    );
    await this.persist();
  }

  async reorderGroups(sourceGroupId: string, targetGroupId: string): Promise<void> {
    const reordered = reorderGroupList(this.groups, sourceGroupId, targetGroupId);
    if (!reordered) return;
    this.groups = reordered;
    await this.persist();
  }

  async moveGroup(groupId: string, direction: 'up' | 'down'): Promise<void> {
    const idx = this.groups.findIndex((g) => g.id === groupId);
    if (idx === -1) return;
    const targetGroup = this.groups[direction === 'up' ? idx - 1 : idx + 1];
    if (!targetGroup) return;
    await this.reorderGroups(groupId, targetGroup.id);
  }

  async openInNativeTab(serviceId: string): Promise<void> {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target) return;
    await this.adapters.externalNavigation.openExternalTab(target.url);
  }

  setStageMode(mode: StageMode): void {
    if (mode !== 'edit-service') {
      this.editingServiceId = null;
    }
    this.stageMode = mode;
  }

  openCommandPalette(): void {
    if (this.stageMode !== 'command-palette') {
      this.stageModeBeforePalette = this.stageMode;
      this.stageMode = 'command-palette';
    }
  }

  closeCommandPalette(): void {
    if (this.stageMode === 'command-palette') {
      this.stageMode =
        this.stageModeBeforePalette === 'command-palette' ? 'surface' : this.stageModeBeforePalette;
    }
  }

  toggleCommandPalette(): void {
    if (this.stageMode === 'command-palette') {
      this.closeCommandPalette();
    } else {
      this.openCommandPalette();
    }
  }

  exportSnapshotJson(): string {
    return JSON.stringify(this.toSnapshot(), null, 2);
  }

  async captureTabsToGroup(options: {
    groupId?: string;
    newGroupName?: string;
    tabs: CapturedTabInfo[];
  }): Promise<{ group: ServiceGroup; added: ServiceItem[]; skippedCount: number }> {
    this.errorMessage = null;
    const plan = planTabCapture({
      groups: this.groups,
      services: this.services,
      options,
    });

    if (plan.added.length > 0) {
      if (plan.isNewGroup) {
        this.groups = [...this.groups, plan.targetGroup];
      }
      this.services = [...this.services, ...plan.added];
      await this.persist(true);
    }

    return { group: plan.targetGroup, added: plan.added, skippedCount: plan.skippedCount };
  }

  async importSnapshotJson(raw: string): Promise<{ groupCount: number; serviceCount: number }> {
    const snapshot = parseWorkspaceSnapshotJson(raw);
    this.applySnapshot(snapshot);
    this.stageMode = 'surface';
    await this.persist(true);
    return {
      groupCount: snapshot.groups.length,
      serviceCount: snapshot.services.length,
    };
  }
}

const STORE_KEY = Symbol('tabdock-store');

export function setTabDockStore(adapters: WorkspaceAdapters): TabDockStore {
  return setContext(STORE_KEY, new TabDockStore(adapters));
}

export function getTabDockStore(): TabDockStore {
  return getContext<TabDockStore>(STORE_KEY);
}
