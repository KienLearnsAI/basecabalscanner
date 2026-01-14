# Base Pump Scanner

Scans Base chain tokens every 30 minutes to detect price/volume anomalies that indicate potential early pumps. Sends alerts via Telegram.

## Features

- Fetches Base chain pairs from DexScreener API
- Filters by market cap ($1M-$50M) and liquidity (>$50K)
- Detects pumps based on multiple signals (price change, volume, volume spike)
- Sends formatted Telegram alerts with links
- Deduplicates alerts (max 1 per token per 24h)
- Persists alert history to JSON file

## Filter Criteria

Tokens must pass ALL base filters:
- Chain: Base
- Market cap: $1M to $50M
- Liquidity: >$50K

AND must trigger at least 2 of 3 signals:
- 6-hour price change >= +30%
- 24-hour volume >= $300,000
- Volume spike: current 24h volume >= 5x previous 24h volume

## Setup

### 1. Install Dependencies

```bash
cd base-pump-scanner
npm install
```

### 2. Create Telegram Bot

1. Open Telegram and search for `@BotFather`
2. Send `/newbot` and follow the prompts
3. Copy the bot token (looks like `123456789:ABCdefGHIjklMNOpqrsTUVwxyz`)

### 3. Get Your Chat ID

1. Start a chat with your new bot (send any message)
2. Open `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
3. Find `"chat":{"id":123456789}` - that number is your chat ID

For group chats:
1. Add the bot to your group
2. Send a message in the group
3. Check getUpdates - group IDs are negative numbers

### 4. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your values:
```
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=123456789
SCAN_INTERVAL=1800000
```

### 5. Run

```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## Alert Format

```
🔥 PUMP DETECTED: $TOKEN
💰 Market Cap: $5.2M
📈 6h: +45.2% | 24h: +120.5%
📊 24h Volume: $450.0K (6.2x spike)
💧 Liquidity: $125.0K
🔗 DexScreener
🔗 Basescan
Detected: 2024-01-15 14:30:00 UTC
```

## Deployment

### Railway

1. Push to GitHub
2. Connect repo to Railway
3. Add environment variables in Railway dashboard
4. Deploy

### Render

1. Create new Web Service
2. Connect GitHub repo
3. Set build command: `npm install`
4. Set start command: `npm start`
5. Add environment variables

### Docker (optional)

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
CMD ["npm", "start"]
```

## File Structure

```
base-pump-scanner/
├── src/
│   ├── index.js        # Main scanner loop
│   ├── dexscreener.js  # DexScreener API client
│   ├── telegram.js     # Telegram notifications
│   ├── storage.js      # Alert persistence
│   └── filters.js      # Pump detection logic
├── data/
│   └── alerts.json     # Alert history (auto-created)
├── .env                # Environment config
├── .env.example        # Example config
├── package.json
└── README.md
```

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `TELEGRAM_BOT_TOKEN` | - | Telegram bot token from BotFather |
| `TELEGRAM_CHAT_ID` | - | Chat ID to send alerts to |
| `SCAN_INTERVAL` | 1800000 | Scan interval in ms (30 min) |

## Notes

- Scanner runs without Telegram configured (monitor mode)
- Alerts are stored for 7 days then auto-cleaned
- DexScreener API is free with rate limits
- If rate limited, scanner retries after 5 minutes
