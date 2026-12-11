type Bucket = { count: number; resetAt: number };

// Best-effort process-local limit. Configure a shared WAF/edge limiter for production serverless workloads.
const buckets = new Map<string, Bucket>();

export function rateLimit(request: Request, key: string, limit: number, windowMs: number): boolean {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = forwardedFor || request.headers.get("x-real-ip") || "unknown";
  const bucketKey = `${key}:${address}`;
  const now = Date.now();
  let bucket = buckets.get(bucketKey);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(bucketKey, bucket);
  }
  bucket.count += 1;
  if (buckets.size > 2_000) {
    for (const [entryKey, entry] of buckets) if (entry.resetAt <= now) buckets.delete(entryKey);
  }
  // Keep this best-effort in-process map bounded; production should also use an edge/WAF limiter.
  while (buckets.size > 5_000) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
  return bucket.count <= limit;
}
