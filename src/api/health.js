import { Router } from 'express';
import { pool } from '../db/index.js';
import { getRedisConnection } from '../jobs/queues.js';

export const healthRoutes = Router();

healthRoutes.get('/', async (req, res) => {
    const checks = {
        status: 'ok',
        timestamp: new Date().toISOString(),
        services: {
            database: { status: 'unknown' },
            redis: { status: 'unknown' },
        }
    };

    // Check database
    try {
        await pool.query('SELECT 1');
        checks.services.database = { status: 'healthy' };
    } catch (error) {
        checks.services.database = {
            status: 'unhealthy',
            error: error.message
        };
        checks.status = 'degraded';
    }

    // Check Redis
    try {
        const redis = getRedisConnection();
        if (redis) {
            await redis.ping();
            checks.services.redis = { status: 'healthy' };
        } else {
            checks.services.redis = { status: 'not_initialized' };
            checks.status = 'degraded';
        }
    } catch (error) {
        checks.services.redis = {
            status: 'unhealthy',
            error: error.message
        };
        checks.status = 'degraded';
    }

    const statusCode = checks.status === 'ok' ? 200 : 503;
    res.status(statusCode).json(checks);
});

// Liveness probe - just confirms the service is running
healthRoutes.get('/live', (req, res) => {
    res.json({ status: 'alive' });
});

// Readiness probe - confirms the service can handle requests
healthRoutes.get('/ready', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({ status: 'ready' });
    } catch (error) {
        res.status(503).json({ status: 'not_ready', error: error.message });
    }
});
