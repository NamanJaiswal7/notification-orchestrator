import { pool } from './index.js';
import { Notification } from './models.js';
import { logger } from '../utils/logger.js';
import { nanoid } from 'nanoid';

const sampleRecipients = {
    email: [
        'john.doe@example.com',
        'jane.smith@example.com',
        'support@company.com',
        'user123@gmail.com',
    ],
    sms: [
        '+14155551234',
        '+447911123456',
        '+33612345678',
    ],
    push: [
        'device_token_' + nanoid(32),
        'device_token_' + nanoid(32),
        'device_token_' + nanoid(32),
    ],
};

const sampleSubjects = [
    'Welcome to our platform!',
    'Your order has shipped',
    'Password reset request',
    'New message from John',
    'Weekly newsletter',
    'Payment confirmation',
];

const sampleBodies = {
    email: [
        '<h1>Welcome!</h1><p>Thanks for signing up. We\'re excited to have you on board.</p>',
        '<p>Your order #12345 has been shipped and is on its way!</p>',
        '<p>Click here to reset your password. This link expires in 24 hours.</p>',
    ],
    sms: [
        'Your verification code is 123456',
        'Your order has been delivered!',
        'Reminder: Your appointment is tomorrow at 2pm',
    ],
    push: [
        'You have a new message',
        'Your delivery is arriving in 10 minutes',
        'Flash sale starting now - 50% off!',
    ],
};

const statuses = ['pending', 'processing', 'delivered', 'failed'];

async function seed() {
    logger.info('Starting database seeding...');

    try {
        // Generate sample notifications
        const channels = ['email', 'sms', 'push'];
        const notifications = [];

        for (let i = 0; i < 50; i++) {
            const channel = channels[Math.floor(Math.random() * channels.length)];
            const status = statuses[Math.floor(Math.random() * statuses.length)];
            const recipients = sampleRecipients[channel];
            const bodies = sampleBodies[channel];

            const notification = {
                id: `notif_${nanoid(16)}`,
                channel,
                recipient: recipients[Math.floor(Math.random() * recipients.length)],
                subject: channel === 'email' ? sampleSubjects[Math.floor(Math.random() * sampleSubjects.length)] : null,
                body: bodies[Math.floor(Math.random() * bodies.length)],
                status,
                attempts: status === 'delivered' ? 1 : status === 'failed' ? 5 : 0,
                max_attempts: 5,
                metadata: JSON.stringify({ seeded: true }),
                created_at: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000), // Last 24 hours
            };

            if (status === 'delivered') {
                notification.delivered_at = new Date(notification.created_at.getTime() + Math.random() * 5000);
            }

            if (status === 'failed') {
                notification.last_error = 'Simulated failure for seed data';
            }

            notifications.push(notification);
        }

        // Insert notifications
        for (const n of notifications) {
            await pool.query(
                `INSERT INTO notifications 
          (id, channel, recipient, subject, body, status, attempts, max_attempts, metadata, created_at, delivered_at, last_error)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (id) DO NOTHING`,
                [n.id, n.channel, n.recipient, n.subject, n.body, n.status, n.attempts, n.max_attempts, n.metadata, n.created_at, n.delivered_at, n.last_error]
            );
        }

        logger.info(`Seeded ${notifications.length} sample notifications`);
        logger.info('Seeding complete!');

    } catch (error) {
        logger.error('Seeding failed:', error);
        throw error;
    }
}

// Run if called directly
seed()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
