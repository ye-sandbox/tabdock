import { describe, expect, it } from 'vitest';
import { buildChromeDnrRules } from '../src/adapters/extension/frame-policy';
import {
  buildFrameRuleSpecs,
  buildOriginPermissionPattern,
  extractOriginPermissionPatterns,
  extractUniqueOrigins,
  isFrameBlockingHeader,
  normalizeServiceUrl,
  parseNonNegativeInt,
  parseWorkspaceSnapshotJson,
} from '../src/core/rules';

describe('rules', () => {
  it('normalizes urls missing a protocol, LAN IPs, IPv6, and default ports', () => {
    expect(normalizeServiceUrl('192.168.1.50:9000/home')).toBe('http://192.168.1.50:9000/home');
    expect(normalizeServiceUrl('https://grafana.homelab.local')).toBe(
      'https://grafana.homelab.local/'
    );
    expect(normalizeServiceUrl('HTTP://10.0.0.5:80/status')).toBe('http://10.0.0.5/status');
    expect(normalizeServiceUrl('https://[::1]:8443/ui')).toBe('https://[::1]:8443/ui');
  });

  it('rejects empty or non-http protocols', () => {
    expect(() => normalizeServiceUrl('   ')).toThrow();
    expect(() => normalizeServiceUrl('javascript:alert(1)')).toThrow();
    expect(() => normalizeServiceUrl('file:///etc/passwd')).toThrow();
  });

  it('deduplicates origins, builds permission patterns, and caps rule specs', () => {
    const origins = extractUniqueOrigins([
      'http://localhost:3000/a',
      'http://localhost:3000/b',
      'https://portainer.local:443/#!/1',
      'https://[::1]:8443/dashboard',
    ]);

    expect(origins).toEqual([
      'http://localhost:3000',
      'https://[::1]:8443',
      'https://portainer.local',
    ]);

    expect(buildOriginPermissionPattern('https://portainer.local:443/app')).toBe(
      'https://portainer.local/*'
    );
    expect(buildOriginPermissionPattern('javascript:alert(1)')).toBeNull();
    expect(extractOriginPermissionPatterns(['http://192.168.1.20:8123/lovelace'])).toEqual([
      'http://192.168.1.20:8123/*',
    ]);

    const specs = buildFrameRuleSpecs(['http://localhost:3000/a', 'https://portainer.local/#!/1']);
    expect(specs).toEqual([
      { id: 1000, originPrefix: 'http://localhost:3000/' },
      { id: 1001, originPrefix: 'https://portainer.local/' },
    ]);

    const cappedSpecs = buildFrameRuleSpecs(
      ['http://a.local', 'http://b.local', 'http://c.local'],
      1000,
      1001
    );
    expect(cappedSpecs).toEqual([
      { id: 1000, originPrefix: 'http://a.local/' },
      { id: 1001, originPrefix: 'http://b.local/' },
    ]);

    const dnrRules = buildChromeDnrRules(['http://localhost:3000/a']);
    expect(dnrRules[0]?.condition.urlFilter).toBe('|http://localhost:3000/');
    expect(dnrRules[0]?.condition.resourceTypes).toEqual(['sub_frame']);
    expect(dnrRules[0]?.action.responseHeaders?.map((h) => h.header)).toEqual([
      'x-frame-options',
      'content-security-policy',
      'content-security-policy-report-only',
    ]);
  });

  it('detects frame-blocking headers across case variations', () => {
    expect(isFrameBlockingHeader('X-Frame-Options', 'DENY')).toBe(true);
    expect(isFrameBlockingHeader('x-frame-options', 'SameOrigin')).toBe(true);
    expect(isFrameBlockingHeader('X-FRAME-OPTIONS', '')).toBe(false);
    expect(
      isFrameBlockingHeader('Content-Security-Policy', "default-src 'self'; FRAME-ANCESTORS 'none'")
    ).toBe(true);
    expect(
      isFrameBlockingHeader('content-security-policy-report-only', "frame-ancestors 'self'")
    ).toBe(true);
    expect(
      isFrameBlockingHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'")
    ).toBe(false);
  });

  it('validates and normalizes WorkspaceSnapshotV1 JSON backups', () => {
    const valid = parseWorkspaceSnapshotJson(
      JSON.stringify({
        version: 1,
        groups: [{ id: 'g1', name: 'Homelab', collapsed: false, order: 0 }],
        services: [
          {
            id: 's1',
            groupId: 'g1',
            name: 'Grafana',
            url: 'http://192.168.1.10:3000',
            pinned: true,
            openMode: 'embed',
          },
        ],
        activeServiceId: 'missing-id',
        idleSleepMinutes: 20,
      })
    );

    expect(valid.activeServiceId).toBeNull();
    expect(valid.idleSleepMinutes).toBe(20);
    expect(valid.services[0]?.url).toBe('http://192.168.1.10:3000/');
    expect(valid.services[0]?.sleepPolicy).toBe('never');

    expect(() => parseWorkspaceSnapshotJson('   ')).toThrow('Backup JSON cannot be empty.');
    expect(() => parseWorkspaceSnapshotJson('{bad')).toThrow('Invalid JSON syntax');
    expect(() => parseWorkspaceSnapshotJson(JSON.stringify({ version: 2 }))).toThrow(
      'Unsupported backup format'
    );
    expect(() =>
      parseWorkspaceSnapshotJson(JSON.stringify({ version: 1, groups: [], services: [] }))
    ).toThrow('"groups" must be a non-empty array');
    expect(() =>
      parseWorkspaceSnapshotJson(
        JSON.stringify({
          version: 1,
          groups: [{ id: 'g1', name: 'Homelab' }],
          services: [{ id: 's1', groupId: 'g1', name: 'Bad', url: 'ftp://files.lan/' }],
        })
      )
    ).toThrow('Unsupported protocol');

    expect(parseNonNegativeInt(undefined, 'idleSleepMinutes', 15)).toBe(15);
    expect(parseNonNegativeInt(12.9, 'healthPollMinutes', 5)).toBe(12);
    expect(() => parseNonNegativeInt(-1, 'idleSleepMinutes', 15)).toThrow(
      'Invalid backup: "idleSleepMinutes" must be a non-negative number.'
    );
    expect(() => parseNonNegativeInt('10', 'healthPollMinutes', 5)).toThrow(
      'Invalid backup: "healthPollMinutes" must be a non-negative number.'
    );
  });
});
