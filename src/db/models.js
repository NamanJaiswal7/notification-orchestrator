import { query } from './index.js';
import { nanoid } from 'nanoid';

// Notification model methods
export const Notification = {
    async create(data) {
        const id = `notif_${nanoid(16)}`;
        const result = await query(
            `INSERT INTO notifications 
        (id, channel, recipient, subject, body, metadata, status, max_attempts, scheduled_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
            [
                id,
                data.channel,
                data.recipient,
                data.subject || null,
                data.body,
                JSON.stringify(data.metadata || {}),
                data.status || 'pending',
                data.maxAttempts || 5,
                data.scheduledAt || null
            ]
        );
        return result.rows[0];
    },

    async findById(id) {
        const result = await query(
            'SELECT * FROM notifications WHERE id = $1',
            [id]
        );
        return result.rows[0] || null;
    },

    async findAll({ status, channel, limit = 50, offset = 0, startDate, endDate }) {
        let sql = 'SELECT * FROM notifications WHERE 1=1';
        const params = [];
        let paramIndex = 1;

        if (status) {
            sql += ` AND status = $${paramIndex++}`;
            params.push(status);
        }

        if (channel) {
            sql += ` AND channel = $${paramIndex++}`;
            params.push(channel);
        }

        if (startDate) {
            sql += ` AND created_at >= $${paramIndex++}`;
            params.push(startDate);
        }

        if (endDate) {
            sql += ` AND created_at <= $${paramIndex++}`;
            params.push(endDate);
        }

        sql += ` ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`;
        params.push(limit, offset);

        const result = await query(sql, params);
        return result.rows;
    },

    async updateStatus(id, status, additionalData = {}) {
        const updates = ['status = $2', 'updated_at = NOW()'];
        const params = [id, status];
        let paramIndex = 3;

        if (status === 'processing') {
            updates.push('processed_at = NOW()');
        }

        if (status === 'delivered') {
            updates.push('delivered_at = NOW()');
        }

        if (additionalData.attempts !== undefined) {
            updates.push(`attempts = $${paramIndex++}`);
            params.push(additionalData.attempts);
        }

        if (additionalData.lastError !== undefined) {
            updates.push(`last_error = $${paramIndex++}`);
            params.push(additionalData.lastError);
        }

        if (additionalData.providerMessageId !== undefined) {
            updates.push(`provider_message_id = $${paramIndex++}`);
            params.push(additionalData.providerMessageId);
        }

        const sql = `UPDATE notifications SET ${updates.join(', ')} WHERE id = $1 RETURNING *`;
        const result = await query(sql, params);
        return result.rows[0];
    },

    async incrementAttempts(id) {
        const result = await query(
            `UPDATE notifications 
       SET attempts = attempts + 1, updated_at = NOW() 
       WHERE id = $1 
       RETURNING *`,
            [id]
        );
        return result.rows[0];
    },

    async getStats() {
        const result = await query(`
      SELECT 
        channel,
        status,
        COUNT(*) as count
      FROM notifications
      WHERE created_at >= NOW() - INTERVAL '24 hours'
      GROUP BY channel, status
    `);
        return result.rows;
    },

    async getHourlyStats(hours = 24) {
        const result = await query(`
      SELECT 
        date_trunc('hour', created_at) as hour,
        channel,
        status,
        COUNT(*) as count
      FROM notifications
      WHERE created_at >= NOW() - INTERVAL '${hours} hours'
      GROUP BY hour, channel, status
      ORDER BY hour DESC
    `);
        return result.rows;
    }
};

// Notification log methods
export const NotificationLog = {
    async create(notificationId, event, details = {}) {
        const result = await query(
            `INSERT INTO notification_logs (notification_id, event, details)
       VALUES ($1, $2, $3)
       RETURNING *`,
            [notificationId, event, JSON.stringify(details)]
        );
        return result.rows[0];
    },

    async findByNotificationId(notificationId) {
        const result = await query(
            `SELECT * FROM notification_logs 
       WHERE notification_id = $1 
       ORDER BY created_at ASC`,
            [notificationId]
        );
        return result.rows;
    }
};
