// Moltbot Gateway Client & Types - Vibe Coder Command Center
import { execSync } from "child_process";

export type SessionState = "running" | "stuck" | "needs_you" | "error" | "context_risk" | "idle";

export interface GatewayStatus {
  connected: boolean;
  version?: string;
  uptime?: number;
  error?: string;
}

export interface Channel {
  id: string;
  type: "whatsapp" | "telegram" | "discord" | "slack" | "imessage" | "signal" | "webchat";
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
  lastMessage?: string;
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
const lastTokenCounts: Map<string, { tokens: number; timestamp: number }> = new Map();

function deriveSessionState(session: {
  updatedAt: number;
  aborted: boolean;
  percentUsed: number;
  tokenDelta: number;
}): SessionState {
  const ageMinutes = (Date.now() - session.updatedAt) / 60000;
  
  // Priority order: error > needs_you > context_risk > stuck > running > idle
  if (session.aborted) return "error";
  if (session.percentUsed > 92) return "context_risk";
  if (ageMinutes > 10 && session.tokenDelta === 0) return "stuck";
  if (session.percentUsed > 80) return "context_risk";
  if (ageMinutes > 15) return "stuck";
  if (session.tokenDelta > 0 || ageMinutes < 5) return "running";
  return "idle";
}

function getStateLabel(state: SessionState): string {
  const labels: Record<SessionState, string> = {
    running: "🟢 RUNNING",
    stuck: "🟡 STUCK",
    needs_you: "🔴 NEEDS YOU",
    error: "🔴 ERROR",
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
    stuck: 3,
    running: 4,
    idle: 5,
  };
  return priority[state];
}

// Fetch real data from Clawdbot gateway
export async function getRealSnapshot(): Promise<MoltbotSnapshot> {
  try {
    // Get status from gateway call (has token data!)
    const statusOutput = execSync(`clawdbot gateway call status --json 2>/dev/null`, {
      encoding: "utf-8",
      timeout: 10000,
    });

    const jsonStart = statusOutput.indexOf("{");
    const statusData = JSON.parse(statusOutput.slice(jsonStart));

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
    const sessions: Session[] = (statusData.sessions?.recent || []).map(
      (s: any) => {
        const keyParts = (s.key || "").split(":");
        const contact = keyParts[2] || keyParts[1] || "Unknown";
        const sessionId = s.sessionId || s.key;
        const totalTokens = s.totalTokens || 0;
        const updatedAt = s.updatedAt || Date.now();
        
        // Calculate token delta
        const lastData = lastTokenCounts.get(sessionId);
        const tokenDelta = lastData ? totalTokens - lastData.tokens : 0;
        lastTokenCounts.set(sessionId, { tokens: totalTokens, timestamp: Date.now() });
        
        const state = deriveSessionState({
          updatedAt,
          aborted: s.abortedLastRun || false,
          percentUsed: s.percentUsed || 0,
          tokenDelta,
        });
        
        return {
          id: sessionId,
          agentId: s.agentId || "main",
          channel: "webchat",
          contact: contact === "main" ? "Console" : contact,
          messageCount: Math.floor(totalTokens / 100),
          lastMessage: undefined,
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
          model: s.model || statusData.sessions?.defaults?.model || "claude-haiku-4-5",
        };
      }
    );

    // Sort by urgency (errors first, then stuck, then running)
    sessions.sort((a, b) => statePriority(a.state) - statePriority(b.state));

    // Generate alerts
    const alerts: Alert[] = [];
    for (const s of sessions) {
      if (s.state === "error") {
        alerts.push({ level: "critical", message: `${s.contact}: ABORTED - check logs`, sessionId: s.id });
      } else if (s.state === "context_risk" && s.contextPercent > 90) {
        alerts.push({ level: "critical", message: `${s.contact}: Context ${s.contextPercent}% - will fail soon`, sessionId: s.id });
      } else if (s.state === "stuck") {
        const mins = Math.floor(s.lastUpdateAgo / 60);
        alerts.push({ level: "warning", message: `${s.contact}: No updates for ${mins}m`, sessionId: s.id });
      } else if (s.state === "context_risk") {
        alerts.push({ level: "warning", message: `${s.contact}: Context ${s.contextPercent}%`, sessionId: s.id });
      }
    }

    // Check if no interrupt channel is linked
    if (channels.every(c => c.status !== "connected")) {
      alerts.push({ level: "info", message: "No messaging channel linked - can't notify you", sessionId: undefined });
    }

    // Parse agents
    const agents: Agent[] = (statusData.sessions?.byAgent || []).map((a: any) => ({
      id: a.agentId,
      name: a.agentId === "main" ? "Clawd" : a.agentId,
      status: "idle" as const,
      model: statusData.sessions?.defaults?.model || "claude-haiku-4-5",
      activeSessions: a.count || 0,
    }));

    const running = sessions.filter(s => s.state === "running").length;
    const needsAttention = sessions.filter(s => ["error", "stuck", "needs_you", "context_risk"].includes(s.state)).length;

    return {
      gateway: {
        connected: true,
        version: "2026.1.24",
        uptime: 3600,
      },
      channels: channels.length > 0 ? channels : [
        { id: "webchat", type: "webchat", status: "connected" },
      ],
      sessions,
      agents: agents.length > 0 ? agents : [
        { id: "main", name: "Clawd", status: "idle", model: "claude-haiku-4-5", activeSessions: 0 },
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
    return getOfflineSnapshot();
  }
}

// Fallback when gateway is offline
function getOfflineSnapshot(): MoltbotSnapshot {
  return {
    gateway: {
      connected: false,
      error: "Gateway unreachable",
    },
    channels: [],
    sessions: [],
    agents: [
      {
        id: "main",
        name: "Clawd",
        status: "error",
        model: "unknown",
        activeSessions: 0,
      },
    ],
    alerts: [{ level: "critical", message: "Gateway offline - start with: clawdbot gateway", sessionId: undefined }],
    summary: { running: 0, needsAttention: 1, healthy: false },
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

export async function getSessionMessages(sessionId: string): Promise<Message[]> {
  try {
    const { readFileSync, existsSync } = await import("fs");
    const sessionFile = `${process.env.HOME}/.clawdbot/agents/main/sessions/${sessionId}.jsonl`;
    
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
                content: content.slice(0, 500) + (content.length > 500 ? "..." : ""),
                timestamp: entry.timestamp || new Date().toISOString(),
                tokens: msg.usage ? {
                  input: msg.usage.input,
                  output: msg.usage.output,
                  total: msg.usage.totalTokens,
                } : undefined,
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

// Get just the last message for a session (for dashboard preview)
export async function getLastMessage(sessionId: string): Promise<string | undefined> {
  const messages = await getSessionMessages(sessionId);
  const lastUserMsg = [...messages].reverse().find(m => m.role === "user");
  return lastUserMsg?.content.slice(0, 60);
}

// Keep getMockSnapshot for testing
export function getMockSnapshot(): MoltbotSnapshot {
  return getRealSnapshot() as any; // Now returns real data!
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
