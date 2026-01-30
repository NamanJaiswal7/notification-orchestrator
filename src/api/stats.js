import { Router } from 'express';
import { Notification } from '../db/models.js';
import { getQueueStats } from '../jobs/queues.js';
import { logger } from '../utils/logger.js';

export const statsRoutes = Router();

// Get overall stats
statsRoutes.get('/', async (req, res) => {
    try {
        const stats = await Notification.getStats();
        const queueStats = await getQueueStats();

        // Aggregate by channel
        const byChannel = {};
        const byStatus = {};

        for (const row of stats) {
            // By channel
            if (!byChannel[row.channel]) {
                byChannel[row.channel] = { total: 0, delivered: 0, failed: 0, pending: 0 };
            }
            byChannel[row.channel][row.status] = parseInt(row.count);
            byChannel[row.channel].total += parseInt(row.count);

            // By status
            if (!byStatus[row.status]) {
                byStatus[row.status] = 0;
            }
            byStatus[row.status] += parseInt(row.count);
        }

        // Calculate totals
        const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
        const delivered = byStatus.delivered || 0;
        const failed = byStatus.failed || 0;
        const pending = byStatus.pending || 0;
        const processing = byStatus.processing || 0;

        res.json({
            summary: {
                total,
                delivered,
                failed,
                pending,
                processing,
                deliveryRate: total > 0 ? ((delivered / total) * 100).toFixed(2) : 0,
            },
            byChannel,
            byStatus,
            queues: queueStats,
        });

    } catch (error) {
        logger.error('Failed to get stats:', error);
        res.status(500).json({ error: 'Failed to get stats' });
    }
});

// Get hourly stats for charts
statsRoutes.get('/hourly', async (req, res) => {
    try {
        const hours = parseInt(req.query.hours) || 24;
        const stats = await Notification.getHourlyStats(hours);

        // Group by hour
        const hourlyData = {};

        for (const row of stats) {
            const hour = row.hour.toISOString();
            if (!hourlyData[hour]) {
                hourlyData[hour] = {
                    hour,
                    total: 0,
                    delivered: 0,
                    failed: 0,
                    email: 0,
                    sms: 0,
                    push: 0,
                };
            }
            hourlyData[hour][row.status] = (hourlyData[hour][row.status] || 0) + parseInt(row.count);
            hourlyData[hour][row.channel] = (hourlyData[hour][row.channel] || 0) + parseInt(row.count);
            hourlyData[hour].total += parseInt(row.count);
        }

        // Convert to array and sort
        const data = Object.values(hourlyData).sort((a, b) =>
            new Date(a.hour) - new Date(b.hour)
        );

        res.json({ data });

    } catch (error) {
        logger.error('Failed to get hourly stats:', error);
        res.status(500).json({ error: 'Failed to get hourly stats' });
    }
});

// Get channel-specific stats
statsRoutes.get('/channel/:channel', async (req, res) => {
    try {
        const { channel } = req.params;

        if (!['email', 'sms', 'push'].includes(channel)) {
            return res.status(400).json({ error: 'Invalid channel' });
        }

        const stats = await Notification.getStats();
        const channelStats = stats.filter(s => s.channel === channel);

        const result = {
            channel,
            total: 0,
            delivered: 0,
            failed: 0,
            pending: 0,
            processing: 0,
        };

        for (const row of channelStats) {
            result[row.status] = parseInt(row.count);
            result.total += parseInt(row.count);
        }

        result.deliveryRate = result.total > 0
            ? ((result.delivered / result.total) * 100).toFixed(2)
            : 0;

        res.json(result);

    } catch (error) {
        logger.error('Failed to get channel stats:', error);
        res.status(500).json({ error: 'Failed to get channel stats' });
    }
});
