import { HttpError } from "./errors";

// Simple fixed-window in-memory limiter. Good enough for a single Node instance;
// swap for Redis/Upstash when running multiple instances.
const buckets = new Map<string, { count: number; reset: number }>();

export function clientIp(req: Request) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "local"
  );
}

export function rateLimit(req: Request, name: string, limit: number, windowMs: number) {
  const key = `${name}:${clientIp(req)}`;
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
  } else if (++b.count > limit) {
    throw new HttpError(429, "Too many requests. Please wait a moment and try again.");
  }
  if (buckets.size > 10_000) {
    for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  }
}
