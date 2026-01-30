import twilio from 'twilio';
import config from '../config/index.js';
import { logger } from '../utils/logger.js';

let twilioClient = null;

function getClient() {
    if (twilioClient) return twilioClient;

    if (config.twilio.accountSid && config.twilio.authToken) {
        twilioClient = twilio(config.twilio.accountSid, config.twilio.authToken);
        logger.info('SMS provider: Twilio');
    } else {
        // Development mode - mock client
        twilioClient = {
            messages: {
                create: async (options) => {
                    logger.info('SMS (dev mode):', JSON.stringify(options, null, 2));
                    return { sid: `dev-sms-${Date.now()}` };
                }
            }
        };
        logger.info('SMS provider: Development mode (console)');
    }

    return twilioClient;
}

export async function sendSMS(notification) {
    const client = getClient();

    try {
        // Validate phone number format
        const phoneNumber = notification.recipient;
        if (!phoneNumber.startsWith('+')) {
            throw new Error('Phone number must include country code (e.g., +1234567890)');
        }

        const message = await client.messages.create({
            body: notification.body,
            from: config.twilio.phoneNumber || '+10000000000',
            to: phoneNumber,
        });

        logger.info(`SMS sent to ${notification.recipient}, sid: ${message.sid}`);

        return {
            success: true,
            messageId: message.sid,
            provider: 'twilio',
        };
    } catch (error) {
        logger.error(`Failed to send SMS to ${notification.recipient}:`, error);
        throw error;
    }
}

// Check Twilio connection
export async function verifyTwilioConnection() {
    const client = getClient();

    if (client.api) {
        try {
            // Just verify we can hit the API
            await client.api.accounts(config.twilio.accountSid).fetch();
            logger.info('Twilio connection verified');
            return true;
        } catch (error) {
            logger.error('Twilio connection failed:', error);
            return false;
        }
    }

    return true; // Dev mode
}
