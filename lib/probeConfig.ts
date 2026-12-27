type Environment = Record<string, string | undefined>;
type ProbeConfig = { mode: 'local' | 'unavailable' } | { mode: 'service'; origin: string; key: string };

// Read the worker address only from server configuration. No per-request overrides.
export function probeConfig(env: Environment = process.env): ProbeConfig {
  const endpoint = env.PROBE_SERVICE_URL;
  const key = env.PROBE_SERVICE_KEY;
  const vercel = env.VERCEL === '1' || !!env.VERCEL_ENV;
  if (!endpoint && !key && !vercel && env.REQUIRE_PROBE_SERVICE !== '1') return { mode: 'local' };
  if (!endpoint || !key || !/^[!-~]{32,512}$/.test(key)) return { mode: 'unavailable' };
  try {
    const url = new URL(endpoint);
    const internal = !vercel && ['http://127.0.0.1:8787', 'http://probe:8787'].includes(url.origin);
    if (
      (url.protocol !== 'https:' && !internal) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    )
      return { mode: 'unavailable' };
    return { mode: 'service', origin: url.origin, key };
  } catch {
    return { mode: 'unavailable' };
  }
}
