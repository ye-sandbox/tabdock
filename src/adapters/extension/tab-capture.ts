import type { CapturedTabInfo, TabCaptureAdapter } from '../../core/ports';

export class ChromeTabCaptureAdapter implements TabCaptureAdapter {
  async getActiveTab(): Promise<CapturedTabInfo | null> {
    if (typeof chrome === 'undefined' || !chrome.tabs) {
      return null;
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) {
      return null;
    }

    return {
      ...(tab.id !== undefined ? { id: tab.id } : {}),
      title: tab.title ?? tab.url,
      url: tab.url,
    };
  }

  async listWindowTabs(): Promise<CapturedTabInfo[]> {
    if (typeof chrome === 'undefined' || !chrome.tabs) {
      return [];
    }

    const tabs = await chrome.tabs.query({ currentWindow: true });
    const captured: CapturedTabInfo[] = [];

    for (const tab of tabs) {
      if (!tab.url || tab.pinned) {
        continue;
      }
      if (!tab.url.startsWith('http://') && !tab.url.startsWith('https://')) {
        continue;
      }
      captured.push({
        ...(tab.id !== undefined ? { id: tab.id } : {}),
        title: tab.title ?? tab.url,
        url: tab.url,
      });
    }

    return captured;
  }

  async closeTabs(tabIds: number[]): Promise<void> {
    if (typeof chrome === 'undefined' || !chrome.tabs) {
      return;
    }

    const validIds = tabIds.filter((id) => Number.isInteger(id) && id >= 0);
    if (validIds.length === 0) {
      return;
    }

    await chrome.tabs.remove(validIds);
  }
}
