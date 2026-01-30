# Notification Orchestrator

A queue-based notification service that handles email, SMS, and push notifications. Built this because I got tired of juggling multiple notification providers and wanted something that just works.

## What it does

- **Multi-channel delivery** - Email (SendGrid/SMTP), SMS (Twilio), Push (Firebase)
- **Smart queuing** - BullMQ handles the heavy lifting, retries failed jobs automatically
- **Rate limiting** - Won't hammer provider APIs (learned that lesson the hard way)
- **Delivery tracking** - Know exactly what got delivered and what didn't
- **Dashboard** - React-based UI to monitor everything in real-time

## Tech Stack

- **Backend**: Node.js + Express
- **Queue**: BullMQ (Redis-backed)
- **Database**: PostgreSQL
- **Frontend**: React + Vite
- **Containerization**: Docker Compose

## Quick Start

### Prerequisites

You'll need these installed:
- Node.js 18+
- Docker & Docker Compose
- Redis (or use the Docker setup)
- PostgreSQL (or use the Docker setup)

### The easy way (Docker)

```bash
# Clone and go
git clone <your-repo>
cd notification-orchestrator

# Copy the env file and fill in your details
cp .env.example .env

# Spin everything up
docker-compose up -d

# Run migrations
npm run db:migrate

# You're good to go
```

Dashboard lives at `http://localhost:5173`
API is at `http://localhost:3000`

### The manual way

If you prefer running things locally:

```bash
# Install dependencies
npm install

# Set up your env
cp .env.example .env
# Edit .env with your database/redis connection strings

# Run migrations
npm run db:migrate

# Start the backend
npm run dev

# In another terminal, start the dashboard
cd dashboard
npm install
npm run dev
```

## Project Structure

```
├── src/
│   ├── api/              # Express routes
│   ├── config/           # App configuration
│   ├── db/               # Database models & migrations
│   ├── jobs/             # BullMQ job processors
│   ├── providers/        # Email/SMS/Push provider integrations
│   ├── services/         # Business logic
│   └── utils/            # Helper functions
├── dashboard/            # React frontend
├── docker-compose.yml
└── package.json
```

## Configuration

All config goes in `.env`. Here's what you need:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/notifications

# Redis (for BullMQ)
REDIS_URL=redis://localhost:6379

# Email Provider (pick one)
SENDGRID_API_KEY=your_key_here
# or
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your_user
SMTP_PASS=your_pass

# SMS (Twilio)
TWILIO_ACCOUNT_SID=your_sid
TWILIO_AUTH_TOKEN=your_token
TWILIO_PHONE_NUMBER=+1234567890

# Push (Firebase)
FIREBASE_PROJECT_ID=your_project
FIREBASE_PRIVATE_KEY=your_key
FIREBASE_CLIENT_EMAIL=your_email

# Rate Limits (per minute)
RATE_LIMIT_EMAIL=100
RATE_LIMIT_SMS=50
RATE_LIMIT_PUSH=500
```

## API Usage

### Send a notification

```bash
curl -X POST http://localhost:3000/api/notifications \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "email",
    "recipient": "user@example.com",
    "subject": "Hello!",
    "body": "This is a test notification",
    "metadata": {
      "userId": "123",
      "campaign": "welcome"
    }
  }'
```

### Available channels

**Email**
```json
{
  "channel": "email",
  "recipient": "user@example.com",
  "subject": "Subject line",
  "body": "HTML or plain text body",
  "from": "optional@override.com"
}
```

**SMS**
```json
{
  "channel": "sms",
  "recipient": "+1234567890",
  "body": "Your message here"
}
```

**Push**
```json
{
  "channel": "push",
  "recipient": "device_token_here",
  "title": "Notification title",
  "body": "Notification body",
  "data": { "custom": "payload" }
}
```

### Check notification status

```bash
curl http://localhost:3000/api/notifications/{id}
```

Returns:
```json
{
  "id": "notif_abc123",
  "channel": "email",
  "status": "delivered",
  "recipient": "user@example.com",
  "createdAt": "2024-01-15T10:30:00Z",
  "deliveredAt": "2024-01-15T10:30:02Z",
  "attempts": 1
}
```

### List notifications

```bash
curl "http://localhost:3000/api/notifications?status=failed&channel=sms&limit=50"
```

## Retry Logic

Failed notifications get retried with exponential backoff:

- 1st retry: 30 seconds
- 2nd retry: 2 minutes
- 3rd retry: 10 minutes
- 4th retry: 1 hour
- 5th retry: 4 hours

After 5 attempts, the notification is marked as `failed` and won't retry automatically. You can manually retry from the dashboard or via API.

## Rate Limiting

Each channel has its own rate limit (configurable in `.env`). When you hit the limit, notifications queue up and process when the limit resets.

The dashboard shows current rate limit status for each channel.

## Dashboard Features

- **Overview** - Total sent, failed, pending at a glance
- **Real-time updates** - WebSocket-powered, no refresh needed
- **Filtering** - By channel, status, date range
- **Details** - Click any notification to see full history
- **Manual retry** - One-click retry for failed notifications
- **Stats** - Delivery rates, avg processing time, peak hours

## Running Tests

```bash
# Unit tests
npm test

# Integration tests (needs Docker)
npm run test:integration

# Watch mode
npm run test:watch
```

## Deployment

### Docker

The included `docker-compose.yml` is production-ready. Just update the env vars and:

```bash
docker-compose -f docker-compose.yml up -d
```

### Manual

1. Set up PostgreSQL and Redis
2. Set all env variables
3. Run `npm run build`
4. Run `npm run db:migrate`
5. Start with `npm start`

For the dashboard:
```bash
cd dashboard
npm run build
# Serve the dist folder with nginx or similar
```

## Monitoring

The app exposes Prometheus metrics at `/metrics`:

- `notifications_total` - Counter by channel and status
- `notification_duration_seconds` - Processing time histogram
- `queue_size` - Current queue depth by channel
- `rate_limit_remaining` - Available capacity per channel

## Troubleshooting

**Notifications stuck in pending**
- Check Redis connection
- Make sure the worker process is running (`npm run worker`)

**High failure rate**
- Check provider credentials in `.env`
- Look at the error messages in the dashboard
- Verify recipient formats (email format, phone number with country code)

**Rate limit errors from provider**
- Lower your rate limits in `.env`
- You might be hitting the provider's limits, not ours

## Contributing

PRs welcome! Just:
1. Fork it
2. Create a feature branch
3. Write tests
4. Make sure `npm run lint` passes
5. Submit a PR

## License

MIT - do whatever you want with it.

---

Built with ☕ and probably too many late nights.
