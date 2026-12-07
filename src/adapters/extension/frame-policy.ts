import type { FramePolicyAdapter } from '../../core/ports';
import {
  DNR_RULE_ID_MAX,
  DNR_RULE_ID_START,
  STRIPPED_FRAME_HEADERS,
  buildFrameRuleSpecs,
  extractOriginPermissionPatterns,
} from '../../core/rules';

export function buildChromeDnrRules(urls: string[]): chrome.declarativeNetRequest.Rule[] {
  const specs = buildFrameRuleSpecs(urls, DNR_RULE_ID_START, DNR_RULE_ID_MAX);
  return specs.map((spec) => ({
    id: spec.id,
    priority: 1,
    action: {
      type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
      responseHeaders: STRIPPED_FRAME_HEADERS.map((header) => ({
        header,
        operation: 'remove' as chrome.declarativeNetRequest.HeaderOperation,
      })),
    },
    condition: {
      urlFilter: `|${spec.originPrefix}`,
      resourceTypes: ['sub_frame' as chrome.declarativeNetRequest.ResourceType],
    },
  }));
}

export class ChromeFramePolicyAdapter implements FramePolicyAdapter {
  async syncOrigins(urls: string[]): Promise<void> {
    if (typeof chrome === 'undefined' || !chrome.declarativeNetRequest) {
      return;
    }

    const existing = await chrome.declarativeNetRequest.getDynamicRules();
    const removeRuleIds = existing
      .map((rule) => rule.id)
      .filter((id) => id >= DNR_RULE_ID_START && id <= DNR_RULE_ID_MAX);

    const addRules = buildChromeDnrRules(urls);
    if (removeRuleIds.length === 0 && addRules.length === 0) {
      return;
    }

    // INVARIANT: Replace TabDock's reserved ID range [1000, 4999] atomically so stale origin rules are cleared without touching unrelated extension rules.
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules,
    });
  }

  async getMissingOriginPermissions(urls: string[]): Promise<string[]> {
    const patterns = extractOriginPermissionPatterns(urls);
    if (patterns.length === 0 || typeof chrome === 'undefined' || !chrome.permissions?.contains) {
      return [];
    }

    const missing: string[] = [];
    for (const origin of patterns) {
      const granted = await chrome.permissions.contains({ origins: [origin] });
      if (!granted) {
        missing.push(origin);
      }
    }
    return missing;
  }
}
