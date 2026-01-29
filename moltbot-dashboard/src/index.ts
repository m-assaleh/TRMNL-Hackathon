import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { html, raw } from "hono/html";
import {
  getSnapshotCached,
  getRealSnapshot,
  getSessionMessages,
  formatTokens,
  formatRelativeTime,
  formatUptime,
  getStateLabel,
  calculateCost,
  formatCost,
  type MoltbotSnapshot,
  type SessionState,
} from "./moltbot";
import QRCode from "qrcode";
import { networkInterfaces } from "os";

// Get local network IP for QR code
function getLocalIp(): string {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "127.0.0.1";
}

const app = new Hono();

// Enable CORS for TRMNL to fetch data
app.use("/*", cors());

// Skip ngrok browser warning
app.use("/*", async (c, next) => {
  await next();
  c.res.headers.set("ngrok-skip-browser-warning", "true");
});

// Dashboard HTML page - Vibe Coder Command Center
app.get("/", async (c) => {
  const snapshot = await getSnapshotCached();
  const topAlert = snapshot.alerts[0];

  return c.html(html`
    <!DOCTYPE html>
    <html lang="en" data-theme="dark">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>🦞 Moltbot Command Center</title>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/@picocss/pico@2/css/pico.min.css"
        />
        <style>
          :root {
            --success: #22c55e;
            --warning: #f59e0b;
            --error: #ef4444;
            --neutral: #6b7280;
            --orange: #f97316;
          }
          .banner {
            padding: 1rem 1.5rem;
            border-radius: 8px;
            margin-bottom: 1.5rem;
            display: flex;
            align-items: center;
            gap: 1rem;
          }
          .banner.healthy {
            background: linear-gradient(135deg, #052e16 0%, #14532d 100%);
            border: 1px solid var(--success);
          }
          .banner.warning {
            background: linear-gradient(135deg, #1c1917 0%, #422006 100%);
            border: 1px solid var(--warning);
          }
          .banner.critical {
            background: linear-gradient(135deg, #1c1917 0%, #450a0a 100%);
            border: 1px solid var(--error);
          }
          .banner h2 {
            margin: 0;
            font-size: 1.25rem;
          }
          .stats-row {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 1rem;
            margin-bottom: 2rem;
          }
          .stat-box {
            text-align: center;
            padding: 1rem;
            background: var(--pico-card-background-color);
            border-radius: 8px;
          }
          .stat-box .number {
            font-size: 2.5rem;
            font-weight: 700;
            line-height: 1;
          }
          .stat-box .label {
            font-size: 0.75rem;
            opacity: 0.6;
            text-transform: uppercase;
          }
          .stat-box.attention .number {
            color: var(--error);
          }
          .session-card {
            padding: 1rem 1.25rem;
            margin-bottom: 0.75rem;
            border-radius: 8px;
            background: var(--pico-card-background-color);
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .session-card.running {
            border-left: 4px solid var(--success);
          }
          .session-card.done {
            border-left: 4px solid var(--success);
            background: #1c1917;
          }
          .session-card.error,
          .session-card.needs_you {
            border-left: 4px solid var(--error);
            background: #1f1315;
          }
          .session-card.context_risk {
            border-left: 4px solid var(--orange);
            background: #1c1917;
          }
          .session-card.idle {
            border-left: 4px solid var(--neutral);
          }
          .session-info {
            display: flex;
            flex-direction: column;
            gap: 0.25rem;
          }
          .session-name {
            font-weight: 600;
            font-size: 1.1rem;
            display: flex;
            align-items: center;
            gap: 0.5rem;
          }
          .session-meta {
            font-size: 0.85rem;
            opacity: 0.6;
          }
          .session-stats {
            text-align: right;
          }
          .session-stats .context {
            font-size: 0.9rem;
          }
          .session-stats .context.warning {
            color: var(--warning);
          }
          .session-stats .context.critical {
            color: var(--error);
          }
          .session-stats .tokens {
            font-size: 0.8rem;
            opacity: 0.5;
          }
          .state-badge {
            font-size: 0.7rem;
            padding: 0.2rem 0.5rem;
            border-radius: 4px;
            font-weight: 600;
          }
          .state-badge.running {
            background: #14532d;
            color: #86efac;
          }
          .state-badge.done {
            background: #14532d;
            color: #86efac;
          }
          .state-badge.error,
          .state-badge.needs_you {
            background: #450a0a;
            color: #fca5a5;
          }
          .state-badge.context_risk {
            background: #431407;
            color: #fdba74;
          }
          .state-badge.idle {
            background: #1f2937;
            color: #9ca3af;
          }
          .alerts-section {
            margin-top: 1rem;
            padding: 1rem;
            background: #1c1917;
            border-radius: 8px;
          }
          .alert-item {
            padding: 0.5rem 0;
            display: flex;
            align-items: center;
            gap: 0.5rem;
            font-size: 0.9rem;
          }
          .alert-item.critical {
            color: #fca5a5;
          }
          .alert-item.warning {
            color: #fcd34d;
          }
          .channel-row {
            display: flex;
            gap: 0.5rem;
            margin-top: 1rem;
          }
          .channel-chip {
            padding: 0.4rem 0.8rem;
            background: var(--pico-card-background-color);
            border-radius: 6px;
            font-size: 0.85rem;
            display: flex;
            align-items: center;
            gap: 0.4rem;
          }
          .channel-chip .dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
          }
          .channel-chip .dot.connected {
            background: var(--success);
          }
          .channel-chip .dot.disconnected {
            background: var(--neutral);
          }
          header {
            margin-bottom: 1.5rem;
          }
          header h1 {
            margin-bottom: 0.25rem;
          }
        </style>
        <script>
          setTimeout(() => location.reload(), 15000);
        </script>
      </head>
      <body>
        <main class="container">
          <header>
            <h1>🦞 Moltbot Command Center</h1>
            <p><small>Vibe coder's AI agent monitor</small></p>
          </header>

          <!-- Status Banner -->
          <div
            class="banner ${snapshot.summary.healthy
              ? "healthy"
              : topAlert?.level || "warning"}"
          >
            <span style="font-size: 1.5rem"
              >${snapshot.summary.healthy
                ? "✓"
                : topAlert?.level === "critical"
                  ? "⚠"
                  : "⚡"}</span
            >
            <h2>
              ${snapshot.summary.healthy
                ? `All ${snapshot.summary.running || snapshot.sessions.length} agents healthy`
                : topAlert?.message || "Needs attention"}
            </h2>
          </div>

          <!-- Stats Row -->
          <div class="stats-row">
            <div class="stat-box">
              <div class="number" style="color: var(--success)">
                ${snapshot.summary.running}
              </div>
              <div class="label">Running</div>
            </div>
            <div
              class="stat-box ${snapshot.summary.needsAttention > 0
                ? "attention"
                : ""}"
            >
              <div class="number">${snapshot.summary.needsAttention}</div>
              <div class="label">Need Attention</div>
            </div>
            <div class="stat-box">
              <div class="number">${snapshot.sessions.length}</div>
              <div class="label">Total Sessions</div>
            </div>
            <div class="stat-box">
              <div
                class="number"
                style="color: ${snapshot.gateway.connected
                  ? "var(--success)"
                  : "var(--error)"}; font-size: 1.5rem"
              >
                ${snapshot.gateway.connected ? "Online" : "Offline"}
              </div>
              <div class="label">Gateway</div>
            </div>
          </div>

          <!-- Sessions -->
          <section>
            <h2 style="margin-bottom: 1rem">Agent Sessions</h2>
            ${raw(
              snapshot.sessions.length === 0
                ? '<p style="opacity: 0.5; text-align: center; padding: 2rem">No active sessions</p>'
                : snapshot.sessions
                    .map(
                      (s) => `
                <a href="/session/${s.id}" style="text-decoration: none; color: inherit;">
                  <div class="session-card ${s.state}" style="cursor: pointer; transition: transform 0.1s;">
                    <div class="session-info">
                      <div class="session-name">
                        <span>${getStateEmoji(s.state)}</span>
                        ${s.contact}
                        <span class="state-badge ${s.state}">${s.state.toUpperCase().replace("_", " ")}</span>
                      </div>
                      <div class="session-meta">
                        ${formatRelativeTime(s.lastActivity)}
                        ${s.tokenDelta ? ` • Δ${s.tokenDelta > 0 ? "+" : ""}${formatTokens(s.tokenDelta)}` : ""}
                        • ${s.model}
                      </div>
                    </div>
                    <div class="session-stats">
                      ${
                        s.contextPercent > 70
                          ? `<div class="context ${s.contextPercent > 90 ? "critical" : "warning"}">CTX ${s.contextPercent}%</div>`
                          : ""
                      }
                      <div class="tokens">${formatTokens(s.tokenUsage?.total || 0)} tokens →</div>
                    </div>
                  </div>
                </a>
              `,
                    )
                    .join(""),
            )}
          </section>

          <!-- Alerts -->
          ${raw(
            snapshot.alerts.length > 0
              ? `
            <section class="alerts-section">
              <strong style="opacity: 0.6; font-size: 0.8rem">ALERTS</strong>
              ${snapshot.alerts
                .slice(0, 5)
                .map(
                  (a) => `
                <div class="alert-item ${a.level}">
                  <span>${a.level === "critical" ? "⚠" : a.level === "warning" ? "⚡" : "ℹ"}</span>
                  ${a.message}
                </div>
              `,
                )
                .join("")}
            </section>
          `
              : "",
          )}

          <!-- Channels -->
          <div class="channel-row">
            ${raw(
              snapshot.channels
                .map(
                  (ch) => `
              <div class="channel-chip">
                ${getChannelEmoji(ch.type)}
                <span style="text-transform: capitalize">${ch.type}</span>
                <span class="dot ${ch.status}"></span>
              </div>
            `,
                )
                .join(""),
            )}
            <div style="margin-left: auto; opacity: 0.6; font-size: 0.85rem">
              ${snapshot.channels.some((c) => c.status === "connected")
                ? "✓ Can notify you"
                : "✗ No notify channel"}
            </div>
          </div>

          <footer
            style="text-align: center; opacity: 0.5; margin-top: 2rem; font-size: 0.85rem"
          >
            Updated ${formatRelativeTime(snapshot.timestamp)} • Auto-refresh 15s
          </footer>
        </main>
      </body>
    </html>
  `);
});

// Session detail page
app.get("/session/:id", async (c) => {
  const sessionId = c.req.param("id");
  const messages = await getSessionMessages(sessionId);
  const snapshot = await getRealSnapshot();
  const session = snapshot.sessions.find((s) => s.id === sessionId);

  return c.html(html`
    <!DOCTYPE html>
    <html lang="en" data-theme="dark">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>🦞 Session: ${session?.contact || sessionId}</title>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/@picocss/pico@2/css/pico.min.css"
        />
        <style>
          :root {
            --success: #22c55e;
            --warning: #f59e0b;
            --error: #ef4444;
          }
          .back-link {
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
            margin-bottom: 1rem;
            opacity: 0.7;
          }
          .back-link:hover {
            opacity: 1;
          }
          .session-header {
            padding: 1.5rem;
            background: var(--pico-card-background-color);
            border-radius: 8px;
            margin-bottom: 1.5rem;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .message {
            padding: 1rem 1.25rem;
            margin-bottom: 0.75rem;
            border-radius: 8px;
            max-width: 85%;
          }
          .message.user {
            background: #1e3a5f;
            margin-left: auto;
            border-bottom-right-radius: 4px;
          }
          .message.assistant {
            background: var(--pico-card-background-color);
            border-bottom-left-radius: 4px;
          }
          .message-role {
            font-size: 0.75rem;
            opacity: 0.6;
            margin-bottom: 0.25rem;
          }
          .message-content {
            white-space: pre-wrap;
            line-height: 1.5;
          }
          .message-meta {
            font-size: 0.75rem;
            opacity: 0.5;
            margin-top: 0.5rem;
          }
          .messages-container {
            display: flex;
            flex-direction: column;
            gap: 0.5rem;
          }
        </style>
      </head>
      <body>
        <main class="container">
          <a href="/" class="back-link">← Back to Command Center</a>

          <div class="session-header">
            <div>
              <h1 style="margin: 0; font-size: 1.5rem">
                ${session ? getStateEmoji(session.state) : "💬"}
                ${session?.contact || "Session"}
              </h1>
              <small style="opacity: 0.6"
                >${session?.model || "Unknown model"}</small
              >
            </div>
            <div style="text-align: right">
              <div style="font-size: 1.25rem; font-weight: 600">
                ${formatTokens(session?.tokenUsage?.total || 0)}
              </div>
              <small style="opacity: 0.6">total tokens</small>
            </div>
          </div>

          <h2 style="margin-bottom: 1rem">Recent Messages</h2>

          <div class="messages-container">
            ${raw(
              messages.length === 0
                ? '<p style="opacity: 0.5; text-align: center; padding: 2rem">No messages yet</p>'
                : messages
                    .map(
                      (m) => `
                <div class="message ${m.role}">
                  <div class="message-role">${m.role === "user" ? "👤 You" : "🦞 Clawd"}</div>
                  <div class="message-content">${escapeHtml(m.content)}</div>
                  <div class="message-meta">
                    ${formatRelativeTime(m.timestamp)}
                    ${m.tokens ? ` • ${m.tokens.total || 0} tokens` : ""}
                  </div>
                </div>
              `,
                    )
                    .join(""),
            )}
          </div>

          <footer
            style="text-align: center; opacity: 0.5; margin-top: 2rem; font-size: 0.85rem"
          >
            Showing last ${messages.length} messages
          </footer>
        </main>
      </body>
    </html>
  `);
});

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "<br>");
}

// API endpoint for TRMNL polling - Vibe Coder Command Center
app.get("/api/trmnl", async (c) => {
  const snapshot = await getRealSnapshot();

  // Top alert (most urgent)
  const topAlert = snapshot.alerts[0];

  const trmnlData = {
    // Summary banner
    status_banner: snapshot.summary.healthy
      ? `✓ All ${snapshot.summary.running || snapshot.sessions.length} agents healthy`
      : topAlert?.message || "Needs attention",
    banner_level: topAlert?.level || "info",

    // Quick stats
    running_count: snapshot.summary.running,
    attention_count: snapshot.summary.needsAttention,
    total_sessions: snapshot.sessions.length,

    // Gateway
    gateway_status: snapshot.gateway.connected ? "Online" : "Offline",
    gateway_uptime: snapshot.gateway.uptime
      ? formatUptime(snapshot.gateway.uptime)
      : "N/A",

    // Channels (for interrupt capability)
    has_interrupt_channel: snapshot.channels.some(
      (c) => c.status === "connected",
    ),
    channels: snapshot.channels.map((c) => ({
      type: c.type,
      status: c.status,
      icon: getChannelIcon(c.type),
    })),

    // Sessions with state info (top 5, sorted by urgency)
    sessions: snapshot.sessions.slice(0, 5).map((s) => ({
      contact: s.contact,
      state: s.state,
      state_label: getStateLabel(s.state),
      state_emoji: getStateEmoji(s.state),
      context_percent: s.contextPercent,
      context_display: s.contextPercent > 70 ? `${s.contextPercent}%` : null,
      token_delta: s.tokenDelta ? formatTokensDelta(s.tokenDelta) : null,
      last_update: formatRelativeTime(s.lastActivity),
      last_message: s.lastMessage ? {
        role: s.lastMessage.role,
        content: s.lastMessage.content,
      } : null,
      model: s.model,
      tokens_total: formatTokens(s.tokenUsage?.total || 0),
    })),

    // Alerts for display
    alerts: snapshot.alerts.slice(0, 3).map((a) => ({
      level: a.level,
      message: a.message,
    })),

    // Agents
    agents: snapshot.agents.map((a) => ({
      name: a.name,
      status: a.status,
      model: truncate(a.model, 20),
      active_sessions: a.activeSessions,
    })),

    updated_at: formatRelativeTime(snapshot.timestamp),
  };

  return c.json(trmnlData);
});

function getStateEmoji(state: SessionState): string {
  const emojis: Record<SessionState, string> = {
    running: "🟢",
    done: "✅",
    needs_you: "❎",
    error: "❎",
    context_risk: "🟠",
    idle: "⚪",
  };
  return emojis[state];
}

function formatTokensDelta(delta: number): string {
  if (delta === 0) return "—";
  const prefix = delta > 0 ? "+" : "";
  return prefix + formatTokens(delta);
}

function getChannelEmoji(type: string): string {
  const emojis: Record<string, string> = {
    whatsapp: "📱",
    telegram: "✈️",
    discord: "🎮",
    slack: "💼",
    imessage: "💬",
    signal: "🔒",
  };
  return emojis[type] || "💬";
}

function getChannelIcon(type: string): string {
  const icons: Record<string, string> = {
    whatsapp: "WA",
    telegram: "TG",
    discord: "DC",
    slack: "SL",
    imessage: "iM",
    signal: "SG",
  };
  return icons[type] || "??";
}

function getStatusEmoji(status: string): string {
  const emojis: Record<string, string> = {
    idle: "😴",
    thinking: "🤔",
    executing: "⚡",
    error: "❌",
  };
  return emojis[status] || "❓";
}

function truncate(str: string, len: number): string {
  if (str.length <= len) return str;
  return str.slice(0, len - 3) + "...";
}

// TRMNL Markup endpoint - "Agent Pager" Design
// Answers: "Do I need to do something? What exactly?"
app.get("/api/trmnl/markup", async (c) => {
  const snapshot = await getSnapshotCached();

  // Get the primary session (already sorted by urgency - errors/blocked first)
  const primarySession = snapshot.sessions[0];

  // Calculate total cost across all sessions
  const totalCost = snapshot.sessions.reduce((sum, s) => {
    const input = s.tokenUsage?.input || 0;
    const output = s.tokenUsage?.output || 0;
    return sum + calculateCost(input, output, s.model);
  }, 0);

  // Find blocked/error session for actionable "Next Action" display
  const blockedSession = snapshot.sessions.find(
    (s) => s.state === "needs_you" || s.state === "error",
  );
  const doneSession = snapshot.sessions.find((s) => s.state === "done");
  const contextRiskSession = snapshot.sessions.find(
    (s) => s.state === "context_risk",
  );

  // Get last message for blocked session (now included in API response)
  const blockedMessage = blockedSession?.lastMessage?.content || null;

  // Get proof of life - last activity across all sessions
  const lastActivity =
    snapshot.sessions.length > 0
      ? Math.min(...snapshot.sessions.map((s) => s.lastUpdateAgo))
      : null;
  const lastActivityText =
    lastActivity !== null
      ? lastActivity < 60
        ? `${lastActivity}s ago`
        : `${Math.floor(lastActivity / 60)}m ago`
      : "No activity";

  // QR code - deep link to blocked session if exists, otherwise dashboard
  let dashboardUrl = process.env.DASHBOARD_URL;
  let qrTarget = "dashboard";
  if (!dashboardUrl) {
    try {
      const ngrokRes = await fetch("http://127.0.0.1:4040/api/tunnels");
      const ngrokData = (await ngrokRes.json()) as {
        tunnels: { public_url: string }[];
      };
      const ngrokUrl = ngrokData.tunnels[0]?.public_url;
      const { readFileSync } = await import("fs");
      const config = JSON.parse(
        readFileSync(`${process.env.HOME}/.clawdbot/clawdbot.json`, "utf-8"),
      );
      const token = config.gateway?.auth?.token;

      // Deep link to blocked session for instant action
      if (blockedSession) {
        dashboardUrl = token
          ? `${ngrokUrl}/session/${blockedSession.id}?token=${token}`
          : `${ngrokUrl}/session/${blockedSession.id}`;
        qrTarget = "session";
      } else {
        dashboardUrl = token ? `${ngrokUrl}?token=${token}` : ngrokUrl;
      }
    } catch {
      dashboardUrl = `http://${getLocalIp()}:3007`;
    }
  }

  const qrDataUrl = await QRCode.toDataURL(dashboardUrl, {
    width: 80,
    margin: 0,
    color: { dark: "#000000", light: "#ffffff" },
  });

  // Sessions already sorted by recency from API (latest first)
  const latestSession = snapshot.sessions[0];

  // Build blocker info (secondary, shown as small badge if exists)
  let blockerBadge: string | null = null;
  if (blockedSession) {
    if (blockedSession.aborted) {
      blockerBadge = `⚠ ${blockedSession.contact} aborted`;
    } else if (blockedSession.state === "error") {
      blockerBadge = `⚠ ${blockedSession.contact} error`;
    } else if (blockedSession.state === "context_risk") {
      blockerBadge = `⚠ ${blockedSession.contact} ctx ${blockedSession.contextPercent}%`;
    }
  }

  // Hero is always based on latest activity
  let heroText: string;
  let heroDetail: string;
  let statusBadge: string;

  if (!snapshot.gateway.connected) {
    statusBadge = "○ OFFLINE";
    heroText = "Gateway not running";
    heroDetail = "Run: clawdbot gateway";
  } else if (latestSession) {
    const timeAgo =
      latestSession.lastUpdateAgo < 60
        ? `${latestSession.lastUpdateAgo}s ago`
        : `${Math.floor(latestSession.lastUpdateAgo / 60)}m ago`;

    // Status badge based on latest session state
    const stateIcons: Record<string, string> = {
      running: "● RUNNING",
      done: "✓ DONE",
      error: "! ERROR",
      needs_you: "! NEEDS YOU",
      context_risk: "▲ CTX RISK",
      idle: "○ IDLE",
    };
    statusBadge = stateIcons[latestSession.state] || "○ IDLE";

    // Hero shows what the latest session is doing
    heroText = `${latestSession.contact}`;
    heroDetail = `Updated ${timeAgo}${latestSession.state === "running" ? " • Active" : ""}`;
  } else {
    statusBadge = "○ READY";
    heroText = "No active sessions";
    heroDetail = "Waiting for tasks";
  }

  // Build sessions list (already sorted by recency from API, with lastMessage included)
  const displayedSessions = snapshot.sessions.slice(0, 4);
  const extraCount = Math.max(0, snapshot.sessions.length - 4);

  const sessionsHtml =
    displayedSessions
      .map((s, i) => {
        // High contrast symbols for e-ink
        const symbol =
          s.state === "running"
            ? "●"
            : s.state === "needs_you" || s.state === "error"
              ? "!"
              : s.state === "done"
                ? "✓"
                : s.state === "context_risk"
                  ? "▲"
                  : "○";
        const timeAgo =
          s.lastUpdateAgo < 60
            ? `${s.lastUpdateAgo}s`
            : `${Math.floor(s.lastUpdateAgo / 60)}m`;
        // Show channel badge (WA, TG, DC, etc.)
        const channelBadge = s.channel !== "CLI" ? `[${s.channel}]` : "";
        // Show status text - "ABORTED" for errors, time for others
        const statusText = s.aborted ? "! ABORTED" : `${symbol} ${timeAgo}`;
        // Show last message preview (from API)
        const msgPreview = s.lastMessage
          ? `${s.lastMessage.role === "assistant" ? "→" : "←"} ${truncate(s.lastMessage.content, 20)}`
          : "";
        return `
      <div class="item" style="padding:4px 0">
        <div class="meta" style="display:flex;align-items:center"><span class="index">${i + 1}</span></div>
        <div class="content" style="display:flex;flex-direction:column;justify-content:center">
          <span class="title title--small">${channelBadge ? channelBadge + " " : ""}${truncate(s.contact, channelBadge ? 12 : 16)}</span>
          <span class="description" style="display:flex;align-items:center;gap:4px">${statusText}${msgPreview ? " • " + msgPreview : ""}</span>
        </div>
      </div>`;
      })
      .join("") +
    (extraCount > 0
      ? `
      <div class="item" style="padding:4px 0"><div class="meta"></div><div class="content"><span class="description" style="opacity:0.6">+${extraCount} more</span></div></div>`
      : "");

  // Variables for markup are now: statusBadge, heroText, heroDetail, blockerBadge

  // E-ink optimized layout - balanced aesthetic design
  const markup = `
<div class="view view--full">
  <div class="layout layout--col layout--stretch-x" style="justify-content:space-between">

    <!-- Top: Latest Activity Hero + Blocker Badge -->
    <div style="padding:16px 20px 12px">
      <div style="display:flex;gap:20px;align-items:center">

        <!-- Left: Latest activity hero -->
        <div style="flex:1;min-width:0">
          <!-- Status badge (state of latest session) -->
          <div class="label label--small" style="letter-spacing:0.5px">${statusBadge}</div>

          <!-- Hero: latest session name -->
          <div class="value value--large" style="margin-top:8px;line-height:1.15">${truncate(heroText, 26)}</div>

          <!-- Detail line + optional blocker badge -->
          <div style="margin-top:10px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <span class="label label--small" style="opacity:0.65">${heroDetail}</span>
            ${blockerBadge ? `<span class="label label--small label--inverted">${truncate(blockerBadge, 24)}</span>` : ""}
          </div>
        </div>

        <!-- Right: Stats row (horizontal, uniform sizing) -->
        <div style="display:flex;gap:10px;flex-shrink:0">
          <div style="border:2px solid #000;padding:10px 8px;text-align:center;width:68px">
            <div class="label label--small">SESSIONS</div>
            <div class="value value--base value--tnums" style="margin-top:4px">${snapshot.sessions.length}</div>
          </div>
          <div style="border:2px solid #000;padding:10px 8px;text-align:center;width:68px">
            <div class="label label--small">COST</div>
            <div class="value value--base value--tnums" style="margin-top:4px">${formatCost(totalCost)}</div>
          </div>
        </div>

      </div>
    </div>

    <!-- Bottom: Sessions + QR - balanced with consistent margins -->
    <div style="margin:0 -10px -10px -10px;border-top:2px solid #000;padding:12px 20px;display:flex;align-items:center;gap:24px">
      <div style="flex:1;min-width:0">
        <div class="list">${sessionsHtml || `<span class="label">No active sessions</span>`}</div>
      </div>
      <div style="border:2px solid #000;padding:10px;text-align:center;flex-shrink:0">
        <img src="${qrDataUrl}" style="width:80px;height:80px;display:block" />
        <span class="label label--small" style="margin-top:4px;display:block">${qrTarget === "session" ? "→ FIX" : "DASHBOARD"}</span>
      </div>
    </div>

  </div>

  <div class="title_bar">
    <span class="title">Clawdbot</span>
    <span class="instance">${snapshot.gateway.connected ? "● Online" : "○ Offline"}</span>
  </div>
</div>`;

  return c.json({ markup });
});

// E-ink preview page - uses iframe to properly isolate TRMNL environment
app.get("/preview", async (c) => {
  return c.html(html`
    <!DOCTYPE html>
    <html>
      <head>
        <title>TRMNL Preview - Moltbot</title>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          body {
            background: #1a1a1a;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            font-family:
              system-ui,
              -apple-system,
              sans-serif;
            padding: 40px;
          }
          .controls {
            display: flex;
            gap: 12px;
            margin-bottom: 20px;
          }
          .controls button {
            padding: 8px 16px;
            background: #333;
            color: #fff;
            border: 1px solid #555;
            border-radius: 6px;
            cursor: pointer;
            font-size: 13px;
          }
          .controls button:hover {
            background: #444;
          }
          .controls button.active {
            background: #0066cc;
            border-color: #0066cc;
          }
          .device-frame {
            padding: 16px;
            background: #000;
            border-radius: 16px;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.8);
          }
          .device-iframe {
            width: 800px;
            height: 480px;
            border: none;
            border-radius: 4px;
            background: #fff;
            transition: filter 0.3s;
          }
          .device-iframe.grayscale {
            filter: grayscale(100%) contrast(1.1);
          }
          .device-iframe.onebit {
            filter: grayscale(100%) contrast(2);
          }
          .device-label {
            color: #666;
            font-size: 11px;
            text-align: center;
            margin-top: 12px;
          }
          .info-row {
            color: #888;
            font-size: 12px;
            margin-top: 20px;
            text-align: center;
          }
          .info-row a {
            color: #0099ff;
          }
        </style>
      </head>
      <body>
        <div class="controls">
          <button onclick="setMode('color')" id="btn-color">Color</button>
          <button
            onclick="setMode('grayscale')"
            id="btn-grayscale"
            class="active"
          >
            2-bit Gray
          </button>
          <button onclick="setMode('onebit')" id="btn-onebit">1-bit B&W</button>
          <button onclick="location.reload()">↻ Refresh</button>
        </div>
        <div class="device-frame">
          <iframe
            src="/preview/device"
            class="device-iframe grayscale"
            id="device"
          ></iframe>
        </div>
        <div class="device-label">TRMNL OG • 800×480 • E-ink Display</div>
        <div class="info-row">
          Using
          <a href="https://usetrmnl.com/framework/docs" target="_blank"
            >TRMNL Framework</a
          >
          • <a href="/api/trmnl/markup" target="_blank">View Markup JSON</a> •
          Auto-refreshes every 15s
        </div>
        <script>
          function setMode(mode) {
            const device = document.getElementById("device");
            device.className =
              "device-iframe " + (mode === "color" ? "" : mode);
            document
              .querySelectorAll(".controls button")
              .forEach((b) => b.classList.remove("active"));
            document.getElementById("btn-" + mode).classList.add("active");
          }
          setTimeout(() => location.reload(), 15000);
        </script>
      </body>
    </html>
  `);
});

// Isolated TRMNL device view - proper body.environment.trmnl structure
app.get("/preview/device", async (c) => {
  const res = await fetch(`http://localhost:3007/api/trmnl/markup`);
  const data = (await res.json()) as { markup: string };

  return c.html(html`
    <!DOCTYPE html>
    <html>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;350;375;400;450;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://usetrmnl.com/css/latest/plugins.css"
        />
      </head>
      <body class="environment trmnl">
        <div class="screen">${raw(data.markup)}</div>
        <script src="https://usetrmnl.com/js/latest/plugins.js"></script>
      </body>
    </html>
  `);
});

const port = 3007;
console.log(`🦞 Moltbot Dashboard running at http://localhost:${port}`);
console.log(`📡 TRMNL API available at http://localhost:${port}/api/trmnl`);
console.log(`🖼️  E-ink preview at http://localhost:${port}/preview`);

serve({ fetch: app.fetch, port });
