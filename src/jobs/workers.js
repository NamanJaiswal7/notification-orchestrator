import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import config from '../config/index.js';
import { logger } from '../utils/logger.js';
import { Notification, NotificationLog } from '../db/models.js';
import { sendEmail } from '../providers/email.js';
import { sendSMS } from '../providers/sms.js';
import { sendPush } from '../providers/push.js';
import { checkRateLimit, consumeRateLimit } from '../services/rateLimiter.js';
import { notificationsTotal, notificationDuration } from '../utils/metrics.js';

let emailWorker = null;
let smsWorker = null;
let pushWorker = null;

const workerOptions = {
    concurrency: 10,
    limiter: {
        max: 100,
        duration: 1000, // per second
    },
};

async function processNotification(job, sendFn, channel) {
    const startTime = Date.now();
    const notification = job.data;

    logger.info(`Processing ${channel} notification: ${notification.id}`);

    try {
        // Check rate limit before processing
        const canProceed = await checkRateLimit(channel);
        if (!canProceed) {
            logger.warn(`Rate limit exceeded for ${channel}, delaying job`);
            throw new Error('RATE_LIMIT_EXCEEDED');
        }

        // Update status to processing
        await Notification.updateStatus(notification.id, 'processing');
        await NotificationLog.create(notification.id, 'processing_started', {
            attempt: job.attemptsMade + 1,
        });

        // Consume rate limit point
        await consumeRateLimit(channel);

        // Send the notification
        const result = await sendFn(notification);

        // Mark as delivered
        await Notification.updateStatus(notification.id, 'delivered', {
            providerMessageId: result.messageId,
            attempts: job.attemptsMade + 1,
        });

        await NotificationLog.create(notification.id, 'delivered', {
            messageId: result.messageId,
            duration: Date.now() - startTime,
        });

        // Update metrics
        notificationsTotal.inc({ channel, status: 'delivered' });
        notificationDuration.observe({ channel }, (Date.now() - startTime) / 1000);

        logger.info(`Notification delivered: ${notification.id}`);
        return result;

    } catch (error) {
        logger.error(`Failed to process ${channel} notification ${notification.id}:`, error);

        const attempts = job.attemptsMade + 1;
        const maxAttempts = notification.max_attempts || config.retry.maxAttempts;

        await NotificationLog.create(notification.id, 'failed_attempt', {
            attempt: attempts,
            error: error.message,
        });

        // Check if we've exhausted retries
        if (attempts >= maxAttempts) {
            await Notification.updateStatus(notification.id, 'failed', {
                lastError: error.message,
                attempts,
            });

            await NotificationLog.create(notification.id, 'permanently_failed', {
                totalAttempts: attempts,
                error: error.message,
            });

            notificationsTotal.inc({ channel, status: 'failed' });
            logger.error(`Notification permanently failed: ${notification.id}`);
        } else {
            await Notification.updateStatus(notification.id, 'pending', {
                lastError: error.message,
                attempts,
            });
        }

        // Rethrow to trigger retry with backoff
        throw error;
    }
}

function calculateBackoff(attemptsMade) {
    // Custom exponential backoff: 30s, 2m, 10m, 1h, 4h
    const delays = config.retry.delays;
    const index = Math.min(attemptsMade, delays.length - 1);
    return delays[index];
}

export async function startWorkers() {
    const connection = new IORedis(config.redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
    });

    // Email worker
    emailWorker = new Worker(
        'email-notifications',
        async (job) => processNotification(job, sendEmail, 'email'),
        {
            ...workerOptions,
            connection,
            settings: {
                backoffStrategy: calculateBackoff,
            },
        }
    );

    emailWorker.on('completed', (job) => {
        logger.info(`Email job completed: ${job.id}`);
    });

    emailWorker.on('failed', (job, err) => {
        logger.error(`Email job failed: ${job?.id}`, err);
    });

    // SMS worker
    smsWorker = new Worker(
        'sms-notifications',
        async (job) => processNotification(job, sendSMS, 'sms'),
        {
            ...workerOptions,
            connection,
            settings: {
                backoffStrategy: calculateBackoff,
            },
        }
    );

    smsWorker.on('completed', (job) => {
        logger.info(`SMS job completed: ${job.id}`);
    });

    smsWorker.on('failed', (job, err) => {
        logger.error(`SMS job failed: ${job?.id}`, err);
    });

    // Push worker
    pushWorker = new Worker(
        'push-notifications',
        async (job) => processNotification(job, sendPush, 'push'),
        {
            ...workerOptions,
            connection,
            settings: {
                backoffStrategy: calculateBackoff,
            },
        }
    );

    pushWorker.on('completed', (job) => {
        logger.info(`Push job completed: ${job.id}`);
    });

    pushWorker.on('failed', (job, err) => {
        logger.error(`Push job failed: ${job?.id}`, err);
    });

    logger.info('All workers started');
}

export async function stopWorkers() {
    await Promise.all([
        emailWorker?.close(),
        smsWorker?.close(),
        pushWorker?.close(),
    ]);
    logger.info('All workers stopped');
}
