import { Router } from 'express';
import { z } from 'zod';
import { Notification, NotificationLog } from '../db/models.js';
import { addNotificationJob } from '../jobs/queues.js';
import { logger } from '../utils/logger.js';

export const notificationRoutes = Router();

// Validation schema
const createNotificationSchema = z.object({
    channel: z.enum(['email', 'sms', 'push']),
    recipient: z.string().min(1),
    subject: z.string().optional(),
    body: z.string().min(1),
    title: z.string().optional(), // for push notifications
    from: z.string().optional(),
    data: z.record(z.any()).optional(), // for push notification payload
    metadata: z.record(z.any()).optional(),
    scheduledAt: z.string().datetime().optional(),
});

// Create notification
notificationRoutes.post('/', async (req, res) => {
    try {
        // Validate input
        const validationResult = createNotificationSchema.safeParse(req.body);
        if (!validationResult.success) {
            return res.status(400).json({
                error: 'Validation failed',
                details: validationResult.error.flatten()
            });
        }

        const data = validationResult.data;

        // Extra validation for specific channels
        if (data.channel === 'email' && !data.subject) {
            return res.status(400).json({
                error: 'Subject is required for email notifications'
            });
        }

        if (data.channel === 'push' && !data.title) {
            // Use body as title if not provided
            data.title = data.body.substring(0, 50);
        }

        // Create notification record
        const notification = await Notification.create({
            channel: data.channel,
            recipient: data.recipient,
            subject: data.subject || data.title,
            body: data.body,
            metadata: {
                ...data.metadata,
                from: data.from,
                pushData: data.data,
            },
            scheduledAt: data.scheduledAt,
        });

        // Log creation
        await NotificationLog.create(notification.id, 'created', {
            channel: data.channel,
            recipient: data.recipient,
        });

        // Add to processing queue
        const delay = data.scheduledAt
            ? new Date(data.scheduledAt).getTime() - Date.now()
            : 0;

        await addNotificationJob(notification, delay > 0 ? delay : undefined);

        logger.info(`Notification created: ${notification.id}`);

        // Emit to dashboard
        const io = req.app.get('io');
        if (io) {
            io.emit('notification:created', notification);
        }

        res.status(201).json({
            id: notification.id,
            channel: notification.channel,
            status: notification.status,
            createdAt: notification.created_at,
        });

    } catch (error) {
        logger.error('Failed to create notification:', error);
        res.status(500).json({ error: 'Failed to create notification' });
    }
});

// Get notification by ID
notificationRoutes.get('/:id', async (req, res) => {
    try {
        const notification = await Notification.findById(req.params.id);

        if (!notification) {
            return res.status(404).json({ error: 'Notification not found' });
        }

        // Get logs
        const logs = await NotificationLog.findByNotificationId(req.params.id);

        res.json({
            ...notification,
            logs,
        });

    } catch (error) {
        logger.error('Failed to get notification:', error);
        res.status(500).json({ error: 'Failed to get notification' });
    }
});

// List notifications
notificationRoutes.get('/', async (req, res) => {
    try {
        const { status, channel, limit, offset, startDate, endDate } = req.query;

        const notifications = await Notification.findAll({
            status,
            channel,
            limit: parseInt(limit) || 50,
            offset: parseInt(offset) || 0,
            startDate,
            endDate,
        });

        res.json({
            data: notifications,
            count: notifications.length,
        });

    } catch (error) {
        logger.error('Failed to list notifications:', error);
        res.status(500).json({ error: 'Failed to list notifications' });
    }
});

// Retry a failed notification
notificationRoutes.post('/:id/retry', async (req, res) => {
    try {
        const notification = await Notification.findById(req.params.id);

        if (!notification) {
            return res.status(404).json({ error: 'Notification not found' });
        }

        if (notification.status !== 'failed') {
            return res.status(400).json({
                error: 'Only failed notifications can be retried'
            });
        }

        // Reset status and attempts
        const updated = await Notification.updateStatus(notification.id, 'pending', {
            attempts: 0,
            lastError: null,
        });

        // Log retry
        await NotificationLog.create(notification.id, 'manual_retry', {
            previousStatus: notification.status,
            previousAttempts: notification.attempts,
        });

        // Add back to queue
        await addNotificationJob(updated);

        logger.info(`Notification retry queued: ${notification.id}`);

        // Emit to dashboard
        const io = req.app.get('io');
        if (io) {
            io.emit('notification:updated', updated);
        }

        res.json({
            id: updated.id,
            status: updated.status,
            message: 'Notification queued for retry',
        });

    } catch (error) {
        logger.error('Failed to retry notification:', error);
        res.status(500).json({ error: 'Failed to retry notification' });
    }
});

// Bulk create notifications
notificationRoutes.post('/bulk', async (req, res) => {
    try {
        const { notifications } = req.body;

        if (!Array.isArray(notifications) || notifications.length === 0) {
            return res.status(400).json({ error: 'notifications array is required' });
        }

        if (notifications.length > 100) {
            return res.status(400).json({ error: 'Maximum 100 notifications per bulk request' });
        }

        const results = [];
        const errors = [];

        for (let i = 0; i < notifications.length; i++) {
            const data = notifications[i];

            try {
                const validationResult = createNotificationSchema.safeParse(data);
                if (!validationResult.success) {
                    errors.push({ index: i, error: validationResult.error.flatten() });
                    continue;
                }

                const notification = await Notification.create({
                    channel: data.channel,
                    recipient: data.recipient,
                    subject: data.subject,
                    body: data.body,
                    metadata: data.metadata,
                });

                await addNotificationJob(notification);
                results.push({ index: i, id: notification.id });

            } catch (err) {
                errors.push({ index: i, error: err.message });
            }
        }

        res.status(201).json({
            created: results.length,
            failed: errors.length,
            results,
            errors,
        });

    } catch (error) {
        logger.error('Failed to bulk create notifications:', error);
        res.status(500).json({ error: 'Failed to bulk create notifications' });
    }
});
