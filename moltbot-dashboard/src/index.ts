import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { html, raw } from "hono/html";
import {
  getRealSnapshot,
  getSessionMessages,
  getLastMessage,
  formatTokens,
  formatRelativeTime,
  formatUptime,
  getStateLabel,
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

// Dashboard HTML page - Vibe Coder Command Center
app.get("/", async (c) => {
  const snapshot = await getRealSnapshot();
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
          .banner.healthy { background: linear-gradient(135deg, #052e16 0%, #14532d 100%); border: 1px solid var(--success); }
          .banner.warning { background: linear-gradient(135deg, #1c1917 0%, #422006 100%); border: 1px solid var(--warning); }
          .banner.critical { background: linear-gradient(135deg, #1c1917 0%, #450a0a 100%); border: 1px solid var(--error); }
          .banner h2 { margin: 0; font-size: 1.25rem; }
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
          .stat-box .number { font-size: 2.5rem; font-weight: 700; line-height: 1; }
          .stat-box .label { font-size: 0.75rem; opacity: 0.6; text-transform: uppercase; }
          .stat-box.attention .number { color: var(--error); }
          .session-card {
            padding: 1rem 1.25rem;
            margin-bottom: 0.75rem;
            border-radius: 8px;
            background: var(--pico-card-background-color);
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .session-card.running { border-left: 4px solid var(--success); }
          .session-card.stuck { border-left: 4px solid var(--warning); background: #1c1917; }
          .session-card.error, .session-card.needs_you { border-left: 4px solid var(--error); background: #1f1315; }
          .session-card.context_risk { border-left: 4px solid var(--orange); background: #1c1917; }
          .session-card.idle { border-left: 4px solid var(--neutral); }
          .session-info { display: flex; flex-direction: column; gap: 0.25rem; }
          .session-name { font-weight: 600; font-size: 1.1rem; display: flex; align-items: center; gap: 0.5rem; }
          .session-meta { font-size: 0.85rem; opacity: 0.6; }
          .session-stats { text-align: right; }
          .session-stats .context { font-size: 0.9rem; }
          .session-stats .context.warning { color: var(--warning); }
          .session-stats .context.critical { color: var(--error); }
          .session-stats .tokens { font-size: 0.8rem; opacity: 0.5; }
          .state-badge {
            font-size: 0.7rem;
            padding: 0.2rem 0.5rem;
            border-radius: 4px;
            font-weight: 600;
          }
          .state-badge.running { background: #14532d; color: #86efac; }
          .state-badge.stuck { background: #422006; color: #fcd34d; }
          .state-badge.error, .state-badge.needs_you { background: #450a0a; color: #fca5a5; }
          .state-badge.context_risk { background: #431407; color: #fdba74; }
          .state-badge.idle { background: #1f2937; color: #9ca3af; }
          .alerts-section { margin-top: 1rem; padding: 1rem; background: #1c1917; border-radius: 8px; }
          .alert-item { padding: 0.5rem 0; display: flex; align-items: center; gap: 0.5rem; font-size: 0.9rem; }
          .alert-item.critical { color: #fca5a5; }
          .alert-item.warning { color: #fcd34d; }
          .channel-row { display: flex; gap: 0.5rem; margin-top: 1rem; }
          .channel-chip { padding: 0.4rem 0.8rem; background: var(--pico-card-background-color); border-radius: 6px; font-size: 0.85rem; display: flex; align-items: center; gap: 0.4rem; }
          .channel-chip .dot { width: 8px; height: 8px; border-radius: 50%; }
          .channel-chip .dot.connected { background: var(--success); }
          .channel-chip .dot.disconnected { background: var(--neutral); }
          header { margin-bottom: 1.5rem; }
          header h1 { margin-bottom: 0.25rem; }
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
          <div class="banner ${snapshot.summary.healthy ? 'healthy' : (topAlert?.level || 'warning')}">
            <span style="font-size: 1.5rem">${snapshot.summary.healthy ? '✓' : (topAlert?.level === 'critical' ? '⚠' : '⚡')}</span>
            <h2>${snapshot.summary.healthy 
              ? `All ${snapshot.summary.running || snapshot.sessions.length} agents healthy`
              : (topAlert?.message || 'Needs attention')}</h2>
          </div>

          <!-- Stats Row -->
          <div class="stats-row">
            <div class="stat-box">
              <div class="number" style="color: var(--success)">${snapshot.summary.running}</div>
              <div class="label">Running</div>
            </div>
            <div class="stat-box ${snapshot.summary.needsAttention > 0 ? 'attention' : ''}">
              <div class="number">${snapshot.summary.needsAttention}</div>
              <div class="label">Need Attention</div>
            </div>
            <div class="stat-box">
              <div class="number">${snapshot.sessions.length}</div>
              <div class="label">Total Sessions</div>
            </div>
            <div class="stat-box">
              <div class="number" style="color: ${snapshot.gateway.connected ? 'var(--success)' : 'var(--error)'}; font-size: 1.5rem">
                ${snapshot.gateway.connected ? 'Online' : 'Offline'}
              </div>
              <div class="label">Gateway</div>
            </div>
          </div>

          <!-- Sessions -->
          <section>
            <h2 style="margin-bottom: 1rem">Agent Sessions</h2>
            ${raw(snapshot.sessions.length === 0 
              ? '<p style="opacity: 0.5; text-align: center; padding: 2rem">No active sessions</p>'
              : snapshot.sessions.map(s => `
                <a href="/session/${s.id}" style="text-decoration: none; color: inherit;">
                  <div class="session-card ${s.state}" style="cursor: pointer; transition: transform 0.1s;">
                    <div class="session-info">
                      <div class="session-name">
                        <span>${getStateEmoji(s.state)}</span>
                        ${s.contact}
                        <span class="state-badge ${s.state}">${s.state.toUpperCase().replace('_', ' ')}</span>
                      </div>
                      <div class="session-meta">
                        ${formatRelativeTime(s.lastActivity)}
                        ${s.tokenDelta ? ` • Δ${s.tokenDelta > 0 ? '+' : ''}${formatTokens(s.tokenDelta)}` : ''}
                        • ${s.model}
                      </div>
                    </div>
                    <div class="session-stats">
                      ${s.contextPercent > 70 
                        ? `<div class="context ${s.contextPercent > 90 ? 'critical' : 'warning'}">CTX ${s.contextPercent}%</div>`
                        : ''}
                      <div class="tokens">${formatTokens(s.tokenUsage?.total || 0)} tokens →</div>
                    </div>
                  </div>
                </a>
              `).join(''))}
          </section>

          <!-- Alerts -->
          ${raw(snapshot.alerts.length > 0 ? `
            <section class="alerts-section">
              <strong style="opacity: 0.6; font-size: 0.8rem">ALERTS</strong>
              ${snapshot.alerts.slice(0, 5).map(a => `
                <div class="alert-item ${a.level}">
                  <span>${a.level === 'critical' ? '⚠' : a.level === 'warning' ? '⚡' : 'ℹ'}</span>
                  ${a.message}
                </div>
              `).join('')}
            </section>
          ` : '')}

          <!-- Channels -->
          <div class="channel-row">
            ${raw(snapshot.channels.map(ch => `
              <div class="channel-chip">
                ${getChannelEmoji(ch.type)}
                <span style="text-transform: capitalize">${ch.type}</span>
                <span class="dot ${ch.status}"></span>
              </div>
            `).join(''))}
            <div style="margin-left: auto; opacity: 0.6; font-size: 0.85rem">
              ${snapshot.channels.some(c => c.status === 'connected') ? '✓ Can notify you' : '✗ No notify channel'}
            </div>
          </div>

          <footer style="text-align: center; opacity: 0.5; margin-top: 2rem; font-size: 0.85rem">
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
  const session = snapshot.sessions.find(s => s.id === sessionId);

  return c.html(html`
    <!DOCTYPE html>
    <html lang="en" data-theme="dark">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>🦞 Session: ${session?.contact || sessionId}</title>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@picocss/pico@2/css/pico.min.css" />
        <style>
          :root { --success: #22c55e; --warning: #f59e0b; --error: #ef4444; }
          .back-link { display: inline-flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem; opacity: 0.7; }
          .back-link:hover { opacity: 1; }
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
          .message-role { font-size: 0.75rem; opacity: 0.6; margin-bottom: 0.25rem; }
          .message-content { white-space: pre-wrap; line-height: 1.5; }
          .message-meta { font-size: 0.75rem; opacity: 0.5; margin-top: 0.5rem; }
          .messages-container { display: flex; flex-direction: column; gap: 0.5rem; }
        </style>
      </head>
      <body>
        <main class="container">
          <a href="/" class="back-link">← Back to Command Center</a>
          
          <div class="session-header">
            <div>
              <h1 style="margin: 0; font-size: 1.5rem">
                ${session ? getStateEmoji(session.state) : '💬'} ${session?.contact || 'Session'}
              </h1>
              <small style="opacity: 0.6">${session?.model || 'Unknown model'}</small>
            </div>
            <div style="text-align: right">
              <div style="font-size: 1.25rem; font-weight: 600">${formatTokens(session?.tokenUsage?.total || 0)}</div>
              <small style="opacity: 0.6">total tokens</small>
            </div>
          </div>

          <h2 style="margin-bottom: 1rem">Recent Messages</h2>
          
          <div class="messages-container">
            ${raw(messages.length === 0 
              ? '<p style="opacity: 0.5; text-align: center; padding: 2rem">No messages yet</p>'
              : messages.map(m => `
                <div class="message ${m.role}">
                  <div class="message-role">${m.role === 'user' ? '👤 You' : '🦞 Clawd'}</div>
                  <div class="message-content">${escapeHtml(m.content)}</div>
                  <div class="message-meta">
                    ${formatRelativeTime(m.timestamp)}
                    ${m.tokens ? ` • ${m.tokens.total || 0} tokens` : ''}
                  </div>
                </div>
              `).join(''))}
          </div>
          
          <footer style="text-align: center; opacity: 0.5; margin-top: 2rem; font-size: 0.85rem">
            Showing last ${messages.length} messages
          </footer>
        </main>
      </body>
    </html>
  `);
});

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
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
    has_interrupt_channel: snapshot.channels.some((c) => c.status === "connected"),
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
    stuck: "🟡",
    needs_you: "🔴",
    error: "🔴",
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

// TRMNL Markup endpoint - returns ready-to-render HTML for e-ink
// Using official TRMNL Framework classes: https://usetrmnl.com/framework/docs
app.get("/api/trmnl/markup", async (c) => {
  const snapshot = await getRealSnapshot();
  const topAlert = snapshot.alerts[0];
  
  // Get last messages for each session
  const sessionsWithMessages = await Promise.all(
    snapshot.sessions.slice(0, 4).map(async (s) => ({
      ...s,
      lastMessage: await getLastMessage(s.id),
    }))
  );

  // QR links to Clawdbot's built-in web UI with auth token
  let clawdbotWebUrl = process.env.CLAWDBOT_URL;
  if (!clawdbotWebUrl) {
    try {
      const ngrokRes = await fetch("http://127.0.0.1:4040/api/tunnels");
      const ngrokData = await ngrokRes.json() as { tunnels: { public_url: string }[] };
      const ngrokUrl = ngrokData.tunnels[0]?.public_url;
      
      const { readFileSync } = await import("fs");
      const config = JSON.parse(readFileSync(`${process.env.HOME}/.clawdbot/clawdbot.json`, "utf-8"));
      const token = config.gateway?.auth?.token;
      
      clawdbotWebUrl = token ? `${ngrokUrl}?token=${token}` : ngrokUrl;
    } catch {
      clawdbotWebUrl = `http://${getLocalIp()}:18789`;
    }
  }
  const dashboardUrl = process.env.DASHBOARD_URL || clawdbotWebUrl || "http://localhost:18789";
  
  const qrDataUrl = await QRCode.toDataURL(dashboardUrl, {
    width: 96,
    margin: 0,
    color: { dark: "#000000", light: "#ffffff" },
  });

  // State symbols for e-ink
  const stateSymbol = (state: SessionState) => {
    const symbols: Record<SessionState, string> = {
      running: "●", stuck: "◐", needs_you: "!", error: "✕", context_risk: "▲", idle: "○"
    };
    return symbols[state];
  };

  // Build sessions list HTML with better styling
  const sessionsHtml = sessionsWithMessages.length === 0 
    ? `<div class="flex flex--row flex--center p--medium"><span class="text--gray-50">No active sessions</span></div>`
    : sessionsWithMessages.slice(0, 3).map(s => `
        <div class="flex flex--row flex--between flex--center-y p--small border--h-5">
          <div class="flex flex--row flex--center-y gap gap--small">
            <span class="value value--medium">${stateSymbol(s.state)}</span>
            <div class="flex flex--col">
              <span class="title title--small">${truncate(s.contact, 18)}</span>
              <span class="description" data-clamp="1">${s.lastMessage ? truncate(s.lastMessage, 32) : formatRelativeTime(s.lastActivity)}</span>
            </div>
          </div>
          <div class="flex flex--col flex--right gap gap--xsmall">
            <span class="label label--small ${s.state === 'running' ? '' : 'label--inverted'}">${s.state.toUpperCase().replace('_', ' ')}</span>
            ${s.contextPercent > 70 ? `<span class="text--gray-40" style="font-size: 10px">CTX ${s.contextPercent}%</span>` : ''}
          </div>
        </div>
      `).join("");

  // Status indicator
  const statusIcon = snapshot.summary.healthy ? '✓' : '⚠';
  const statusText = snapshot.summary.healthy 
    ? 'All systems nominal'
    : (topAlert?.message || 'Needs attention');

  // TRMNL Framework markup - polished dashboard design
  const markup = `
<div class="view view--full">
  <div class="layout layout--col">
    
    <!-- Main Content Area -->
    <div class="flex flex--row stretch-y">
      
      <!-- Left Panel: Stats -->
      <div class="flex flex--col p--medium gap gap--medium" style="width: 55%">
        
        <!-- Status Banner -->
        <div class="flex flex--row flex--center-y gap gap--small bg--gray-75 p--small rounded--sm">
          <span class="value value--large">${statusIcon}</span>
          <span class="title title--small">${statusText}</span>
        </div>
        
        <!-- Stats Grid: 2x2 -->
        <div class="flex flex--row gap gap--medium stretch-x">
          <div class="flex flex--col flex--center bg--gray-70 p--medium rounded--sm stretch">
            <span class="value value--xxxlarge value--tnums">${snapshot.summary.running}</span>
            <span class="label label--small">RUNNING</span>
          </div>
          <div class="flex flex--col flex--center bg--gray-70 p--medium rounded--sm stretch">
            <span class="value value--xxxlarge value--tnums ${snapshot.summary.needsAttention > 0 ? '' : ''}">${snapshot.summary.needsAttention}</span>
            <span class="label label--small ${snapshot.summary.needsAttention > 0 ? 'label--inverted' : ''}">ATTENTION</span>
          </div>
        </div>
        
        <div class="flex flex--row gap gap--medium stretch-x">
          <div class="flex flex--col flex--center bg--gray-70 p--small rounded--sm stretch">
            <span class="value value--xlarge value--tnums">${snapshot.sessions.length}</span>
            <span class="label label--small">TOTAL</span>
          </div>
          <div class="flex flex--col flex--center bg--gray-70 p--small rounded--sm stretch">
            <span class="value value--large">${snapshot.gateway.connected ? '●' : '○'}</span>
            <span class="label label--small">${snapshot.gateway.connected ? 'ONLINE' : 'OFFLINE'}</span>
          </div>
          <div class="flex flex--col flex--center bg--gray-70 p--small rounded--sm stretch">
            <span class="value value--medium">${snapshot.channels.filter(c => c.status === 'connected').length}/${snapshot.channels.length}</span>
            <span class="label label--small">CHANNELS</span>
          </div>
        </div>
        
      </div>
      
      <!-- Right Panel: Sessions + QR -->
      <div class="flex flex--col p--medium gap gap--small stretch" style="width: 45%">
        
        <!-- Sessions Header -->
        <div class="flex flex--row flex--between flex--center-y">
          <span class="title title--small">Active Sessions</span>
          <span class="text--gray-50" style="font-size: 11px">${sessionsWithMessages.length} total</span>
        </div>
        
        <!-- Sessions List -->
        <div class="flex flex--col stretch-y bg--gray-75 rounded--sm" style="overflow: hidden">
          ${sessionsHtml}
        </div>
        
        <!-- QR Footer -->
        <div class="flex flex--row flex--between flex--center-y pt--small">
          <div class="flex flex--col gap gap--xsmall">
            <span class="text--gray-40" style="font-size: 10px">SCAN FOR FULL DASHBOARD</span>
            <span class="description">${dashboardUrl.replace(/^https?:\/\//, '').slice(0, 24)}</span>
          </div>
          <img src="${qrDataUrl}" style="width: 52px; height: 52px;" />
        </div>
        
      </div>
      
    </div>

  </div>

  <div class="title_bar">
    <img class="image" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Ctext x='4' y='18' font-size='16'%3E🦞%3C/text%3E%3C/svg%3E" />
    <span class="title">Moltbot</span>
    <span class="instance">${formatRelativeTime(snapshot.timestamp)}</span>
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
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            background: #1a1a1a;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            font-family: system-ui, -apple-system, sans-serif;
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
          .controls button:hover { background: #444; }
          .controls button.active { background: #0066cc; border-color: #0066cc; }
          .device-frame {
            padding: 16px;
            background: #000;
            border-radius: 16px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.8);
          }
          .device-iframe {
            width: 800px;
            height: 480px;
            border: none;
            border-radius: 4px;
            background: #fff;
            transition: filter 0.3s;
          }
          .device-iframe.grayscale { filter: grayscale(100%) contrast(1.1); }
          .device-iframe.onebit { filter: grayscale(100%) contrast(2); }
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
          .info-row a { color: #0099ff; }
        </style>
      </head>
      <body>
        <div class="controls">
          <button onclick="setMode('color')" id="btn-color">Color</button>
          <button onclick="setMode('grayscale')" id="btn-grayscale" class="active">2-bit Gray</button>
          <button onclick="setMode('onebit')" id="btn-onebit">1-bit B&W</button>
          <button onclick="location.reload()">↻ Refresh</button>
        </div>
        <div class="device-frame">
          <iframe src="/preview/device" class="device-iframe grayscale" id="device"></iframe>
        </div>
        <div class="device-label">TRMNL OG • 800×480 • E-ink Display</div>
        <div class="info-row">
          Using <a href="https://usetrmnl.com/framework/docs" target="_blank">TRMNL Framework</a> • 
          <a href="/api/trmnl/markup" target="_blank">View Markup JSON</a> •
          Auto-refreshes every 15s
        </div>
        <script>
          function setMode(mode) {
            const device = document.getElementById('device');
            device.className = 'device-iframe ' + (mode === 'color' ? '' : mode);
            document.querySelectorAll('.controls button').forEach(b => b.classList.remove('active'));
            document.getElementById('btn-' + mode).classList.add('active');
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
  const data = await res.json() as { markup: string };
  
  return c.html(html`
    <!DOCTYPE html>
    <html>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;350;375;400;450;600;700&display=swap" rel="stylesheet">
        <link rel="stylesheet" href="https://usetrmnl.com/css/latest/plugins.css">
      </head>
      <body class="environment trmnl">
        <div class="screen">
          ${raw(data.markup)}
        </div>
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
