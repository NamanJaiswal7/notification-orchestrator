import 'dotenv/config';
import { logger } from './utils/logger.js';
import { initializeDatabase } from './db/index.js';
import { startWorkers } from './jobs/workers.js';

async function start() {
    try {
        logger.info('Starting notification workers...');

        // Initialize database connection
        await initializeDatabase();
        logger.info('Database connected');

        // Start the workers
        await startWorkers();
        logger.info('Workers started and processing jobs');

    } catch (error) {
        logger.error('Failed to start workers:', error);
        process.exit(1);
    }
}

start();

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down workers');
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('SIGINT received, shutting down workers');
    process.exit(0);
});
