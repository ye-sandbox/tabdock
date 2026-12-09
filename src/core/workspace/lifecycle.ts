import type { CapturedTabInfo } from '../ports';
import { normalizeServiceUrl } from '../rules';
import type { CreateServiceInput, ServiceGroup, ServiceItem, UpdateServiceInput } from '../types';
import { createId, nowIso } from './snapshot';

export function createServiceRecord(input: CreateServiceInput): ServiceItem {
  const normalizedUrl = normalizeServiceUrl(input.url);
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Service name cannot be empty.');
  }

  const timestamp = nowIso();
  const pinned = input.pinned ?? false;
  const openMode = input.openMode ?? 'embed';
  const notes = input.notes?.trim();

  return {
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
}

export function updateServiceRecord(
  existing: ServiceItem,
  input: UpdateServiceInput
): { updated: ServiceItem; needsRuleSync: boolean } {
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

  return { updated, needsRuleSync };
}

export function findIdleServicesToSleep(params: {
  services: readonly ServiceItem[];
  mountedIds: readonly string[];
  lastActiveAtByServiceId: Record<string, number>;
  idleSleepMinutes: number;
  nowMs: number;
}): string[] {
  if (params.idleSleepMinutes <= 0) return [];
  const thresholdMs = params.idleSleepMinutes * 60_000;
  const toSleep: string[] = [];

  for (const id of params.mountedIds) {
    const svc = params.services.find((s) => s.id === id);
    if (!svc || svc.openMode !== 'embed' || svc.pinned || svc.sleepPolicy !== 'idle') {
      continue;
    }
    const lastActive = params.lastActiveAtByServiceId[id] ?? params.nowMs;
    if (params.nowMs - lastActive >= thresholdMs) {
      toSleep.push(id);
    }
  }

  return toSleep;
}

export interface GroupRemovalPlan {
  remainingGroups: ServiceGroup[];
  targetGroupId: string | undefined;
  deletedServiceIds: string[];
}

export function planGroupRemoval(
  groups: readonly ServiceGroup[],
  services: readonly ServiceItem[],
  groupId: string,
  options?: { targetGroupId?: string; deleteServices?: boolean }
): GroupRemovalPlan | null {
  if (!groups.some((g) => g.id === groupId)) return null;

  const remainingGroups = groups
    .filter((g) => g.id !== groupId)
    .map((g, idx) => ({ ...g, order: idx }));

  const targetGroupId =
    !options?.deleteServices &&
    options?.targetGroupId &&
    remainingGroups.some((g) => g.id === options.targetGroupId)
      ? options.targetGroupId
      : !options?.deleteServices
        ? remainingGroups[0]?.id
        : undefined;

  const deletedServiceIds: string[] = [];
  if (!targetGroupId) {
    for (const svc of services) {
      if (svc.groupId === groupId) {
        deletedServiceIds.push(svc.id);
      }
    }
  }

  return { remainingGroups, targetGroupId, deletedServiceIds };
}

export function reorderGroupList(
  groups: readonly ServiceGroup[],
  sourceGroupId: string,
  targetGroupId: string
): ServiceGroup[] | null {
  if (sourceGroupId === targetGroupId) return null;
  const fromIdx = groups.findIndex((g) => g.id === sourceGroupId);
  const toIdx = groups.findIndex((g) => g.id === targetGroupId);
  if (fromIdx === -1 || toIdx === -1) return null;

  const next = [...groups];
  const [moved] = next.splice(fromIdx, 1);
  if (!moved) return null;
  next.splice(toIdx, 0, moved);
  return next.map((g, idx) => ({ ...g, order: idx }));
}

export interface TabCapturePlan {
  targetGroup: ServiceGroup;
  isNewGroup: boolean;
  added: ServiceItem[];
  skippedCount: number;
}

export function planTabCapture(params: {
  groups: readonly ServiceGroup[];
  services: readonly ServiceItem[];
  options: {
    groupId?: string;
    newGroupName?: string;
    tabs: CapturedTabInfo[];
  };
}): TabCapturePlan {
  if (params.options.tabs.length === 0) {
    throw new Error('No open tabs to capture.');
  }

  const trimmedNewName = params.options.newGroupName?.trim();
  let targetGroup: ServiceGroup | undefined;
  let isNewGroup = false;

  if (trimmedNewName) {
    targetGroup = {
      id: createId(),
      name: trimmedNewName,
      collapsed: false,
      order: params.groups.length,
    };
    isNewGroup = true;
  } else if (params.options.groupId) {
    targetGroup = params.groups.find((g) => g.id === params.options.groupId);
    if (!targetGroup) {
      throw new Error('Target group not found.');
    }
  } else {
    targetGroup = params.groups[0];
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
  for (const svc of params.services) {
    if (svc.groupId === targetGroup.id) {
      seenUrls[svc.url] = true;
    }
  }

  const timestamp = nowIso();
  const added: ServiceItem[] = [];
  let skippedCount = 0;

  for (const tab of params.options.tabs) {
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

  return { targetGroup, isNewGroup, added, skippedCount };
}
