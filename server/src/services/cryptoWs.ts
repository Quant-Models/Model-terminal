// ============================================================================
// Crypto WebSocket — Binance stream for sub-second crypto price updates
// Connects to wss://stream.binance.com/ws/<streamName> for real-time data.
// ============================================================================

import WebSocket from 'ws';

type PriceCallback = (symbol: string, data: PriceTick) => void;

export interface PriceTick {
  symbol: string;
  price: number;
  bid: number;
  ask: number;
  volume24h: number;
  change24h: number;
  change24hPct: number;
  timestamp: number;
}

const BASE = 'wss://stream.binance.com/ws';

let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let subscribedStreams = new Set<string>();
let onPrice: PriceCallback | null = null;
let connectionCount = 0;

function buildStreamName(symbol: string): string {
  return `${symbol.toLowerCase()}@ticker`;
}

function connect() {
  if (ws?.readyState === WebSocket.OPEN || ws?.readyState === WebSocket.CONNECTING) return;
  if (subscribedStreams.size === 0) return;

  const streamNames = [...subscribedStreams].join('/');
  const url = `${BASE}/${streamNames}`;
  ws = new WebSocket(url);

  ws.on('open', () => {
    connectionCount++;
    console.log(`[Crypto WS] Connected (stream ${subscribedStreams.size} symbols)`);
  });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as {
        s?: string;
        c?: string;
        b?: string;
        a?: string;
        v?: string;
        P?: string;
        p?: string;
      };
      if (msg.s && msg.c && onPrice) {
        onPrice(msg.s, {
          symbol: msg.s,
          price: parseFloat(msg.c),
          bid: parseFloat(msg.b ?? '0'),
          ask: parseFloat(msg.a ?? '0'),
          volume24h: parseFloat(msg.v ?? '0'),
          change24h: parseFloat(msg.p ?? '0'),
          change24hPct: parseFloat(msg.P ?? '0'),
          timestamp: Date.now(),
        });
      }
    } catch {
      // ignore malformed messages
    }
  });

  ws.on('close', () => {
    console.log('[Crypto WS] Disconnected, reconnecting in 2s...');
    scheduleReconnect();
  });

  ws.on('error', (err) => {
    console.error('[Crypto WS] Error:', err.message);
  });
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, 2000);
}

export function subscribeCrypto(symbols: string[]) {
  let changed = false;
  for (const s of symbols) {
    const stream = buildStreamName(s);
    if (!subscribedStreams.has(stream)) {
      subscribedStreams.add(stream);
      changed = true;
    }
  }
  if (changed && ws?.readyState === WebSocket.OPEN) {
    // Binance requires reconnect to add new streams
    ws.close();
    ws = null;
  }
  connect();
}

export function unsubscribeCrypto(symbols: string[]) {
  let changed = false;
  for (const s of symbols) {
    const stream = buildStreamName(s);
    if (subscribedStreams.delete(stream)) {
      changed = true;
    }
  }
  if (changed && subscribedStreams.size === 0) {
    ws?.close();
    ws = null;
  } else if (changed && ws?.readyState === WebSocket.OPEN) {
    ws.close();
    ws = null;
    connect();
  }
}

export function setPriceCallback(cb: PriceCallback | null) {
  onPrice = cb;
}

export function getSubscribedCrypto(): string[] {
  return [...subscribedStreams].map((s) => s.replace('@ticker', '').toUpperCase());
}

export function disconnectCrypto() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (ws) {
    ws.close();
    ws = null;
  }
  subscribedStreams.clear();
}
