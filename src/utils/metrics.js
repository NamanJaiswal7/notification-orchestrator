import client from 'prom-client';

// Create a Registry
const register = new client.Registry();

// Add default metrics
client.collectDefaultMetrics({ register });

// Custom metrics
export const notificationsTotal = new client.Counter({
    name: 'notifications_total',
    help: 'Total number of notifications by channel and status',
    labelNames: ['channel', 'status'],
    registers: [register],
});

export const notificationDuration = new client.Histogram({
    name: 'notification_duration_seconds',
    help: 'Time taken to process notifications',
    labelNames: ['channel'],
    buckets: [0.1, 0.5, 1, 2, 5, 10],
    registers: [register],
});

export const queueSize = new client.Gauge({
    name: 'queue_size',
    help: 'Current queue size by channel',
    labelNames: ['channel'],
    registers: [register],
});

export const rateLimitRemaining = new client.Gauge({
    name: 'rate_limit_remaining',
    help: 'Remaining rate limit capacity by channel',
    labelNames: ['channel'],
    registers: [register],
});

export function setupMetrics(app) {
    app.get('/metrics', async (req, res) => {
        try {
            res.set('Content-Type', register.contentType);
            res.end(await register.metrics());
        } catch (error) {
            res.status(500).end(error.message);
        }
    });
}

export { register };
