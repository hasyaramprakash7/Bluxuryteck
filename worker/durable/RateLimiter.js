import { DurableObject } from "cloudflare:workers";

/**
 * One instance per key (e.g. "lead:<ip>" or "login:<ip>").
 * Sliding-window counter kept in Durable Object storage, so limits hold
 * across every Cloudflare location — unlike an in-memory counter.
 */
export class RateLimiter extends DurableObject {
  /**
   * Records a hit and reports whether it is allowed.
   * @returns {Promise<{ allowed: boolean, remaining: number, retryAfter: number }>}
   */
  async hit(limit, windowSeconds) {
    const now = Date.now();
    const windowMs = windowSeconds * 1000;
    const hits = ((await this.ctx.storage.get("hits")) || []).filter((t) => now - t < windowMs);

    if (hits.length >= limit) {
      const retryAfter = Math.ceil((hits[0] + windowMs - now) / 1000);
      return { allowed: false, remaining: 0, retryAfter };
    }

    hits.push(now);
    await this.ctx.storage.put("hits", hits);
    // Clean up storage once the window has passed with no further hits.
    await this.ctx.storage.setAlarm(now + windowMs);
    return { allowed: true, remaining: limit - hits.length, retryAfter: 0 };
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
