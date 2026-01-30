import { pool } from './index.js';
import { logger } from '../utils/logger.js';

const migrations = [
    {
        name: '001_create_notifications_table',
        sql: `
      CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(32) PRIMARY KEY,
        channel VARCHAR(20) NOT NULL,
        recipient VARCHAR(255) NOT NULL,
        subject VARCHAR(500),
        body TEXT NOT NULL,
        metadata JSONB DEFAULT '{}',
        status VARCHAR(20) DEFAULT 'pending',
        attempts INTEGER DEFAULT 0,
        max_attempts INTEGER DEFAULT 5,
        last_error TEXT,
        provider_message_id VARCHAR(255),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        scheduled_at TIMESTAMP WITH TIME ZONE,
        processed_at TIMESTAMP WITH TIME ZONE,
        delivered_at TIMESTAMP WITH TIME ZONE
      );

      CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
      CREATE INDEX IF NOT EXISTS idx_notifications_channel ON notifications(channel);
      CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);
      CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient);
    `
    },
    {
        name: '002_create_notification_logs_table',
        sql: `
      CREATE TABLE IF NOT EXISTS notification_logs (
        id SERIAL PRIMARY KEY,
        notification_id VARCHAR(32) REFERENCES notifications(id) ON DELETE CASCADE,
        event VARCHAR(50) NOT NULL,
        details JSONB DEFAULT '{}',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_notification_logs_notification_id ON notification_logs(notification_id);
    `
    },
    {
        name: '003_create_rate_limits_table',
        sql: `
      CREATE TABLE IF NOT EXISTS rate_limit_stats (
        id SERIAL PRIMARY KEY,
        channel VARCHAR(20) NOT NULL,
        window_start TIMESTAMP WITH TIME ZONE NOT NULL,
        count INTEGER DEFAULT 0,
        UNIQUE(channel, window_start)
      );

      CREATE INDEX IF NOT EXISTS idx_rate_limit_stats_channel ON rate_limit_stats(channel);
    `
    },
    {
        name: '004_create_migrations_table',
        sql: `
      CREATE TABLE IF NOT EXISTS migrations (
        name VARCHAR(255) PRIMARY KEY,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `
    }
];

async function runMigrations() {
    const client = await pool.connect();

    try {
        // Ensure migrations table exists first
        await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        name VARCHAR(255) PRIMARY KEY,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);

        for (const migration of migrations) {
            // Check if already run
            const { rows } = await client.query(
                'SELECT name FROM migrations WHERE name = $1',
                [migration.name]
            );

            if (rows.length === 0) {
                logger.info(`Running migration: ${migration.name}`);
                await client.query(migration.sql);
                await client.query(
                    'INSERT INTO migrations (name) VALUES ($1)',
                    [migration.name]
                );
                logger.info(`Completed migration: ${migration.name}`);
            } else {
                logger.info(`Skipping migration (already run): ${migration.name}`);
            }
        }

        logger.info('All migrations completed');
    } catch (error) {
        logger.error('Migration failed:', error);
        throw error;
    } finally {
        client.release();
    }
}

// Run if called directly
runMigrations()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
