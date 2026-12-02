import type { FramePolicyAdapter } from '../../core/ports';
import { buildFrameRuleSpecs } from '../../core/rules';

const RULE_ID_START = 1000;
const RULE_ID_MAX = 4999;

export function buildChromeDnrRules(urls: string[]): chrome.declarativeNetRequest.Rule[] {
  const specs = buildFrameRuleSpecs(urls, RULE_ID_START);
  return specs.map((spec) => ({
    id: spec.id,
    priority: 1,
    action: {
      type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
      responseHeaders: [
        {
          header: 'x-frame-options',
          operation: 'remove' as chrome.declarativeNetRequest.HeaderOperation,
        },
        {
          header: 'content-security-policy',
          operation: 'remove' as chrome.declarativeNetRequest.HeaderOperation,
        },
      ],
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
      .filter((id) => id >= RULE_ID_START && id <= RULE_ID_MAX);

    const addRules = buildChromeDnrRules(urls);

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules,
    });
  }
}
