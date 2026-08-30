import WebSocket from 'ws';
import { env } from '../config.js';

const LSE_WS_URL = 'wss://ws.londonstrategicedge.com';

type TickCallback = (symbol: string, data: Record<string, unknown>) => void;

let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let subscribedSymbols = new Set<string>();
let onTick: TickCallback | null = null;

function connect() {
  const wsState = ws?.readyState;
  if (wsState === WebSocket.OPEN || wsState === WebSocket.CONNECTING) return;

  const url = `${LSE_WS_URL}?api_key=${env.LSE_API_KEY}`;
  ws = new WebSocket(url);

  ws.on('open', () => {
    console.log('[LSE WS] Connected');
    // Re-subscribe to all symbols
    for (const symbol of subscribedSymbols) {
      ws!.send(JSON.stringify({ action: 'subscribe', symbol }));
    }
  });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.symbol && onTick) {
        onTick(msg.symbol, msg);
      }
    } catch {
      // ignore malformed messages
    }
  });

  ws.on('close', () => {
    console.log('[LSE WS] Disconnected, reconnecting in 3s...');
    scheduleReconnect();
  });

  ws.on('error', (err) => {
    console.error('[LSE WS] Error:', err.message);
  });
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, 3000);
}

export function subscribe(symbols: string[]) {
  for (const s of symbols) {
    if (!subscribedSymbols.has(s)) {
      subscribedSymbols.add(s);
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ action: 'subscribe', symbol: s }));
      }
    }
  }
  if (ws?.readyState !== WebSocket.OPEN) connect();
}

export function unsubscribe(symbols: string[]) {
  for (const s of symbols) {
    subscribedSymbols.delete(s);
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ action: 'unsubscribe', symbol: s }));
    }
  }
}

export function getSubscribedSymbols(): string[] {
  return [...subscribedSymbols];
}

export function setTickCallback(cb: TickCallback | null) {
  onTick = cb;
}

export function disconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (ws) {
    ws.close();
    ws = null;
  }
  subscribedSymbols.clear();
}
