type Environment = Record<string, string | undefined>;

/**
 * Resolve the canonical origin for Open Graph / Twitter metadata.
 * Prefers explicit NEXT_PUBLIC_SITE_URL, then Vercel's injected HTTPS hostnames.
 */
export function getMetadataBase(env: Environment = process.env): URL {
  const candidates = [
    env.NEXT_PUBLIC_SITE_URL,
    env.VERCEL_ENV === 'production'
      ? env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL
      : env.VERCEL_URL || env.VERCEL_PROJECT_PRODUCTION_URL,
  ];

  for (const raw of candidates) {
    const value = raw?.trim();
    if (!value) continue;
    try {
      const normalized = /^https?:\/\//i.test(value) ? value : `https://${value}`;
      return new URL(normalized);
    } catch {
      // Ignore malformed candidate and fall through to next source.
    }
  }

  return new URL('http://localhost:3000');
}
