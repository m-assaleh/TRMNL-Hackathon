# 🦞 Moltbot Dashboard for TRMNL

> Real-time monitoring of your Moltbot AI assistant on a beautiful e-ink display

Built for the **Zed x TRMNL Hackathon** (January 2026)

![Moltbot](https://img.shields.io/badge/Moltbot-Dashboard-orange)
![TRMNL](https://img.shields.io/badge/TRMNL-Plugin-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## What is this?

[Moltbot](https://clawd.bot) (formerly Clawdbot) is the viral open-source AI assistant that connects Claude/GPT to WhatsApp, Telegram, Discord, and more. This TRMNL plugin gives you a **glanceable dashboard** of your Moltbot activity:

- 🟢 **Gateway Status** — Is your AI assistant online?
- 📱 **Channel Health** — WhatsApp, Telegram, Discord, Slack status
- 💬 **Active Sessions** — Who's chatting with your AI?
- 📊 **Token Usage** — Track your AI costs at a glance
- ⚡ **Agent Status** — Idle, thinking, or executing?

## Screenshots

```
┌─────────────────────────────────────┐
│ 🦞 Moltbot              just now    │
├─────────────────────────────────────┤
│ GATEWAY   CHANNELS  SESSIONS TOKENS │
│ Online    3/4       4        78.8K↑ │
│ 2h 0m     connected active   44.7K↓ │
├─────────────────────────────────────┤
│ [WA ●] [TG ●] [DC ○] [SL ●]        │
├─────────────────────────────────────┤
│ 😴 Clawd              4 sessions    │
│ claude-3-5-sonnet                   │
├─────────────────────────────────────┤
│ RECENT ACTIVITY                     │
│ WA Alice        47 msgs    3m ago   │
│ "Thanks, that's exactly..."         │
│ TG Bob          23 msgs    7m ago   │
│ "Can you check my calen..."         │
└─────────────────────────────────────┘
```

## Quick Start

### 1. Run the Dashboard Server

```bash
# Clone and install
git clone https://github.com/YOUR_USERNAME/moltbot-trmnl
cd moltbot-trmnl
pnpm install

# Start the server
pnpm dev
```

Server runs at `http://localhost:3000`

### 2. Expose to Internet

For TRMNL to poll your server, expose it publicly:

```bash
# Option A: ngrok
ngrok http 3000

# Option B: Deploy to Railway/Render/Fly.io
```

### 3. Configure TRMNL Plugin

1. Go to [usetrmnl.com/plugins/my](https://usetrmnl.com/plugins/my)
2. Create a new **Private Plugin**
3. Set **Strategy** to `Polling`
4. Set **Polling URL** to `https://YOUR_SERVER/api/trmnl`
5. Copy the contents of `trmnl-plugin/full.liquid` into the markup editor
6. Save and add to your playlist!

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /` | Dashboard web UI |
| `GET /api/trmnl` | JSON data for TRMNL polling |

### Sample API Response

```json
{
  "gateway_status": "Online",
  "gateway_uptime": "2h 0m",
  "channels_connected": 3,
  "channels_total": 4,
  "channels": [
    { "type": "whatsapp", "status": "connected", "icon": "WA" },
    { "type": "telegram", "status": "connected", "icon": "TG" }
  ],
  "session_count": 4,
  "total_tokens_in": "78.8K",
  "total_tokens_out": "44.7K",
  "sessions": [
    {
      "contact": "Alice",
      "channel": "whatsapp",
      "message_count": 47,
      "last_message": "Thanks, that's exactly...",
      "last_activity": "3m ago"
    }
  ],
  "agents": [
    {
      "name": "Clawd",
      "status": "idle",
      "model": "claude-3-5-sonnet",
      "active_sessions": 4
    }
  ],
  "updated_at": "just now"
}
```

## Connecting to Real Moltbot

Currently using mock data. To connect to your actual Moltbot gateway:

1. Ensure Moltbot gateway is running (`moltbot gateway`)
2. Update `src/moltbot.ts` to use the WebSocket client
3. The gateway runs at `ws://localhost:18789`

```typescript
// TODO: Implement real Moltbot connection
const client = new MoltbotClient({ host: 'localhost', port: 18789 });
await client.connect();
const status = await client.request('system-status');
```

## Tech Stack

- **[Hono](https://hono.dev)** — Fast web framework
- **[TRMNL](https://usetrmnl.com)** — E-ink display platform
- **[Moltbot](https://clawd.bot)** — AI assistant we're monitoring
- **TypeScript** — Type safety
- **Pico CSS** — Minimal styling for dashboard

## Project Structure

```
moltbot-dashboard/
├── src/
│   ├── index.ts      # Hono server + routes
│   └── moltbot.ts    # Moltbot client & types
├── trmnl-plugin/
│   ├── full.liquid           # Full-screen layout
│   ├── half_horizontal.liquid # Half layout
│   └── settings.yml          # Plugin config
├── package.json
└── README.md
```

## Roadmap

- [ ] Real Moltbot WebSocket integration
- [ ] Historical token usage chart
- [ ] Cost estimation ($)
- [ ] Notification support (urgent messages)
- [ ] Multi-agent support

## License

MIT

---

Built with 🦞 at the Zed x TRMNL Hackathon, Berlin 2026
