const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

export const DNR_RULE_ID_START = 1000;
export const DNR_RULE_ID_MAX = 4999;

export const STRIPPED_FRAME_HEADERS = [
  'x-frame-options',
  'content-security-policy',
  'content-security-policy-report-only',
] as const;

export function normalizeServiceUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Service URL cannot be empty.');
  }

  const withProtocol = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;

  const parsed = new URL(withProtocol);
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported protocol "${parsed.protocol}". Use http:// or https://.`);
  }

  return parsed.toString();
}

export function extractUniqueOrigins(urls: string[]): string[] {
  const origins = new Set<string>();
  for (const raw of urls) {
    try {
      const parsed = new URL(normalizeServiceUrl(raw));
      origins.add(parsed.origin);
    } catch {
      // Ignore malformed entries when computing frame rules
    }
  }
  return Array.from(origins).sort();
}

export function buildOriginPermissionPattern(rawUrl: string): string | null {
  try {
    const parsed = new URL(normalizeServiceUrl(rawUrl));
    return `${parsed.origin}/*`;
  } catch {
    return null;
  }
}

export function extractOriginPermissionPatterns(urls: string[]): string[] {
  return extractUniqueOrigins(urls).map((origin) => `${origin}/*`);
}

export function isFrameBlockingHeader(name: string, value = ''): boolean {
  const normalizedName = name.trim().toLowerCase();
  if (normalizedName === 'x-frame-options') {
    return value.trim().length > 0;
  }
  if (
    normalizedName === 'content-security-policy' ||
    normalizedName === 'content-security-policy-report-only'
  ) {
    return /\bframe-ancestors\b/i.test(value);
  }
  return false;
}

export interface DnrHeaderRuleSpec {
  id: number;
  originPrefix: string;
}

export function buildFrameRuleSpecs(
  urls: string[],
  startId = DNR_RULE_ID_START,
  maxId = DNR_RULE_ID_MAX
): DnrHeaderRuleSpec[] {
  const capacity = maxId - startId + 1;
  if (capacity <= 0) {
    return [];
  }

  return extractUniqueOrigins(urls)
    .slice(0, capacity)
    .map((origin, idx) => ({
      id: startId + idx,
      originPrefix: `${origin}/`,
    }));
}
