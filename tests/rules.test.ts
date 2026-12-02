import { describe, expect, it } from 'vitest';
import { buildChromeDnrRules } from '../src/adapters/extension/frame-policy';
import { buildFrameRuleSpecs, extractUniqueOrigins, normalizeServiceUrl } from '../src/core/rules';

describe('rules', () => {
  it('normalizes urls missing a protocol to http://', () => {
    expect(normalizeServiceUrl('192.168.1.50:9000/home')).toBe('http://192.168.1.50:9000/home');
    expect(normalizeServiceUrl('https://grafana.homelab.local')).toBe(
      'https://grafana.homelab.local/'
    );
  });

  it('rejects empty or non-http protocols', () => {
    expect(() => normalizeServiceUrl('   ')).toThrow();
    expect(() => normalizeServiceUrl('javascript:alert(1)')).toThrow();
  });

  it('deduplicates origins and builds declarativeNetRequest rules', () => {
    const origins = extractUniqueOrigins([
      'http://localhost:3000/a',
      'http://localhost:3000/b',
      'https://portainer.local/#!/1',
    ]);

    expect(origins).toEqual(['http://localhost:3000', 'https://portainer.local']);

    const specs = buildFrameRuleSpecs(['http://localhost:3000/a', 'https://portainer.local/#!/1']);
    expect(specs).toEqual([
      { id: 1000, originPrefix: 'http://localhost:3000/' },
      { id: 1001, originPrefix: 'https://portainer.local/' },
    ]);

    const dnrRules = buildChromeDnrRules(['http://localhost:3000/a']);
    expect(dnrRules[0]?.condition.urlFilter).toBe('|http://localhost:3000/');
    expect(dnrRules[0]?.action.responseHeaders?.map((h) => h.header)).toEqual([
      'x-frame-options',
      'content-security-policy',
    ]);
  });
});
