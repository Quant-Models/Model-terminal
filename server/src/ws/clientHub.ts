// ============================================================================
// Client Hub — Socket.IO hub with multi-source price streaming
// Routes subscriptions through pricePoller (equities) and cryptoWs (crypto).
// ============================================================================

import type { Server, Socket } from 'socket.io';
import { subscribe as subscribeLSE, unsubscribe as unsubscribeLSE, getSubscribedSymbols, setTickCallback as setLSETickCallback } from './lseStream.js';
import { startEquityPolling, stopEquityPolling, startCryptoPolling, stopCryptoPolling, setTickCallback as setPollerTickCallback, type PriceTick } from '../services/pricePoller.js';
import { subscribeCrypto, unsubscribeCrypto, setPriceCallback as setCryptoPriceCallback, getSubscribedCrypto } from '../services/cryptoWs.js';

const clientSubscriptions = new Map<string, Set<string>>();

function isCryptoSymbol(symbol: string): boolean {
  return symbol.endsWith('USDT') || symbol.endsWith('USD');
}

function classifySymbol(symbol: string): 'crypto' | 'equity' {
  if (isCryptoSymbol(symbol)) return 'crypto';
  return 'equity';
}

export function initClientHub(io: Server) {
  // ── Fan-out from LSE (legacy) ───────────────────────────────────────
  setLSETickCallback((symbol: string, data: Record<string, unknown>) => {
    io.emit('tick', { symbol, source: 'lse', ...data });
  });

  // ── Fan-out from price poller (Yahoo + Binance) ─────────────────────
  setPollerTickCallback((tick: PriceTick) => {
    io.emit('tick', { ...tick });
  });

  // ── Fan-out from crypto WebSocket (Binance stream) ──────────────────
  setCryptoPriceCallback((_symbol, data) => {
    io.emit('tick', { source: 'binance_ws', ...data });
  });

  io.on('connection', (socket: Socket) => {
    console.log(`[WS] Client connected: ${socket.id}`);
    clientSubscriptions.set(socket.id, new Set());

    socket.on('subscribe', (symbols: string[]) => {
      const valid = symbols.filter((s) => typeof s === 'string' && s.length > 0).slice(0, 20);
      const clientSubs = clientSubscriptions.get(socket.id)!;

      const equities: string[] = [];
      const crypto: string[] = [];

      for (const s of valid) {
        clientSubs.add(s);
        if (classifySymbol(s) === 'crypto') {
          crypto.push(s);
        } else {
          equities.push(s);
        }
      }

      // Route to correct source
      if (equities.length > 0) {
        subscribeLSE(equities); // LSE legacy (if available)
        startEquityPolling(equities); // Yahoo Finance
      }
      if (crypto.length > 0) {
        subscribeCrypto(crypto); // Binance WebSocket
        startCryptoPolling(crypto); // Binance REST fallback
      }

      socket.emit('subscribed', { symbols: valid });
      console.log(`[WS] ${socket.id} subscribed to: ${valid.join(', ')}`);
    });

    socket.on('unsubscribe', (symbols: string[]) => {
      const clientSubs = clientSubscriptions.get(socket.id);
      if (!clientSubs) return;

      const equitiesToUnsub: string[] = [];
      const cryptoToUnsub: string[] = [];

      for (const s of symbols) {
        clientSubs.delete(s);
        if (classifySymbol(s) === 'crypto') cryptoToUnsub.push(s);
        else equitiesToUnsub.push(s);
      }

      // Only unsubscribe from source if no other client still needs it
      for (const s of equitiesToUnsub) {
        let needed = false;
        for (const [, subs] of clientSubscriptions) {
          if (subs.has(s)) { needed = true; break; }
        }
        if (!needed) {
          stopEquityPolling([s]);
          unsubscribeLSE([s]);
        }
      }

      for (const s of cryptoToUnsub) {
        let needed = false;
        for (const [, subs] of clientSubscriptions) {
          if (subs.has(s)) { needed = true; break; }
        }
        if (!needed) {
          stopCryptoPolling([s]);
          unsubscribeCrypto([s]);
        }
      }

      socket.emit('unsubscribed', { symbols });
    });

    socket.on('getSymbols', () => {
      socket.emit('symbols', getSubscribedSymbols());
    });

    socket.on('disconnect', () => {
      console.log(`[WS] Client disconnected: ${socket.id}`);
      const clientSubs = clientSubscriptions.get(socket.id);
      clientSubscriptions.delete(socket.id);
      if (!clientSubs) return;

      // Drop subscriptions no other client still wants
      for (const s of clientSubs) {
        let needed = false;
        for (const [, subs] of clientSubscriptions) {
          if (subs.has(s)) { needed = true; break; }
        }
        if (!needed) {
          if (classifySymbol(s) === 'crypto') {
            stopCryptoPolling([s]);
            unsubscribeCrypto([s]);
          } else {
            stopEquityPolling([s]);
            unsubscribeLSE([s]);
          }
        }
      }
    });
  });
}
