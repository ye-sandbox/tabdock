import { getContext, setContext } from 'svelte';
import type { WorkspaceAdapters } from './ports';
import { normalizeServiceUrl } from './rules';
import type {
  CreateServiceInput,
  OpenMode,
  ServiceGroup,
  ServiceItem,
  StageMode,
  SurfaceStatus,
  WorkspaceSnapshotV1,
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
    updatedAt: nowIso(),
  };
}

export class TabDockStore {
  groups = $state<ServiceGroup[]>([]);
  services = $state<ServiceItem[]>([]);
  activeServiceId = $state<string | null>(null);
  mountedIds = $state<string[]>([]);
  searchQuery = $state('');
  stageMode = $state<StageMode>('surface');
  loaded = $state(false);
  errorMessage = $state<string | null>(null);

  private readonly adapters: WorkspaceAdapters;

  constructor(adapters: WorkspaceAdapters) {
    this.adapters = adapters;
  }

  activeService = $derived.by(() => {
    if (!this.activeServiceId) return null;
    return this.services.find((s) => s.id === this.activeServiceId) ?? null;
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

  getSurfaceStatus(serviceId: string): SurfaceStatus {
    return this.mountedIds.includes(serviceId) ? 'live' : 'sleeping';
  }

  async load(): Promise<void> {
    const stored = await this.adapters.storage.load();
    const snapshot = stored ?? createDefaultSnapshot();
    this.groups = snapshot.groups;
    this.services = snapshot.services;
    this.activeServiceId = snapshot.activeServiceId;
    // INVARIANT: Sync declarativeNetRequest rules before mounting iframes so initial sub_frame requests are unblocked.
    await this.syncFramePolicies();
    this.applyMountedFromSnapshot(snapshot);
    this.loaded = true;
  }

  private applySnapshot(snapshot: WorkspaceSnapshotV1): void {
    this.groups = snapshot.groups;
    this.services = snapshot.services;
    this.activeServiceId = snapshot.activeServiceId;
    this.applyMountedFromSnapshot(snapshot);
  }

  private applyMountedFromSnapshot(snapshot: WorkspaceSnapshotV1): void {
    const initialMounted: string[] = [];
    for (const svc of snapshot.services) {
      if (
        svc.openMode === 'embed' &&
        (svc.pinned || svc.id === snapshot.activeServiceId) &&
        !initialMounted.includes(svc.id)
      ) {
        initialMounted.push(svc.id);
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
    }
    return item;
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
    }
    await this.persist();
  }

  async sleepService(serviceId: string): Promise<void> {
    this.mountedIds = this.mountedIds.filter((id) => id !== serviceId);
    if (this.activeServiceId === serviceId) {
      this.activeServiceId = null;
    }
    await this.persist();
  }

  async sleepAllUnpinned(): Promise<void> {
    const pinnedLiveIds = this.services
      .filter((s) => s.pinned && s.openMode === 'embed')
      .map((s) => s.id);
    this.mountedIds = this.mountedIds.filter((id) => pinnedLiveIds.includes(id));
    if (this.activeServiceId && !pinnedLiveIds.includes(this.activeServiceId)) {
      this.activeServiceId = null;
    }
    await this.persist();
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

  async openInNativeTab(serviceId: string): Promise<void> {
    const target = this.services.find((s) => s.id === serviceId);
    if (!target) return;
    await this.adapters.tabCapture.openExternalTab(target.url);
  }

  setStageMode(mode: StageMode): void {
    this.stageMode = mode;
  }

  exportSnapshotJson(): string {
    return JSON.stringify(this.toSnapshot(), null, 2);
  }

  async importSnapshotJson(raw: string): Promise<void> {
    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !('version' in parsed) ||
      parsed.version !== 1 ||
      !('groups' in parsed) ||
      !Array.isArray(parsed.groups) ||
      !('services' in parsed) ||
      !Array.isArray(parsed.services)
    ) {
      throw new Error('Invalid TabDock backup JSON format.');
    }
    this.applySnapshot(parsed as WorkspaceSnapshotV1);
    this.stageMode = 'surface';
    await this.persist(true);
  }
}

const STORE_KEY = Symbol('tabdock-store');

export function setTabDockStore(adapters: WorkspaceAdapters): TabDockStore {
  return setContext(STORE_KEY, new TabDockStore(adapters));
}

export function getTabDockStore(): TabDockStore {
  return getContext<TabDockStore>(STORE_KEY);
}
