import { getContext, setContext } from 'svelte';
import type { CapturedTabInfo, WorkspaceAdapters } from './ports';
import { normalizeServiceUrl, parseWorkspaceSnapshotJson } from './rules';
import {
  DEFAULT_IDLE_SLEEP_MINUTES,
  type CreateServiceInput,
  type OpenMode,
  type ServiceGroup,
  type ServiceHealthState,
  type ServiceItem,
  type StageMode,
  type SurfaceStatus,
  type UpdateServiceInput,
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
  loaded = $state(false);
  errorMessage = $state<string | null>(null);
  healthByServiceId = $state<Record<string, ServiceHealthState>>({});

  private readonly adapters: WorkspaceAdapters;
  private lastActiveAtByServiceId: Record<string, number> = {};
  private idleTimerId: ReturnType<typeof setInterval> | null = null;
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

  getSurfaceStatus(serviceId: string): SurfaceStatus {
    return this.mountedIds.includes(serviceId) ? 'live' : 'sleeping';
  }

  getServiceHealth(serviceId: string): ServiceHealthState {
    return this.healthByServiceId[serviceId] ?? { status: 'unknown', checkedAt: null };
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
        ...(result.error !== undefined ? { error: result.error } : {}),
      };
      this.healthByServiceId = { ...this.healthByServiceId, [serviceId]: next };
      return next;
    } catch (err) {
      const next: ServiceHealthState = {
        status: 'unreachable',
        checkedAt: nowIso(),
        error: err instanceof Error ? err.message : 'Health check failed',
      };
      this.healthByServiceId = { ...this.healthByServiceId, [serviceId]: next };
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
    // INVARIANT: Sync declarativeNetRequest rules before mounting iframes so initial sub_frame requests are unblocked.
    await this.syncFramePolicies();
    this.loaded = true;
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
    this.applyMountedFromSnapshot(snapshot);
  }

  private applyMountedFromSnapshot(snapshot: WorkspaceSnapshotV1): void {
    const initialMounted: string[] = [];
    const now = Date.now();
    this.lastActiveAtByServiceId = {};
    for (const svc of snapshot.services) {
      if (
        svc.openMode === 'embed' &&
        (svc.pinned || svc.id === snapshot.activeServiceId) &&
        !initialMounted.includes(svc.id)
      ) {
        initialMounted.push(svc.id);
        this.lastActiveAtByServiceId[svc.id] = now;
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
      await this.persist();
      return;
    }

    if (!this.mountedIds.includes(target.id)) {
      this.mountedIds = [...this.mountedIds, target.id];
    }
    this.touchService(target.id);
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
      this.mountedIds = [...this.mountedIds, item.id];
      this.touchService(item.id);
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
    if (serviceId in this.healthByServiceId) {
      const nextHealth = { ...this.healthByServiceId };
      delete nextHealth[serviceId];
      this.healthByServiceId = nextHealth;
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
      this.mountedIds = [...this.mountedIds, serviceId];
      this.touchService(serviceId);
    } else if (updated && !updated.pinned) {
      this.touchService(serviceId);
    }
    await this.persist();
  }

  async sleepService(serviceId: string): Promise<void> {
    this.mountedIds = this.mountedIds.filter((id) => id !== serviceId);
    delete this.lastActiveAtByServiceId[serviceId];
    if (this.activeServiceId === serviceId) {
      this.activeServiceId = null;
    }
    await this.persist();
  }

  async sleepAllUnpinned(): Promise<void> {
    const pinnedLiveIds = this.services
      .filter((s) => s.pinned && s.openMode === 'embed')
      .map((s) => s.id);
    for (const id of this.mountedIds) {
      if (!pinnedLiveIds.includes(id)) {
        delete this.lastActiveAtByServiceId[id];
      }
    }
    this.mountedIds = this.mountedIds.filter((id) => pinnedLiveIds.includes(id));
    if (this.activeServiceId && !pinnedLiveIds.includes(this.activeServiceId)) {
      this.activeServiceId = null;
    }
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

    this.mountedIds = this.mountedIds.filter((id) => !toSleep.includes(id));
    for (const id of toSleep) {
      delete this.lastActiveAtByServiceId[id];
    }
    if (this.activeServiceId && toSleep.includes(this.activeServiceId)) {
      this.activeServiceId = null;
    }
    await this.persist();
    return toSleep;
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
