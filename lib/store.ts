import { Redis } from '@upstash/redis';
import { checkRateLimit } from './rateLimit.ts';

type Environment = Record<string, string | undefined>;

function isHttpsUrl(value?: string) {
  if (!value) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolveRedisConfig(env: Environment = process.env) {
  const upstashUrl = env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  const kvUrl = env.KV_REST_API_URL?.trim();
  const kvToken = env.KV_REST_API_TOKEN?.trim();
  // Prefer an explicit UPSTASH_REDIS_REST_* pair without mixing URL/token across providers.
  const [url, token] = upstashUrl || upstashToken ? [upstashUrl, upstashToken] : [kvUrl, kvToken];
  return {
    url,
    token,
    shared: !!(isHttpsUrl(url) && token),
  };
}

const { url, token, shared: hasSharedStore } = resolveRedisConfig();
export const shared = hasSharedStore;
const redis = shared
  ? new Redis({ url: url!, token: token!, retry: false, signal: () => AbortSignal.timeout(3000) })
  : null;
// Local development and single-process Explorer mode. Never silently fall back on a store failure.
type Item = { data: unknown; expires: number };
const globals = globalThis as typeof globalThis & { wgStore?: Map<string, Item> };
const local = (globals.wgStore ??= new Map<string, Item>());
function key(name: string) {
  if (!redis && (url || token || process.env.REQUIRE_REDIS === '1'))
    throw new Error('Shared store unavailable');
  return 'wg:' + name;
}
export async function get<T>(name: string, take = false): Promise<T | null> {
  const k = key(name);
  if (redis) return take ? redis.getdel<T>(k) : redis.get<T>(k);
  const row = local.get(k);
  if (!row) return null;
  if (take || row.expires < Date.now()) local.delete(k);
  return row.expires > Date.now() ? (row.data as T) : null;
}
export async function put(name: string, data: unknown, ttl: number) {
  const k = key(name);
  if (redis) {
    await redis.set(k, data, { ex: ttl });
    return;
  }
  if (local.size >= 2000) for (const [id, item] of local) if (item.expires <= Date.now()) local.delete(id);
  if (local.size >= 2000 && !local.has(k)) throw new Error('Capacity reached');
  local.set(k, { data, expires: Date.now() + ttl * 1000 });
}
export async function erase(name: string) {
  const k = key(name);
  if (redis) await redis.del(k);
  else local.delete(k);
}
export async function allowed(name: string, limit: number, seconds = 60) {
  const k = key('limit:' + name);
  if (!redis) return checkRateLimit(k, limit, seconds * 1000).allowed;
  const n = await redis.eval<number[], number>(
    "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return n",
    [k],
    [seconds],
  );
  return n <= limit;
}
