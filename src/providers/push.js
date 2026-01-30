import admin from 'firebase-admin';
import config from '../config/index.js';
import { logger } from '../utils/logger.js';

let firebaseApp = null;
let messaging = null;

function initializeFirebase() {
    if (firebaseApp) return messaging;

    if (config.firebase.projectId && config.firebase.privateKey && config.firebase.clientEmail) {
        firebaseApp = admin.initializeApp({
            credential: admin.credential.cert({
                projectId: config.firebase.projectId,
                privateKey: config.firebase.privateKey,
                clientEmail: config.firebase.clientEmail,
            }),
        });
        messaging = admin.messaging();
        logger.info('Push provider: Firebase');
    } else {
        // Development mode - mock messaging
        messaging = {
            send: async (message) => {
                logger.info('Push (dev mode):', JSON.stringify(message, null, 2));
                return `dev-push-${Date.now()}`;
            }
        };
        logger.info('Push provider: Development mode (console)');
    }

    return messaging;
}

export async function sendPush(notification) {
    const fcm = initializeFirebase();

    try {
        const message = {
            token: notification.recipient,
            notification: {
                title: notification.subject || notification.metadata?.title || 'Notification',
                body: notification.body,
            },
            data: notification.metadata?.pushData || {},
        };

        // Add Android-specific config
        message.android = {
            priority: 'high',
            notification: {
                channelId: 'default',
                priority: 'high',
                defaultSound: true,
            },
        };

        // Add iOS-specific config
        message.apns = {
            payload: {
                aps: {
                    alert: {
                        title: message.notification.title,
                        body: message.notification.body,
                    },
                    sound: 'default',
                    badge: 1,
                },
            },
        };

        const messageId = await fcm.send(message);

        logger.info(`Push sent to ${notification.recipient}, messageId: ${messageId}`);

        return {
            success: true,
            messageId,
            provider: 'firebase',
        };
    } catch (error) {
        logger.error(`Failed to send push to ${notification.recipient}:`, error);

        // Check for specific Firebase errors
        if (error.code === 'messaging/registration-token-not-registered') {
            throw new Error('Invalid device token - user may have uninstalled the app');
        }

        throw error;
    }
}

// Verify Firebase connection
export async function verifyFirebaseConnection() {
    initializeFirebase();

    if (firebaseApp) {
        try {
            // Just verify we can access the app
            const name = firebaseApp.name;
            logger.info(`Firebase app "${name}" initialized`);
            return true;
        } catch (error) {
            logger.error('Firebase initialization failed:', error);
            return false;
        }
    }

    return true; // Dev mode
}
