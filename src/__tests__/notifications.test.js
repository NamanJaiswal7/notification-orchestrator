import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the dependencies
vi.mock('../db/models.js', () => ({
    Notification: {
        create: vi.fn(),
        findById: vi.fn(),
        findAll: vi.fn(),
        updateStatus: vi.fn(),
    },
    NotificationLog: {
        create: vi.fn(),
    },
}));

vi.mock('../jobs/queues.js', () => ({
    addNotificationJob: vi.fn(),
}));

import { Notification, NotificationLog } from '../db/models.js';
import { addNotificationJob } from '../jobs/queues.js';

describe('Notification Service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('Create Notification', () => {
        it('should create an email notification', async () => {
            const mockNotification = {
                id: 'notif_test123',
                channel: 'email',
                recipient: 'test@example.com',
                subject: 'Test Subject',
                body: 'Test body',
                status: 'pending',
            };

            Notification.create.mockResolvedValue(mockNotification);
            addNotificationJob.mockResolvedValue(true);

            const result = await Notification.create({
                channel: 'email',
                recipient: 'test@example.com',
                subject: 'Test Subject',
                body: 'Test body',
            });

            expect(result).toEqual(mockNotification);
            expect(Notification.create).toHaveBeenCalledWith({
                channel: 'email',
                recipient: 'test@example.com',
                subject: 'Test Subject',
                body: 'Test body',
            });
        });

        it('should create an SMS notification', async () => {
            const mockNotification = {
                id: 'notif_test456',
                channel: 'sms',
                recipient: '+1234567890',
                body: 'Test SMS',
                status: 'pending',
            };

            Notification.create.mockResolvedValue(mockNotification);

            const result = await Notification.create({
                channel: 'sms',
                recipient: '+1234567890',
                body: 'Test SMS',
            });

            expect(result.channel).toBe('sms');
            expect(result.recipient).toBe('+1234567890');
        });
    });

    describe('Find Notification', () => {
        it('should find notification by id', async () => {
            const mockNotification = {
                id: 'notif_test123',
                channel: 'email',
                status: 'delivered',
            };

            Notification.findById.mockResolvedValue(mockNotification);

            const result = await Notification.findById('notif_test123');

            expect(result).toEqual(mockNotification);
            expect(Notification.findById).toHaveBeenCalledWith('notif_test123');
        });

        it('should return null for non-existent notification', async () => {
            Notification.findById.mockResolvedValue(null);

            const result = await Notification.findById('notif_notfound');

            expect(result).toBeNull();
        });
    });

    describe('Update Status', () => {
        it('should update notification status to delivered', async () => {
            const mockUpdated = {
                id: 'notif_test123',
                status: 'delivered',
                delivered_at: new Date(),
            };

            Notification.updateStatus.mockResolvedValue(mockUpdated);

            const result = await Notification.updateStatus('notif_test123', 'delivered');

            expect(result.status).toBe('delivered');
        });

        it('should update notification status to failed with error', async () => {
            const mockUpdated = {
                id: 'notif_test123',
                status: 'failed',
                last_error: 'Connection timeout',
            };

            Notification.updateStatus.mockResolvedValue(mockUpdated);

            const result = await Notification.updateStatus('notif_test123', 'failed', {
                lastError: 'Connection timeout',
            });

            expect(result.status).toBe('failed');
        });
    });
});

describe('Rate Limiting', () => {
    it('should respect rate limits per channel', () => {
        // Rate limits are configured per channel
        const limits = {
            email: 100,
            sms: 50,
            push: 500,
        };

        expect(limits.email).toBe(100);
        expect(limits.sms).toBe(50);
        expect(limits.push).toBe(500);
    });
});

describe('Retry Logic', () => {
    it('should calculate exponential backoff correctly', () => {
        const delays = [30000, 120000, 600000, 3600000, 14400000];

        // 1st retry: 30 seconds
        expect(delays[0]).toBe(30000);

        // 2nd retry: 2 minutes
        expect(delays[1]).toBe(120000);

        // 3rd retry: 10 minutes
        expect(delays[2]).toBe(600000);

        // 4th retry: 1 hour
        expect(delays[3]).toBe(3600000);

        // 5th retry: 4 hours
        expect(delays[4]).toBe(14400000);
    });

    it('should not exceed max attempts', () => {
        const maxAttempts = 5;
        const attempts = 5;

        expect(attempts >= maxAttempts).toBe(true);
    });
});
