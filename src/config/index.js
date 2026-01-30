const config = {
    // Server
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',

    // Database
    databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/notifications',

    // Redis
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

    // Email - SendGrid
    sendgrid: {
        apiKey: process.env.SENDGRID_API_KEY,
    },

    // Email - SMTP
    smtp: {
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
        from: process.env.SMTP_FROM || 'noreply@example.com',
    },

    // SMS - Twilio
    twilio: {
        accountSid: process.env.TWILIO_ACCOUNT_SID,
        authToken: process.env.TWILIO_AUTH_TOKEN,
        phoneNumber: process.env.TWILIO_PHONE_NUMBER,
    },

    // Push - Firebase
    firebase: {
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    },

    // Rate Limits (per minute)
    rateLimits: {
        email: parseInt(process.env.RATE_LIMIT_EMAIL || '100', 10),
        sms: parseInt(process.env.RATE_LIMIT_SMS || '50', 10),
        push: parseInt(process.env.RATE_LIMIT_PUSH || '500', 10),
    },

    // Retry Configuration
    retry: {
        maxAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS || '5', 10),
        backoffType: process.env.RETRY_BACKOFF_TYPE || 'exponential',
        // Delays in milliseconds
        delays: [30000, 120000, 600000, 3600000, 14400000], // 30s, 2m, 10m, 1h, 4h
    },

    // Logging
    logLevel: process.env.LOG_LEVEL || 'info',
};

export default config;
