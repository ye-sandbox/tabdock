import type { CapturedTabInfo } from '../../../core/ports';
import { normalizeServiceUrl } from '../../../core/rules';
import type { OpenMode, ServiceDraft, ServiceGroup } from '../../../core/types';

export interface PopupFeedback {
  tone: 'success' | 'error';
  message: string;
}

export function extractTabHostname(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.host || parsed.hostname || rawUrl;
  } catch {
    return rawUrl;
  }
}

export function formatPopupSummary(servicesCount: number, openTabsCount: number): string {
  const serviceWord = servicesCount === 1 ? 'service' : 'services';
  const tabWord = openTabsCount === 1 ? 'open tab' : 'open tabs';
  return `${servicesCount} ${serviceWord} · ${openTabsCount} ${tabWord}`;
}

export function resolveSelectedGroupId(
  groups: ReadonlyArray<ServiceGroup>,
  currentGroupId: string
): string {
  if (currentGroupId && groups.some((group) => group.id === currentGroupId)) {
    return currentGroupId;
  }
  return groups[0]?.id ?? '';
}

export function buildSaveTabDraft(
  tab: CapturedTabInfo,
  groupId: string,
  defaultOpenMode: OpenMode
): ServiceDraft {
  const normalizedUrl = normalizeServiceUrl(tab.url);
  const name = tab.title.trim() || extractTabHostname(normalizedUrl);
  return {
    name,
    url: normalizedUrl,
    groupId,
    openMode: defaultOpenMode,
    pinned: false,
  };
}

export function formatSaveFeedback(title: string): string {
  const trimmed = title.trim();
  const display = trimmed.length > 44 ? `${trimmed.slice(0, 41)}...` : trimmed;
  return `Saved "${display}"`;
}

export function formatCaptureFeedback(
  capturedCount: number,
  groupName: string,
  closedCount: number
): string {
  const tabWord = capturedCount === 1 ? 'tab' : 'tabs';
  const base = `Captured ${capturedCount} ${tabWord} into "${groupName}"`;
  return closedCount > 0 ? `${base} (${closedCount} closed)` : base;
}

export function collectClosableTabIds(tabs: ReadonlyArray<CapturedTabInfo>): number[] {
  return tabs
    .map((tab) => tab.id)
    .filter((id): id is number => typeof id === 'number' && Number.isInteger(id));
}
