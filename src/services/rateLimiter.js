import { RateLimiterRedis, RateLimiterMemory } from 'rate-limiter-flexible';
import config from '../config/index.js';
import { logger } from '../utils/logger.js';
import { rateLimitRemaining } from '../utils/metrics.js';

let limiters = {};

// Initialize rate limiters for each channel
export function initializeRateLimiters(redisClient) {
    const channels = ['email', 'sms', 'push'];

    for (const channel of channels) {
        const points = config.rateLimits[channel] || 100;

        if (redisClient) {
            limiters[channel] = new RateLimiterRedis({
                storeClient: redisClient,
                keyPrefix: `ratelimit:${channel}`,
                points,
                duration: 60, // per minute
            });
        } else {
            // Fallback to in-memory limiter
            limiters[channel] = new RateLimiterMemory({
                points,
                duration: 60,
            });
        }

        logger.info(`Rate limiter initialized for ${channel}: ${points}/min`);
    }
}

// Check if we can proceed (without consuming)
export async function checkRateLimit(channel) {
    const limiter = limiters[channel];
    if (!limiter) {
        logger.warn(`No rate limiter for channel: ${channel}`);
        return true;
    }

    try {
        const res = await limiter.get(channel);
        const remaining = res ? res.remainingPoints : config.rateLimits[channel];

        // Update metrics
        rateLimitRemaining.set({ channel }, remaining);

        return remaining > 0;
    } catch (error) {
        logger.error(`Rate limit check failed for ${channel}:`, error);
        return true; // Allow on error
    }
}

// Consume a rate limit point
export async function consumeRateLimit(channel) {
    const limiter = limiters[channel];
    if (!limiter) return;

    try {
        const res = await limiter.consume(channel);
        rateLimitRemaining.set({ channel }, res.remainingPoints);
        return res;
    } catch (error) {
        if (error.remainingPoints !== undefined) {
            // Rate limit exceeded
            throw new Error('RATE_LIMIT_EXCEEDED');
        }
        logger.error(`Rate limit consume failed for ${channel}:`, error);
        throw error;
    }
}

// Get current rate limit status
export async function getRateLimitStatus(channel) {
    const limiter = limiters[channel];
    if (!limiter) return null;

    try {
        const res = await limiter.get(channel);
        return {
            channel,
            limit: config.rateLimits[channel],
            remaining: res ? res.remainingPoints : config.rateLimits[channel],
            resetAt: res ? new Date(Date.now() + res.msBeforeNext) : null,
        };
    } catch (error) {
        logger.error(`Failed to get rate limit status for ${channel}:`, error);
        return null;
    }
}

// Get status for all channels
export async function getAllRateLimitStatus() {
    const statuses = {};

    for (const channel of Object.keys(limiters)) {
        statuses[channel] = await getRateLimitStatus(channel);
    }

    return statuses;
}
