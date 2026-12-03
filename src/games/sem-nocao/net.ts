import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameView, Settings } from './types';

type Conn = 'connecting' | 'open' | 'closed';
const SESSION_KEY = 'sn_session';

/** Em produção (Vercel) aponta pro servidor no Render; local usa o mesmo host (proxy do Vite). */
const WS_URL =
  import.meta.env.VITE_WS_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

interface Session {
  code: string;
  token: string;
}
const loadSession = (): Session | null => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
};

export function useGame() {
  const [conn, setConn] = useState<Conn>('connecting');
  const [view, setView] = useState<GameView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0); // serverNow - clientNow
  const [resuming, setResuming] = useState(() => !!loadSession());
  const wsRef = useRef<WebSocket | null>(null);
  const retry = useRef(0);
  const errTimer = useRef<number | undefined>(undefined);
  const alive = useRef(true);

  const flashError = useCallback((msg: string) => {
    setError(msg);
    window.clearTimeout(errTimer.current);
    errTimer.current = window.setTimeout(() => setError(null), 3500);
  }, []);

  const connect = useCallback(() => {
    if (!alive.current) return;
    const cur = wsRef.current;
    if (cur && (cur.readyState === WebSocket.OPEN || cur.readyState === WebSocket.CONNECTING)) return;
    setConn('connecting');
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      retry.current = 0;
      setConn('open');
      const s = loadSession();
      if (s) ws.send(JSON.stringify({ t: 'rejoin', ...s }));
      else setResuming(false);
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'state') {
        setOffset(m.serverNow - Date.now());
        setView(m as GameView);
        setResuming(false);
      } else if (m.t === 'joined') {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ code: m.code, token: m.token }));
      } else if (m.t === 'gone') {
        localStorage.removeItem(SESSION_KEY);
        setView(null);
        setResuming(false);
      } else if (m.t === 'error') {
        flashError(m.msg);
        setResuming(false);
      }
    };
    ws.onclose = () => {
      if (wsRef.current === ws) wsRef.current = null;
      setConn('closed');
      if (!alive.current) return;
      const wait = Math.min(5000, 400 * 2 ** retry.current++);
      window.setTimeout(connect, wait);
    };
  }, [flashError]);

  useEffect(() => {
    alive.current = true;
    connect();
    const onVisible = () => document.visibilityState === 'visible' && connect();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', connect);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', connect);
      // saiu do jogo (voltou pro menu): fecha a conexão e para de reconectar
      alive.current = false;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  const send = useCallback((msg: object) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);

  return {
    conn,
    view,
    error,
    offset,
    resuming,
    create: (name: string) => send({ t: 'create', name }),
    join: (code: string, name: string) => send({ t: 'join', code, name }),
    start: () => send({ t: 'start' }),
    settings: (s: Partial<Settings>) => send({ t: 'settings', ...s }),
    submit: (cards: number[]) => send({ t: 'submit', cards }),
    pick: (index: number) => send({ t: 'pick', index }),
    next: () => send({ t: 'next' }),
    skip: () => send({ t: 'skip' }),
    lobby: () => send({ t: 'lobby' }),
    leave: () => send({ t: 'leave' }),
  };
}

export type Game = ReturnType<typeof useGame>;
