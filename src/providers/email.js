import nodemailer from 'nodemailer';
import config from '../config/index.js';
import { logger } from '../utils/logger.js';

let transporter = null;

function getTransporter() {
    if (transporter) return transporter;

    // Use SendGrid if API key is provided
    if (config.sendgrid.apiKey) {
        transporter = nodemailer.createTransport({
            host: 'smtp.sendgrid.net',
            port: 587,
            auth: {
                user: 'apikey',
                pass: config.sendgrid.apiKey,
            },
        });
        logger.info('Email provider: SendGrid');
    }
    // Otherwise use SMTP config
    else if (config.smtp.host) {
        transporter = nodemailer.createTransport({
            host: config.smtp.host,
            port: config.smtp.port,
            secure: config.smtp.port === 465,
            auth: {
                user: config.smtp.user,
                pass: config.smtp.pass,
            },
        });
        logger.info('Email provider: SMTP');
    }
    // Development mode - use ethereal/console
    else {
        transporter = {
            sendMail: async (options) => {
                logger.info('Email (dev mode):', JSON.stringify(options, null, 2));
                return { messageId: `dev-${Date.now()}` };
            }
        };
        logger.info('Email provider: Development mode (console)');
    }

    return transporter;
}

export async function sendEmail(notification) {
    const transport = getTransporter();

    const mailOptions = {
        from: notification.metadata?.from || config.smtp.from,
        to: notification.recipient,
        subject: notification.subject,
        html: notification.body,
        // Also include plain text version
        text: notification.body.replace(/<[^>]*>/g, ''),
    };

    try {
        const result = await transport.sendMail(mailOptions);

        logger.info(`Email sent to ${notification.recipient}, messageId: ${result.messageId}`);

        return {
            success: true,
            messageId: result.messageId,
            provider: config.sendgrid.apiKey ? 'sendgrid' : 'smtp',
        };
    } catch (error) {
        logger.error(`Failed to send email to ${notification.recipient}:`, error);
        throw error;
    }
}

// Verify connection on startup
export async function verifyEmailConnection() {
    const transport = getTransporter();

    if (transport.verify) {
        try {
            await transport.verify();
            logger.info('Email connection verified');
            return true;
        } catch (error) {
            logger.error('Email connection failed:', error);
            return false;
        }
    }

    return true; // Dev mode
}
