import { tooManyRequests } from './http.js';

/**
 * Small in-process fixed-window limiter. Good enough for a single-instance
 * reference deployment; use Redis for multi-instance production.
 */
export function createRateLimiter() {
  const buckets = new Map();

  function consume(key, limit, windowMs) {
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      throw tooManyRequests('操作过于频繁，请稍后再试', retryAfter);
    }
    return { remaining: Math.max(0, limit - bucket.count), resetAt: bucket.resetAt };
  }

  function cleanup() {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }

  const timer = setInterval(cleanup, 10 * 60 * 1000);
  timer.unref?.();

  return { consume, cleanup };
}
