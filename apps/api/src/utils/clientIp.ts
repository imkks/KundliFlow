import type http from 'node:http';

const LOOPBACK_IPS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Resolves the real client IP behind local reverse proxies (e.g. Caddy on Oracle VM).
 */
export function getClientIp(req: http.IncomingMessage): string {
  const remoteAddr = req.socket?.remoteAddress || 'local';
  if (LOOPBACK_IPS.has(remoteAddr)) {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      const first = xff.split(',')[0]?.trim();
      if (first) return first;
    } else if (Array.isArray(xff) && xff[0]) {
      const first = xff[0].split(',')[0]?.trim();
      if (first) return first;
    }
    const realIp = req.headers['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim()) {
      return realIp.trim();
    }
  }
  return remoteAddr;
}

export class SlidingWindowLimiter {
  private buckets = new Map<string, number[]>();

  constructor(
    private readonly windowMs: number,
    private readonly maxRequests: number,
    private readonly maxKeys = 5000,
  ) {}

  allow(key: string, now = Date.now()): boolean {
    const recent = (this.buckets.get(key) ?? []).filter((ts) => now - ts < this.windowMs);
    if (recent.length >= this.maxRequests) {
      this.buckets.set(key, recent);
      return false;
    }
    recent.push(now);
    if (!this.buckets.has(key) && this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) this.buckets.delete(oldestKey);
    }
    this.buckets.set(key, recent);
    return true;
  }
}
