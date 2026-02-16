// ========================================
// Simple In-Memory Rate Limiter
// Per-IP, per serverless instance
// ========================================

const store = new Map();

const WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS = 20;     // 20 requests per minute per IP
const CLEANUP_INTERVAL = 5 * 60 * 1000; // Cleanup every 5 minutes

// Periodic cleanup to prevent memory leak
setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store) {
        if (now - entry.windowStart > WINDOW_MS * 2) {
            store.delete(key);
        }
    }
}, CLEANUP_INTERVAL);

/**
 * Check rate limit for a request.
 * Returns { allowed: boolean, remaining: number, retryAfter?: number }
 */
export function checkRateLimit(req) {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim()
        || req.headers['x-real-ip']
        || req.socket?.remoteAddress
        || 'unknown';

    const now = Date.now();
    let entry = store.get(ip);

    if (!entry || now - entry.windowStart > WINDOW_MS) {
        // New window
        entry = { count: 1, windowStart: now };
        store.set(ip, entry);
        return { allowed: true, remaining: MAX_REQUESTS - 1 };
    }

    entry.count++;

    if (entry.count > MAX_REQUESTS) {
        const retryAfter = Math.ceil((entry.windowStart + WINDOW_MS - now) / 1000);
        return { allowed: false, remaining: 0, retryAfter };
    }

    return { allowed: true, remaining: MAX_REQUESTS - entry.count };
}

/**
 * Apply rate limit headers and return 429 if exceeded.
 * Returns true if request is blocked (caller should return early).
 */
export function applyRateLimit(req, res) {
    const result = checkRateLimit(req);

    res.setHeader('X-RateLimit-Limit', MAX_REQUESTS);
    res.setHeader('X-RateLimit-Remaining', result.remaining);

    if (!result.allowed) {
        res.setHeader('Retry-After', result.retryAfter);
        res.status(429).json({
            error: `Too many requests. Try again in ${result.retryAfter} seconds.`
        });
        return true; // blocked
    }

    return false; // allowed
}
