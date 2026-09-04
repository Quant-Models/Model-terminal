import type { Server, Socket } from 'socket.io';
import { subscribe, unsubscribe, getSubscribedSymbols, setTickCallback } from './lseStream.js';

const clientSubscriptions = new Map<string, Set<string>>();

export function initClientHub(io: Server) {
  // Fan-out LSE ticks to all connected clients
  setTickCallback((symbol: string, data: Record<string, unknown>) => {
    io.emit('tick', { symbol, ...data });
  });

  io.on('connection', (socket: Socket) => {
    console.log(`[WS] Client connected: ${socket.id}`);
    clientSubscriptions.set(socket.id, new Set());

    socket.on('subscribe', (symbols: string[]) => {
      const valid = symbols.filter((s) => typeof s === 'string' && s.length > 0).slice(0, 10);
      const clientSubs = clientSubscriptions.get(socket.id)!;

      for (const s of valid) clientSubs.add(s);

      subscribe(valid);
      socket.emit('subscribed', { symbols: valid });
      console.log(`[WS] ${socket.id} subscribed to: ${valid.join(', ')}`);
    });

    socket.on('unsubscribe', (symbols: string[]) => {
      const clientSubs = clientSubscriptions.get(socket.id);
      if (!clientSubs) return;

      for (const s of symbols) clientSubs.delete(s);

      // Only unsubscribe from LSE if no other client needs the symbol
      for (const s of symbols) {
        let needed = false;
        for (const [, subs] of clientSubscriptions) {
          if (subs.has(s)) { needed = true; break; }
        }
        if (!needed) unsubscribe([s]);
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

      // Drop LSE subscriptions no other client still wants
      for (const s of clientSubs) {
        let needed = false;
        for (const [, subs] of clientSubscriptions) {
          if (subs.has(s)) { needed = true; break; }
        }
        if (!needed) unsubscribe([s]);
      }
    });
  });
}
