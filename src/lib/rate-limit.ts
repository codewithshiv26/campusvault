type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * Simple fixed-window rate limiter.
 *
 * Good enough for a single Node process (local dev, self-hosted).
 * On multi-instance serverless deployments, replace with Upstash Redis
 * (documented in the README) — the interface stays the same.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  return {
    ok: true,
    remaining: limit - bucket.count,
    retryAfterSeconds: 0,
  };
}

export function pruneRateLimitBuckets(): void {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * Clears the counter for a key.
 *
 * Used when a request that was counted turns out to be legitimate, so the
 * caller is not punished for it later on.
 */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

if (typeof setInterval !== "undefined") {
  const timer = setInterval(pruneRateLimitBuckets, 10 * 60 * 1000);
  if (typeof timer === "object" && "unref" in timer) timer.unref();
}

export function clientIp(request: Request): string {
  const headers = request.headers;
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  );
}

export function rateLimitKey(request: Request, scope: string): string {
  return `${scope}:${clientIp(request)}`;
}
