import pg from 'pg';
import config from '../config/index.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

export const pool = new Pool({
    connectionString: config.databaseUrl,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Handle pool errors
pool.on('error', (err) => {
    logger.error('Unexpected database pool error:', err);
});

export async function initializeDatabase() {
    const client = await pool.connect();
    try {
        // Test connection
        await client.query('SELECT NOW()');
        logger.info('Database connection established');
    } finally {
        client.release();
    }
}

export async function query(text, params) {
    const start = Date.now();
    const result = await pool.query(text, params);
    const duration = Date.now() - start;

    if (duration > 1000) {
        logger.warn(`Slow query (${duration}ms): ${text}`);
    }

    return result;
}

export default { pool, query, initializeDatabase };
