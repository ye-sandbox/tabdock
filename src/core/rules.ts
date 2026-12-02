const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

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

export interface DnrHeaderRuleSpec {
  id: number;
  originPrefix: string;
}

export function buildFrameRuleSpecs(urls: string[], startId = 1000): DnrHeaderRuleSpec[] {
  return extractUniqueOrigins(urls).map((origin, idx) => ({
    id: startId + idx,
    originPrefix: `${origin}/`,
  }));
}
