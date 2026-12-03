// In-memory rate limiting utility for API endpoints
interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

// Map to track requests by IP or identifier
const tracker = new Map<string, { count: number; resetTime: number }>();

// Periodic cleanup to avoid memory leaks
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    tracker.forEach((value, key) => {
      if (now > value.resetTime) {
        tracker.delete(key);
      }
    });
  }, 5 * 60 * 1000);
}

/**
 * Checks if a given identifier (e.g. client IP) has exceeded the rate limit.
 * @param identifier Client IP or unique user identifier
 * @param options Limit and window in milliseconds
 */
export function checkRateLimit(
  identifier: string,
  options: RateLimitOptions = { limit: 5, windowMs: 10 * 60 * 1000 }
): { allowed: boolean; remaining: number; retryAfterSec?: number } {
  const now = Date.now();
  const record = tracker.get(identifier);

  if (!record || now > record.resetTime) {
    tracker.set(identifier, { count: 1, resetTime: now + options.windowMs });
    return { allowed: true, remaining: options.limit - 1 };
  }

  if (record.count >= options.limit) {
    const retryAfterSec = Math.ceil((record.resetTime - now) / 1000);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  record.count += 1;
  return { allowed: true, remaining: options.limit - record.count };
}

/**
 * Safely extracts client IP address from request headers.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp.trim();
  }
  return 'unknown-ip';
}
