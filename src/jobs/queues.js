import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import config from '../config/index.js';
import { logger } from '../utils/logger.js';
import { queueSize } from '../utils/metrics.js';

let redisConnection = null;
let emailQueue = null;
let smsQueue = null;
let pushQueue = null;

// Queue configuration with retry settings
const defaultJobOptions = {
    attempts: config.retry.maxAttempts,
    backoff: {
        type: 'custom',
    },
    removeOnComplete: {
        age: 24 * 3600, // Keep completed jobs for 24 hours
        count: 1000,
    },
    removeOnFail: {
        age: 7 * 24 * 3600, // Keep failed jobs for 7 days
    },
};

export function getRedisConnection() {
    return redisConnection;
}

export async function initializeQueues() {
    // Create Redis connection
    redisConnection = new IORedis(config.redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
    });

    redisConnection.on('error', (err) => {
        logger.error('Redis connection error:', err);
    });

    redisConnection.on('connect', () => {
        logger.info('Redis connected');
    });

    // Create queues for each channel
    emailQueue = new Queue('email-notifications', {
        connection: redisConnection,
        defaultJobOptions,
    });

    smsQueue = new Queue('sms-notifications', {
        connection: redisConnection,
        defaultJobOptions,
    });

    pushQueue = new Queue('push-notifications', {
        connection: redisConnection,
        defaultJobOptions,
    });

    logger.info('Notification queues initialized');
}

export async function addNotificationJob(notification, delay) {
    const queue = getQueueByChannel(notification.channel);

    if (!queue) {
        throw new Error(`Unknown channel: ${notification.channel}`);
    }

    const jobOptions = {
        jobId: notification.id,
        delay,
    };

    await queue.add('send-notification', notification, jobOptions);
    logger.info(`Job added to ${notification.channel} queue: ${notification.id}`);
}

function getQueueByChannel(channel) {
    switch (channel) {
        case 'email':
            return emailQueue;
        case 'sms':
            return smsQueue;
        case 'push':
            return pushQueue;
        default:
            return null;
    }
}

export async function getQueueStats() {
    const stats = {};

    for (const [name, queue] of [['email', emailQueue], ['sms', smsQueue], ['push', pushQueue]]) {
        if (queue) {
            const [waiting, active, delayed, failed] = await Promise.all([
                queue.getWaitingCount(),
                queue.getActiveCount(),
                queue.getDelayedCount(),
                queue.getFailedCount(),
            ]);

            stats[name] = { waiting, active, delayed, failed };

            // Update Prometheus metrics
            queueSize.set({ channel: name }, waiting + active + delayed);
        }
    }

    return stats;
}

export { emailQueue, smsQueue, pushQueue };
