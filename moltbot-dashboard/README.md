# 🦞 Clawdbot Agent Pager for TRMNL

> **"Do I need to do something?"** — Ambient AI agent monitoring on e-ink

Built from scratch for the **Zed x TRMNL Hackathon** (Berlin, January 2026)

![Built with Zed](https://img.shields.io/badge/Built%20with-Zed-blue)
![TRMNL](https://img.shields.io/badge/TRMNL-Plugin-black)
![License](https://img.shields.io/badge/license-MIT-green)

## The Problem

When you have AI agents running tasks in the background (coding, chatting, automating), you're constantly context-switching to check: "Is it done? Did it fail? Does it need me?"

## The Solution

A glanceable e-ink display that answers one question: **"Do I need to do something right now?"**

- **WORKING** — All agents running fine, go back to your focus work
- **BLOCKED** — An agent needs your input + shows the exact message + QR deep-links to fix it
- **STUCK** — An agent hasn't progressed in 10+ minutes
- **WARNING** — Context window near limit, needs summarization
- **COST** — Real-time spend tracking so you don't burn money

This is an **"agent pager"** — it only interrupts you when necessary.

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

Server runs at `http://localhost:3007`

### 2. Expose to Internet

For TRMNL to poll your server, expose it publicly:

```bash
# Option A: ngrok
ngrok http 3007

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

## How It Works

The dashboard connects to your **Clawdbot gateway** via CLI:

```bash
clawdbot gateway call status --json
```

This returns real-time data about all active sessions, token usage, context window status, and more. The dashboard:

1. **Caches** data for 8 seconds to prevent request pileups
2. **Sorts sessions by urgency** (errors → blocked → stuck → running → idle)
3. **Calculates costs** using real model pricing (Claude Sonnet, Haiku, etc.)
4. **Deep-links QR codes** directly to blocked sessions for instant action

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

## Key Features

- ✅ **Real data** from Clawdbot gateway (not mock)
- ✅ **Actionable "Next Action"** banner — tells you exactly what to do
- ✅ **Smart QR deep-linking** — scans go directly to blocked sessions
- ✅ **E-ink optimized** — high contrast, no gray backgrounds
- ✅ **Session priority sorting** — most urgent sessions shown first
- ✅ **Cost tracking** — real-time spend with model-specific pricing
- ✅ **Snapshot caching** — reliable polling, no request pileups

## License

MIT

---

Built with Zed at the Zed x TRMNL Hackathon, Berlin 2026 🦞
