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

/**
 * The address of the client that sent the request.
 *
 * `X-Forwarded-For` is a list that every proxy adds its address to. The
 * address that the closest proxy saw is the last one in the list, so the
 * rightmost value is used: the first one can be anything the client sent
 * and would let a caller rotate the address to escape the limit.
 *
 * Vercel replaces the header with the real client address and also sets
 * `X-Vercel-Forwarded-For`, which is used when it is there.
 */
export function clientIpFromHeaders(headers: {
  get(name: string): string | null;
}): string {
  const vercel = headers
    .get("x-vercel-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  if (vercel) return vercel;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }

  return headers.get("x-real-ip")?.trim() || "unknown";
}

export function clientIp(request: Request): string {
  return clientIpFromHeaders(request.headers);
}

export function rateLimitKey(request: Request, scope: string): string {
  return `${scope}:${clientIp(request)}`;
}
