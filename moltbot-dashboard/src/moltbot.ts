// Moltbot Gateway Client & Types - Vibe Coder Command Center
import { execSync } from "child_process";

export type SessionState =
  | "running"
  | "done"
  | "needs_you"
  | "error"
  | "context_risk"
  | "idle";

export interface GatewayStatus {
  connected: boolean;
  version?: string;
  uptime?: number;
  error?: string;
}

export interface Channel {
  id: string;
  type:
    | "whatsapp"
    | "telegram"
    | "discord"
    | "slack"
    | "imessage"
    | "signal"
    | "webchat";
  status: "connected" | "disconnected" | "error";
  authAge?: number;
  lastActivity?: string;
}

export interface Session {
  id: string;
  agentId: string;
  channel: string;
  contact: string;
  messageCount: number;
  lastMessage?: {
    role: "user" | "assistant";
    content: string;
  };
  lastActivity: string;
  tokenUsage?: {
    input: number;
    output: number;
    total: number;
  };
  // New: Vibe coder fields
  state: SessionState;
  contextPercent: number;
  aborted: boolean;
  lastUpdateAgo: number; // seconds
  tokenDelta?: number; // change since last check
  model: string;
}

export interface Agent {
  id: string;
  name: string;
  status: "idle" | "thinking" | "executing" | "error";
  model: string;
  activeSessions: number;
}

export interface Alert {
  level: "critical" | "warning" | "info";
  message: string;
  sessionId?: string;
}

export interface MoltbotSnapshot {
  gateway: GatewayStatus;
  channels: Channel[];
  sessions: Session[];
  agents: Agent[];
  alerts: Alert[];
  summary: {
    running: number;
    needsAttention: number;
    healthy: boolean;
  };
  timestamp: string;
}

// In-memory store for tracking deltas
const lastTokenCounts: Map<string, { tokens: number; timestamp: number }> =
  new Map();

// Snapshot caching for reliability (single-flight + TTL)
let cachedSnapshot: { ts: number; snapshot: MoltbotSnapshot } | null = null;
let inflightRequest: Promise<MoltbotSnapshot> | null = null;
const CACHE_TTL_MS = 8000; // 8 second cache

export async function getSnapshotCached(): Promise<MoltbotSnapshot> {
  const now = Date.now();

  // Return cached if fresh
  if (cachedSnapshot && now - cachedSnapshot.ts < CACHE_TTL_MS) {
    return cachedSnapshot.snapshot;
  }

  // Single-flight: if request in progress, wait for it
  if (inflightRequest) {
    return inflightRequest;
  }

  // Start new request
  inflightRequest = (async () => {
    try {
      const snap = await getRealSnapshot();
      cachedSnapshot = { ts: Date.now(), snapshot: snap };
      return snap;
    } catch (error) {
      // On failure, return stale data with alert if available
      if (cachedSnapshot) {
        const staleSnap = { ...cachedSnapshot.snapshot };
        staleSnap.alerts = [
          {
            level: "warning" as const,
            message: "STALE DATA - Gateway unreachable",
          },
          ...staleSnap.alerts,
        ];
        return staleSnap;
      }
      throw error;
    } finally {
      inflightRequest = null;
    }
  })();

  return inflightRequest;
}

function deriveSessionState(session: {
  updatedAt: number;
  aborted: boolean;
  percentUsed: number;
  tokenDelta: number;
}): SessionState {
  const ageMinutes = (Date.now() - session.updatedAt) / 60000;

  // Priority order: error > needs_you > context_risk > running > idle > done
  if (session.aborted) return "error";
  if (session.percentUsed > 92) return "context_risk";
  if (ageMinutes > 10 && session.tokenDelta === 0) return "done";
  if (session.percentUsed > 80) return "context_risk";
  if (ageMinutes > 15) return "done";
  if (session.tokenDelta > 0 || ageMinutes < 5) return "running";
  return "idle";
}

function getStateLabel(state: SessionState): string {
  const labels: Record<SessionState, string> = {
    running: "🟢 RUNNING",
    done: "✅ DONE",
    needs_you: "❎ NEEDS YOU",
    error: "❎ ERROR",
    context_risk: "🟠 CTX RISK",
    idle: "⚪ IDLE",
  };
  return labels[state];
}

function statePriority(state: SessionState): number {
  const priority: Record<SessionState, number> = {
    error: 0,
    needs_you: 1,
    context_risk: 2,
    running: 3,
    idle: 4,
    done: 5,
  };
  return priority[state];
}

// Read session metadata to get actual channel info
async function getSessionMetadata(agentId: string): Promise<Map<string, any>> {
  const metadata = new Map<string, any>();
  try {
    const { readFileSync, existsSync } = await import("fs");
    const sessionFile = `${process.env.HOME}/.clawdbot/agents/${agentId}/sessions/sessions.json`;
    if (existsSync(sessionFile)) {
      const data = JSON.parse(readFileSync(sessionFile, "utf-8"));
      for (const [key, value] of Object.entries(data)) {
        metadata.set(key, value);
      }
    }
  } catch {
    // Ignore errors
  }
  return metadata;
}

// Fetch real data from Clawdbot gateway
export async function getRealSnapshot(): Promise<MoltbotSnapshot> {
  try {
    // Get status from gateway call (has token data!)
    const statusOutput = execSync(
      `clawdbot gateway call status --json 2>/dev/null`,
      {
        encoding: "utf-8",
        timeout: 10000,
      },
    );

    const jsonStart = statusOutput.indexOf("{");
    const statusData = JSON.parse(statusOutput.slice(jsonStart));

    // Load session metadata for channel info
    const agentIds = new Set<string>();
    for (const s of statusData.sessions?.recent || []) {
      agentIds.add(s.agentId || "main");
    }
    const allMetadata = new Map<string, any>();
    for (const agentId of agentIds) {
      const meta = await getSessionMetadata(agentId);
      for (const [k, v] of meta) {
        allMetadata.set(k, v);
      }
    }

    // Parse channel from linkChannel
    const channels: Channel[] = [];
    if (statusData.linkChannel) {
      channels.push({
        id: statusData.linkChannel.id,
        type: statusData.linkChannel.id as any,
        status: statusData.linkChannel.linked ? "connected" : "disconnected",
        authAge: statusData.linkChannel.authAgeMs,
      });
    }

    // Parse sessions with state derivation
    const sessionsParsed = (statusData.sessions?.recent || []).map((s: any) => {
      const keyParts = (s.key || "").split(":");
      const contactPart = keyParts[2] || keyParts[1] || "Unknown";
      const agentId = s.agentId || "main";
      const sessionId = s.sessionId || s.key;
      const totalTokens = s.totalTokens || 0;
      const updatedAt = s.updatedAt || Date.now();

      // Calculate token delta
      const lastData = lastTokenCounts.get(sessionId);
      const tokenDelta = lastData ? totalTokens - lastData.tokens : 0;
      lastTokenCounts.set(sessionId, {
        tokens: totalTokens,
        timestamp: Date.now(),
      });

      const state = deriveSessionState({
        updatedAt,
        aborted: s.abortedLastRun || false,
        percentUsed: s.percentUsed || 0,
        tokenDelta,
      });

      // Use agent name if contact is generic "main", otherwise use contact
      const contact =
        contactPart === "main"
          ? agentId === "main"
            ? "Console"
            : agentId
          : contactPart;

      // Get channel from session metadata (more accurate than kind)
      const sessionMeta = allMetadata.get(s.key);
      const actualChannel =
        sessionMeta?.channel || sessionMeta?.lastChannel || s.kind;

      // Map to friendly channel name
      const channelMap: Record<string, string> = {
        direct: "CLI",
        whatsapp: "WA",
        telegram: "TG",
        discord: "DC",
        slack: "SL",
        imessage: "iM",
        signal: "SG",
        webchat: "Web",
      };
      const channel = channelMap[actualChannel] || actualChannel || "CLI";

      return {
        id: sessionId,
        agentId,
        channel,
        contact,
        messageCount: Math.floor(totalTokens / 100),
        lastActivity: new Date(updatedAt).toISOString(),
        tokenUsage: {
          input: s.inputTokens || 0,
          output: s.outputTokens || 0,
          total: totalTokens,
        },
        state,
        contextPercent: s.percentUsed || 0,
        aborted: s.abortedLastRun || false,
        lastUpdateAgo: Math.floor((Date.now() - updatedAt) / 1000),
        tokenDelta,
        model:
          s.model || statusData.sessions?.defaults?.model || "claude-haiku-4-5",
      };
    });

    // Fetch last messages for all sessions in parallel
    const lastMessages = await Promise.all(
      sessionsParsed.map((s: any) => getLastMessage(s.id, s.agentId)),
    );

    // Combine sessions with their last messages
    const sessions: Session[] = sessionsParsed.map((s: any, i: number) => ({
      ...s,
      lastMessage: lastMessages[i],
    }));

    // Sort by recency (most recent activity first)
    // Latest events should be at the top for event-driven dashboard
    sessions.sort((a, b) => a.lastUpdateAgo - b.lastUpdateAgo);

    // Generate alerts
    const alerts: Alert[] = [];
    for (const s of sessions) {
      if (s.state === "error") {
        alerts.push({
          level: "critical",
          message: `${s.contact}: ABORTED - check logs`,
          sessionId: s.id,
        });
      } else if (s.state === "context_risk" && s.contextPercent > 90) {
        alerts.push({
          level: "critical",
          message: `${s.contact}: Context ${s.contextPercent}% - will fail soon`,
          sessionId: s.id,
        });
      } else if (s.state === "context_risk") {
        alerts.push({
          level: "warning",
          message: `${s.contact}: Context ${s.contextPercent}%`,
          sessionId: s.id,
        });
      }
    }

    // Check if no interrupt channel is linked
    if (channels.every((c) => c.status !== "connected")) {
      alerts.push({
        level: "info",
        message: "No messaging channel linked - can't notify you",
        sessionId: undefined,
      });
    }

    // Parse agents
    const agents: Agent[] = (statusData.sessions?.byAgent || []).map(
      (a: any) => ({
        id: a.agentId,
        name: a.agentId === "main" ? "Clawd" : a.agentId,
        status: "idle" as const,
        model: statusData.sessions?.defaults?.model || "claude-haiku-4-5",
        activeSessions: a.count || 0,
      }),
    );

    const running = sessions.filter((s) => s.state === "running").length;
    const needsAttention = sessions.filter((s) =>
      ["error", "needs_you", "context_risk"].includes(s.state),
    ).length;

    return {
      gateway: {
        connected: true,
        version: "2026.1.24",
        uptime: 3600,
      },
      channels:
        channels.length > 0
          ? channels
          : [{ id: "webchat", type: "webchat", status: "connected" }],
      sessions,
      agents:
        agents.length > 0
          ? agents
          : [
              {
                id: "main",
                name: "Clawd",
                status: "idle",
                model: "claude-haiku-4-5",
                activeSessions: 0,
              },
            ],
      alerts,
      summary: {
        running,
        needsAttention,
        healthy: needsAttention === 0,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Failed to fetch from Clawdbot:", error);
    return getErrorSnapshot(error);
  }
}

// Error state when gateway is offline - NO fake data
function getErrorSnapshot(error: unknown): MoltbotSnapshot {
  const errorMsg = error instanceof Error ? error.message : "Unknown error";
  return {
    gateway: {
      connected: false,
      error: errorMsg,
    },
    channels: [],
    sessions: [],
    agents: [],
    alerts: [
      {
        level: "critical",
        message: `Gateway error: ${errorMsg}`,
        sessionId: undefined,
      },
    ],
    summary: { running: 0, needsAttention: 0, healthy: false },
    timestamp: new Date().toISOString(),
  };
}

// Export helper for state labels
export { getStateLabel };

// Get session messages from JSONL file
export interface Message {
  role: "user" | "assistant" | "system" | "toolResult";
  content: string;
  timestamp: string;
  tokens?: { input?: number; output?: number; total?: number };
}

export async function getSessionMessages(
  sessionId: string,
  agentId: string = "main",
): Promise<Message[]> {
  try {
    const { readFileSync, existsSync } = await import("fs");
    const sessionFile = `${process.env.HOME}/.clawdbot/agents/${agentId}/sessions/${sessionId}.jsonl`;

    if (!existsSync(sessionFile)) {
      return [];
    }

    const content = readFileSync(sessionFile, "utf-8");
    const lines = content.trim().split("\n");
    const messages: Message[] = [];

    for (const line of lines) {
      try {
        const entry = JSON.parse(line);
        if (entry.type === "message" && entry.message) {
          const msg = entry.message;
          if (msg.role === "user" || msg.role === "assistant") {
            let content = "";
            if (typeof msg.content === "string") {
              content = msg.content;
            } else if (Array.isArray(msg.content)) {
              content = msg.content
                .filter((c: any) => c.type === "text")
                .map((c: any) => c.text)
                .join("\n");
            }

            if (content) {
              messages.push({
                role: msg.role,
                content:
                  content.slice(0, 500) + (content.length > 500 ? "..." : ""),
                timestamp: entry.timestamp || new Date().toISOString(),
                tokens: msg.usage
                  ? {
                      input: msg.usage.input,
                      output: msg.usage.output,
                      total: msg.usage.totalTokens,
                    }
                  : undefined,
              });
            }
          }
        }
      } catch {
        // Skip malformed lines
      }
    }

    return messages.slice(-20); // Last 20 messages
  } catch (error) {
    console.error("Failed to read session messages:", error);
    return [];
  }
}

// Get the last message for a session (user OR assistant - whatever is most recent)
export async function getLastMessage(
  sessionId: string,
  agentId: string = "main",
): Promise<{ role: "user" | "assistant"; content: string } | undefined> {
  const messages = await getSessionMessages(sessionId, agentId);
  if (messages.length === 0) return undefined;

  // Get the very last message (user or assistant)
  const lastMsg = messages[messages.length - 1];
  let content = lastMsg.content;

  // Remove all "System: [timestamp...]" lines (gateway connect/disconnect messages)
  content = content.replace(/System:\s*\[[^\]]+\][^\n]*/g, "");

  // Extract actual user message from "[WhatsApp/Telegram +number timestamp] message" format
  const channelMsgMatch = content.match(
    /\[(?:WhatsApp|Telegram|Discord|Slack|iMessage|Signal)[^\]]+\]\s*(.+?)(?:\n\[message_id:|$)/s,
  );
  if (channelMsgMatch) {
    content = channelMsgMatch[1];
  }

  // Clean up whitespace and newlines
  content = content.replace(/\s+/g, " ").trim();

  if (!content) return undefined;

  return {
    role: lastMsg.role as "user" | "assistant",
    content: content.slice(0, 100),
  };
}

// Format tokens to human readable
export function formatTokens(tokens: number): string {
  if (tokens >= 1000000) {
    return `${(tokens / 1000000).toFixed(1)}M`;
  }
  if (tokens >= 1000) {
    return `${(tokens / 1000).toFixed(1)}K`;
  }
  return tokens.toString();
}

// Model pricing per 1M tokens (as of Jan 2025)
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  // Claude 3.5 / 4
  "claude-sonnet-4-20250514": { input: 3.0, output: 15.0 },
  "claude-sonnet-4": { input: 3.0, output: 15.0 },
  "claude-haiku-4-5-20250514": { input: 0.8, output: 4.0 },
  "claude-haiku-4-5": { input: 0.8, output: 4.0 },
  "claude-3-5-sonnet-20241022": { input: 3.0, output: 15.0 },
  "claude-3-5-sonnet": { input: 3.0, output: 15.0 },
  "claude-3-5-haiku-20241022": { input: 0.8, output: 4.0 },
  "claude-3-5-haiku": { input: 0.8, output: 4.0 },
  // Claude 3
  "claude-3-opus-20240229": { input: 15.0, output: 75.0 },
  "claude-3-opus": { input: 15.0, output: 75.0 },
  "claude-3-sonnet-20240229": { input: 3.0, output: 15.0 },
  "claude-3-haiku-20240307": { input: 0.25, output: 1.25 },
  // Default fallback (haiku pricing)
  default: { input: 0.8, output: 4.0 },
};

// Calculate cost from tokens and model
export function calculateCost(
  inputTokens: number,
  outputTokens: number,
  model: string,
): number {
  const pricing = MODEL_PRICING[model] || MODEL_PRICING["default"];
  const inputCost = (inputTokens / 1_000_000) * pricing.input;
  const outputCost = (outputTokens / 1_000_000) * pricing.output;
  return inputCost + outputCost;
}

// Format cost to human readable
export function formatCost(cost: number): string {
  if (cost < 0.001) {
    return "<1¢";
  }
  if (cost < 0.1) {
    return `${(cost * 100).toFixed(1)}¢`;
  }
  return `$${cost.toFixed(2)}`;
}

// Format relative time
export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  return `${diffDay}d ago`;
}

// Format uptime
export function formatUptime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}
