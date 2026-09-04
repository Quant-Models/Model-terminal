import { useEffect, useRef, useState, useCallback } from 'react';
import { io, type Socket } from 'socket.io-client';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:3001';

export interface Tick {
  symbol: string;
  price?: number;
  bid?: number;
  ask?: number;
  volume?: number;
  timestamp?: string;
  [key: string]: unknown;
}

export function useMarketStream(symbols: string[]) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [ticks, setTicks] = useState<Map<string, Tick>>(new Map());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const socket = io(WS_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setError(null);
      if (symbols.length > 0) {
        socket.emit('subscribe', symbols);
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('connect_error', (err) => {
      setError(err.message);
    });

    socket.on('tick', (data: Tick) => {
      setTicks((prev) => {
        const next = new Map(prev);
        next.set(data.symbol, data);
        return next;
      });
    });

    socket.on('subscribed', ({ symbols: subs }) => {
      console.log('[Stream] Subscribed to:', subs);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update subscriptions when symbols change
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !connected) return;

    socket.emit('subscribe', symbols);
  }, [symbols, connected]);

  const subscribeTo = useCallback((newSymbols: string[]) => {
    socketRef.current?.emit('subscribe', newSymbols);
  }, []);

  const unsubscribeFrom = useCallback((oldSymbols: string[]) => {
    socketRef.current?.emit('unsubscribe', oldSymbols);
  }, []);

  return {
    connected,
    ticks,
    error,
    subscribeTo,
    unsubscribeFrom,
  };
}
