import type { ExternalNavigationAdapter } from '../../core/ports';

export class ChromeExternalNavigationAdapter implements ExternalNavigationAdapter {
  async openExternalTab(url: string): Promise<void> {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      await chrome.tabs.create({ url });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async focusOrOpenWorkspace(): Promise<void> {
    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.runtime) {
      return;
    }

    const workspaceUrl = chrome.runtime.getURL('workspace.html');
    const existing = await chrome.tabs.query({ url: workspaceUrl });
    const target = existing[0];

    if (target?.id !== undefined) {
      await chrome.tabs.update(target.id, { active: true });
      if (target.windowId !== undefined) {
        await chrome.windows.update(target.windowId, { focused: true });
      }
      return;
    }

    await chrome.tabs.create({ url: workspaceUrl });
  }
}
