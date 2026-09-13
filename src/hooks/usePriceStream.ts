// ============================================================================
// usePriceStream — Frontend hook for real-time price streaming via Socket.IO
// ============================================================================

import { useState, useEffect, useRef, useCallback } from 'react';
import { io, type Socket } from 'socket.io-client';

export interface PriceTick {
  symbol: string;
  source: string;
  price: number;
  name?: string;
  assetClass?: string;
  change24h?: number;
  change24hPct?: number;
  volume24h?: number;
  timestamp?: number;
}

interface UsePriceStreamResult {
  prices: Record<string, PriceTick>;
  subscribe: (symbols: string[]) => void;
  unsubscribe: (symbols: string[]) => void;
  isConnected: boolean;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const RECONNECT_DELAY = 3000;

export function usePriceStream(): UsePriceStreamResult {
  const [prices, setPrices] = useState<Record<string, PriceTick>>({});
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const subscribedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const socket = io(API_BASE, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: RECONNECT_DELAY,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      // Re-subscribe to all symbols
      const symbols = [...subscribedRef.current];
      if (symbols.length > 0) {
        socket.emit('subscribe', symbols);
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('tick', (data: PriceTick) => {
      if (data.symbol && data.price > 0) {
        setPrices((prev) => ({
          ...prev,
          [data.symbol]: {
            ...data,
            timestamp: data.timestamp || Date.now(),
          },
        }));
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const subscribe = useCallback((symbols: string[]) => {
    for (const s of symbols) subscribedRef.current.add(s);
    if (socketRef.current?.connected) {
      socketRef.current.emit('subscribe', symbols);
    }
  }, []);

  const unsubscribe = useCallback((symbols: string[]) => {
    for (const s of symbols) subscribedRef.current.delete(s);
    if (socketRef.current?.connected) {
      socketRef.current.emit('unsubscribe', symbols);
    }
  }, []);

  return { prices, subscribe, unsubscribe, isConnected };
}

// ── Singleton for global use ──────────────────────────────────────────────

let globalSocket: Socket | null = null;
let globalPrices: Record<string, PriceTick> = {};
let globalListeners: Set<() => void> = new Set();

function getOrCreateGlobal(): Socket {
  if (globalSocket) return globalSocket;

  globalSocket = io(API_BASE, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: RECONNECT_DELAY,
  });

  globalSocket.on('tick', (data: PriceTick) => {
    if (data.symbol && data.price > 0) {
      globalPrices = {
        ...globalPrices,
        [data.symbol]: { ...data, timestamp: data.timestamp || Date.now() },
      };
      for (const listener of globalListeners) {
        listener();
      }
    }
  });

  return globalSocket;
}

export function useGlobalPriceStream(symbols: string[]): Record<string, PriceTick> {
  const [, forceUpdate] = useState(0);
  const socket = getOrCreateGlobal();

  useEffect(() => {
    if (symbols.length > 0 && socket.connected) {
      socket.emit('subscribe', symbols);
    }
    return () => {
      if (symbols.length > 0 && socket.connected) {
        socket.emit('unsubscribe', symbols);
      }
    };
  }, [symbols.join(','), socket.connected]);

  useEffect(() => {
    const listener = () => forceUpdate((n) => n + 1);
    globalListeners.add(listener);
    return () => { globalListeners.delete(listener); };
  }, []);

  return globalPrices;
}
