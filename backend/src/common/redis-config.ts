/**
 * The Redis URL for background jobs, or undefined when jobs are switched off.
 *
 * Only a real redis:// or rediss:// URL turns jobs on. An empty, blank or
 * mistyped REDIS_URL is ignored (with a warning) instead of making BullMQ fall
 * back to localhost:6379, which does not exist on Render.
 */
function readRedisUrl(): string | undefined {
  const raw = (process.env.REDIS_URL || '').trim();
  if (!raw) return undefined;
  if (!/^rediss?:\/\//i.test(raw)) {
    console.warn('REDIS_URL is set but is not a redis:// or rediss:// URL, so background jobs are off.');
    return undefined;
  }
  return raw;
}

export const REDIS_URL = readRedisUrl();
