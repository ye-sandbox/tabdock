import { getContext, setContext } from 'svelte';
import {
  applyMetricsEvent,
  compactMetricsEvents,
  MAX_METRICS_EVENTS,
  toServiceMetrics,
  type InternalServiceMetrics,
} from './metrics';
import type { CapturedTabInfo, WorkspaceAdapters } from './ports';
import { normalizeServiceUrl, parseWorkspaceSnapshotJson } from './rules';
import {
  DEFAULT_HEALTH_POLL_MINUTES,
  DEFAULT_IDLE_SLEEP_MINUTES,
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

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `td-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createDefaultSnapshot(): WorkspaceSnapshotV1 {
  return {
    version: 1,
    groups: [
      { id: 'group-homelab', name: 'Homelab', collapsed: false, order: 0 },
      { id: 'group-tools', name: 'Web & Tools', collapsed: false, order: 1 },
    ],
    services: [],
    activeServiceId: null,
    idleSleepMinutes: DEFAULT_IDLE_SLEEP_MINUTES,
    healthPollMinutes: DEFAULT_HEALTH_POLL_MINUTES,
    updatedAt: nowIso(),
  };
}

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
  loaded = $state(false);
  errorMessage = $state<string | null>(null);
  healthByServiceId = $state<Record<string, ServiceHealthState>>({});
  metricsByServiceId = $state<Record<string, InternalServiceMetrics>>({});
  systemMetrics = $state<ProcessResourceMetrics | null>(null);

  private readonly adapters: WorkspaceAdapters;
  private lastActiveAtByServiceId: Record<string, number> = {};
  private liveStartedAtByServiceId: Record<string, number> = {};
  private bufferedMetricsEvents: MetricsEventV1[] = [];
  private idleTimerId: ReturnType<typeof setInterval> | null = null;
  private healthTimerId: ReturnType<typeof setInterval> | null = null;
  private stageModeBeforePalette: StageMode = 'surface';

  constructor(adapters: WorkspaceAdapters) {
    this.adapters = adapters;
  }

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

  workspaceMetrics = $derived.by<WorkspaceMetricsSummary>(() => {
    let pinnedServices = 0;
    let embedServices = 0;
    let tabServices = 0;
    let reachableServices = 0;
    let unreachableServices = 0;
    let totalIdleSleeps = 0;

    for (const svc of this.services) {
      if (svc.pinned) pinnedServices += 1;
      if (svc.openMode === 'embed') embedServices += 1;
      else tabServices += 1;

      const health = this.healthByServiceId[svc.id];
      if (health?.status === 'reachable') reachableServices += 1;
      else if (health?.status === 'unreachable') unreachableServices += 1;

      totalIdleSleeps += this.metricsByServiceId[svc.id]?.idleSleepCount ?? 0;
    }

    const totalServices = this.services.length;
    const liveServices = this.liveCount;
    return {
      totalServices,
      liveServices,
      sleepingServices: Math.max(0, totalServices - liveServices),
      pinnedServices,
      embedServices,
      tabServices,
      reachableServices,
      unreachableServices,
      totalIdleSleeps,
    };
  });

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
    try {
      const sampled = await this.adapters.systemMetrics.collectAppMetrics();
      this.systemMetrics = sampled;
      return sampled;
    } catch {
      return this.systemMetrics;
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

    try {
      const result = await this.adapters.healthCheck.checkUrl(target.url);
      const next: ServiceHealthState = {
        status: result.reachable ? 'reachable' : 'unreachable',
        checkedAt: result.checkedAt,
        ...(result.latencyMs !== undefined ? { latencyMs: result.latencyMs } : {}),
        ...(result.dnsMs !== undefined ? { dnsMs: result.dnsMs } : {}),
        ...(result.tcpMs !== undefined ? { tcpMs: result.tcpMs } : {}),
        ...(result.error !== undefined ? { error: result.error } : {}),
      };
      this.healthByServiceId = { ...this.healthByServiceId, [serviceId]: next };
      await this.recordMetricsEvents([
        {
          type: 'health',
          serviceId,
          checkedAt: result.checkedAt,
          reachable: result.reachable,
          ...(result.latencyMs !== undefined ? { latencyMs: result.latencyMs } : {}),
          ...(result.dnsMs !== undefined ? { dnsMs: result.dnsMs } : {}),
          ...(result.tcpMs !== undefined ? { tcpMs: result.tcpMs } : {}),
          ...(result.error !== undefined ? { error: result.error } : {}),
        },
      ]);
      return next;
    } catch (err) {
      const checkedAt = nowIso();
      const error = err instanceof Error ? err.message : 'Health check failed';
      const next: ServiceHealthState = {
        status: 'unreachable',
        checkedAt,
        error,
      };
      this.healthByServiceId = { ...this.healthByServiceId, [serviceId]: next };
      await this.recordMetricsEvents([
        {
          type: 'health',
          serviceId,
          checkedAt,
          reachable: false,
          error,
        },
      ]);
      return next;
    }
  }

  async checkAllServicesHealth(): Promise<void> {
    if (!this.adapters.healthCheck || this.services.length === 0) return;
    await Promise.all(this.services.map((svc) => this.checkServiceHealth(svc.id)));
  }

  async load(): Promise<void> {
    const stored = await this.adapters.storage.load();
    const snapshot = stored ?? createDefaultSnapshot();
    this.applySnapshot(snapshot);
    await this.loadPersistedMetrics();
    // INVARIANT: Sync declarativeNetRequest rules before mounting iframes so initial sub_frame requests are unblocked.
    await this.syncFramePolicies();
    this.loaded = true;
  }

  private async loadPersistedMetrics(): Promise<void> {
    if (!this.adapters.metricsStorage) return;
    try {
      const events = await this.adapters.metricsStorage.loadEvents();
      const validIds = this.services.map((s) => s.id);
      const compacted = compactMetricsEvents(events, validIds);
      this.bufferedMetricsEvents = compacted;

      let nextMetrics: Record<string, InternalServiceMetrics> = {};
      for (const event of compacted) {
        nextMetrics = applyMetricsEvent(nextMetrics, event);
      }
      this.metricsByServiceId = nextMetrics;
    } catch {
      // Non-fatal: metrics hydration must never block workspace loading.
    }
  }

  private async recordMetricsEvents(events: MetricsEventV1[]): Promise<void> {
    if (events.length === 0) return;

    let nextMetrics = this.metricsByServiceId;
    for (const event of events) {
      nextMetrics = applyMetricsEvent(nextMetrics, event);
    }
    this.metricsByServiceId = nextMetrics;

    if (!this.adapters.metricsStorage) return;
    this.bufferedMetricsEvents = [...this.bufferedMetricsEvents, ...events];

    if (
      this.bufferedMetricsEvents.length > MAX_METRICS_EVENTS &&
      this.adapters.metricsStorage.compactEvents
    ) {
      const validIds = this.services.map((s) => s.id);
      this.bufferedMetricsEvents = compactMetricsEvents(this.bufferedMetricsEvents, validIds);
      await this.adapters.metricsStorage.compactEvents(this.bufferedMetricsEvents);
      return;
    }

    await this.adapters.metricsStorage.appendEvents(events);
  }

  private applySnapshot(snapshot: WorkspaceSnapshotV1): void {
    this.groups = [...snapshot.groups].sort((a, b) => a.order - b.order);
    this.services = snapshot.services;
    this.activeServiceId = snapshot.activeServiceId;
    this.idleSleepMinutes =
      typeof snapshot.idleSleepMinutes === 'number' &&
      Number.isFinite(snapshot.idleSleepMinutes) &&
      snapshot.idleSleepMinutes >= 0
        ? Math.floor(snapshot.idleSleepMinutes)
        : DEFAULT_IDLE_SLEEP_MINUTES;
    this.healthPollMinutes =
      typeof snapshot.healthPollMinutes === 'number' &&
      Number.isFinite(snapshot.healthPollMinutes) &&
      snapshot.healthPollMinutes >= 0
        ? Math.floor(snapshot.healthPollMinutes)
        : DEFAULT_HEALTH_POLL_MINUTES;
    this.applyMountedFromSnapshot(snapshot);
  }

  private applyMountedFromSnapshot(snapshot: WorkspaceSnapshotV1): void {
    const initialMounted: string[] = [];
    const now = Date.now();
    this.lastActiveAtByServiceId = {};
    this.liveStartedAtByServiceId = {};
    for (const svc of snapshot.services) {
      if (
        svc.openMode === 'embed' &&
        (svc.pinned || svc.id === snapshot.activeServiceId) &&
        !initialMounted.includes(svc.id)
      ) {
        initialMounted.push(svc.id);
        this.lastActiveAtByServiceId[svc.id] = now;
        this.liveStartedAtByServiceId[svc.id] = now;
      }
    }
    this.mountedIds = initialMounted;
  }

  private toSnapshot(): WorkspaceSnapshotV1 {
    return {
      version: 1,
      groups: $state.snapshot(this.groups),
      services: $state.snapshot(this.services),
      activeServiceId: this.activeServiceId,
      idleSleepMinutes: this.idleSleepMinutes,
      healthPollMinutes: this.healthPollMinutes,
      updatedAt: nowIso(),
    };
  }

  private async persist(syncRules = false): Promise<void> {
    await this.adapters.storage.save(this.toSnapshot());
    if (syncRules) {
      await this.syncFramePolicies();
    }
  }

  private async syncFramePolicies(): Promise<void> {
    const embedUrls = this.services.filter((s) => s.openMode === 'embed').map((s) => s.url);
    await this.adapters.framePolicy.syncOrigins(embedUrls);
  }

  async selectService(serviceId: string): Promise<void> {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target) return;

    this.activeServiceId = target.id;
    this.stageMode = 'surface';

    if (target.openMode === 'tab') {
      await this.adapters.tabCapture.openExternalTab(target.url);
      await this.recordMetricsEvents([
        { type: 'lifecycle', serviceId: target.id, action: 'activate', at: nowIso() },
      ]);
      await this.persist();
      return;
    }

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
    const normalizedUrl = normalizeServiceUrl(input.url);
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new Error('Service name cannot be empty.');
    }

    const timestamp = nowIso();
    const pinned = input.pinned ?? false;
    const openMode = input.openMode ?? 'embed';
    const notes = input.notes?.trim();

    const item: ServiceItem = {
      id: createId(),
      groupId: input.groupId,
      name: trimmedName,
      url: normalizedUrl,
      pinned,
      openMode,
      sleepPolicy: pinned ? 'never' : 'idle',
      ...(notes ? { notes } : {}),
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    this.services = [...this.services, item];
    this.activeServiceId = item.id;
    this.stageMode = 'surface';

    // INVARIANT: Persist and sync DNR rules before mounting the iframe.
    await this.persist(true);
    if (openMode === 'embed') {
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

    const nextName = input.name !== undefined ? input.name.trim() : existing.name;
    if (!nextName) {
      throw new Error('Service name cannot be empty.');
    }

    const nextUrl = input.url !== undefined ? normalizeServiceUrl(input.url) : existing.url;
    const nextGroupId = input.groupId ?? existing.groupId;
    const nextPinned = input.pinned ?? existing.pinned;
    const nextOpenMode = input.openMode ?? existing.openMode;
    const nextNotes = input.notes !== undefined ? input.notes.trim() : existing.notes;
    const needsRuleSync = nextUrl !== existing.url || nextOpenMode !== existing.openMode;

    const updated: ServiceItem = {
      ...existing,
      groupId: nextGroupId,
      name: nextName,
      url: nextUrl,
      pinned: nextPinned,
      openMode: nextOpenMode,
      sleepPolicy: nextPinned ? 'never' : 'idle',
      ...(nextNotes ? { notes: nextNotes } : {}),
      updatedAt: nowIso(),
    };
    if (!nextNotes) {
      delete updated.notes;
    }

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
    this.services = this.services.filter((s) => s.id !== serviceId);
    this.mountedIds = this.mountedIds.filter((id) => id !== serviceId);
    delete this.lastActiveAtByServiceId[serviceId];
    delete this.liveStartedAtByServiceId[serviceId];
    if (serviceId in this.healthByServiceId) {
      const nextHealth = { ...this.healthByServiceId };
      delete nextHealth[serviceId];
      this.healthByServiceId = nextHealth;
    }
    if (serviceId in this.metricsByServiceId) {
      const nextMetrics = { ...this.metricsByServiceId };
      delete nextMetrics[serviceId];
      this.metricsByServiceId = nextMetrics;
    }
    if (this.editingServiceId === serviceId) {
      this.editingServiceId = null;
      if (this.stageMode === 'edit-service') {
        this.stageMode = 'surface';
      }
    }
    if (this.activeServiceId === serviceId) {
      this.activeServiceId = this.mountedIds[0] ?? null;
    }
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

  private consumeLiveDurationMs(serviceId: string, nowMs = Date.now()): number | undefined {
    const startedAt = this.liveStartedAtByServiceId[serviceId];
    delete this.liveStartedAtByServiceId[serviceId];
    if (startedAt === undefined) return undefined;
    return Math.max(0, nowMs - startedAt);
  }

  async sleepService(serviceId: string): Promise<void> {
    const wasLive = this.mountedIds.includes(serviceId);
    this.mountedIds = this.mountedIds.filter((id) => id !== serviceId);
    delete this.lastActiveAtByServiceId[serviceId];
    const liveDurationMs = this.consumeLiveDurationMs(serviceId);
    if (this.activeServiceId === serviceId) {
      this.activeServiceId = null;
    }
    if (wasLive) {
      await this.recordMetricsEvents([
        {
          type: 'lifecycle',
          serviceId,
          action: 'sleep',
          at: nowIso(),
          ...(liveDurationMs !== undefined ? { liveDurationMs } : {}),
        },
      ]);
    }
    await this.persist();
  }

  async sleepAllUnpinned(): Promise<void> {
    const pinnedLiveIds = this.services
      .filter((s) => s.pinned && s.openMode === 'embed')
      .map((s) => s.id);
    const nowMs = Date.now();
    const timestamp = nowIso();
    const events: MetricsEventV1[] = [];

    for (const id of this.mountedIds) {
      if (!pinnedLiveIds.includes(id)) {
        delete this.lastActiveAtByServiceId[id];
        const liveDurationMs = this.consumeLiveDurationMs(id, nowMs);
        events.push({
          type: 'lifecycle',
          serviceId: id,
          action: 'sleep',
          at: timestamp,
          ...(liveDurationMs !== undefined ? { liveDurationMs } : {}),
        });
      }
    }
    this.mountedIds = this.mountedIds.filter((id) => pinnedLiveIds.includes(id));
    if (this.activeServiceId && !pinnedLiveIds.includes(this.activeServiceId)) {
      this.activeServiceId = null;
    }
    await this.recordMetricsEvents(events);
    await this.persist();
  }

  touchService(serviceId: string, nowMs = Date.now()): void {
    this.lastActiveAtByServiceId[serviceId] = nowMs;
  }

  async setIdleSleepMinutes(minutes: number): Promise<void> {
    const normalized = Number.isFinite(minutes)
      ? Math.max(0, Math.floor(minutes))
      : DEFAULT_IDLE_SLEEP_MINUTES;
    this.idleSleepMinutes = normalized;
    await this.persist();
  }

  async sleepIdleServices(nowMs = Date.now()): Promise<string[]> {
    if (this.idleSleepMinutes <= 0) return [];
    const thresholdMs = this.idleSleepMinutes * 60_000;
    const toSleep: string[] = [];

    for (const id of this.mountedIds) {
      const svc = this.services.find((s) => s.id === id);
      if (!svc || svc.openMode !== 'embed' || svc.pinned || svc.sleepPolicy !== 'idle') {
        continue;
      }
      const lastActive = this.lastActiveAtByServiceId[id] ?? nowMs;
      if (nowMs - lastActive >= thresholdMs) {
        toSleep.push(id);
      }
    }

    if (toSleep.length === 0) return [];

    const timestamp = nowIso();
    const events: MetricsEventV1[] = [];
    this.mountedIds = this.mountedIds.filter((id) => !toSleep.includes(id));
    for (const id of toSleep) {
      delete this.lastActiveAtByServiceId[id];
      const liveDurationMs = this.consumeLiveDurationMs(id, nowMs);
      events.push({
        type: 'lifecycle',
        serviceId: id,
        action: 'idle-sleep',
        at: timestamp,
        ...(liveDurationMs !== undefined ? { liveDurationMs } : {}),
      });
    }
    if (this.activeServiceId && toSleep.includes(this.activeServiceId)) {
      this.activeServiceId = null;
    }
    await this.recordMetricsEvents(events);
    await this.persist();
    return toSleep;
  }

  async setHealthPollMinutes(minutes: number): Promise<void> {
    const normalized = Number.isFinite(minutes)
      ? Math.max(0, Math.floor(minutes))
      : DEFAULT_HEALTH_POLL_MINUTES;
    this.healthPollMinutes = normalized;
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

  async toggleGroupCollapsed(groupId: string): Promise<void> {
    this.groups = this.groups.map((g) =>
      g.id === groupId ? { ...g, collapsed: !g.collapsed } : g
    );
    await this.persist();
  }

  async reorderGroups(sourceGroupId: string, targetGroupId: string): Promise<void> {
    if (sourceGroupId === targetGroupId) return;
    const fromIdx = this.groups.findIndex((g) => g.id === sourceGroupId);
    const toIdx = this.groups.findIndex((g) => g.id === targetGroupId);
    if (fromIdx === -1 || toIdx === -1) return;

    const next = [...this.groups];
    const [moved] = next.splice(fromIdx, 1);
    if (!moved) return;
    next.splice(toIdx, 0, moved);
    this.groups = next.map((g, idx) => ({ ...g, order: idx }));
    await this.persist();
  }

  async moveGroup(groupId: string, direction: 'up' | 'down'): Promise<void> {
    const idx = this.groups.findIndex((g) => g.id === groupId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    const targetGroup = this.groups[targetIdx];
    if (!targetGroup) return;
    await this.reorderGroups(groupId, targetGroup.id);
  }

  async openInNativeTab(serviceId: string): Promise<void> {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target) return;
    await this.adapters.tabCapture.openExternalTab(target.url);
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
    if (options.tabs.length === 0) {
      throw new Error('No open tabs to capture.');
    }

    const trimmedNewName = options.newGroupName?.trim();
    let targetGroup: ServiceGroup | undefined;
    let isNewGroup = false;

    if (trimmedNewName) {
      targetGroup = {
        id: createId(),
        name: trimmedNewName,
        collapsed: false,
        order: this.groups.length,
      };
      isNewGroup = true;
    } else if (options.groupId) {
      targetGroup = this.groups.find((g) => g.id === options.groupId);
      if (!targetGroup) {
        throw new Error('Target group not found.');
      }
    } else {
      targetGroup = this.groups[0];
      if (!targetGroup) {
        targetGroup = {
          id: createId(),
          name: 'Captured Tabs',
          collapsed: false,
          order: 0,
        };
        isNewGroup = true;
      }
    }

    const seenUrls: Record<string, true> = {};
    for (const svc of this.services) {
      if (svc.groupId === targetGroup.id) {
        seenUrls[svc.url] = true;
      }
    }
    const timestamp = nowIso();
    const added: ServiceItem[] = [];
    let skippedCount = 0;

    for (const tab of options.tabs) {
      let normalizedUrl: string;
      try {
        normalizedUrl = normalizeServiceUrl(tab.url);
      } catch {
        skippedCount += 1;
        continue;
      }

      if (seenUrls[normalizedUrl]) {
        skippedCount += 1;
        continue;
      }

      seenUrls[normalizedUrl] = true;
      added.push({
        id: createId(),
        groupId: targetGroup.id,
        name: tab.title.trim() || normalizedUrl,
        url: normalizedUrl,
        pinned: false,
        openMode: 'embed',
        sleepPolicy: 'idle',
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }

    if (added.length > 0) {
      if (isNewGroup) {
        this.groups = [...this.groups, targetGroup];
      }
      this.services = [...this.services, ...added];
      await this.persist(true);
    }

    return { group: targetGroup, added, skippedCount };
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
