import { useCallback, useEffect, useRef, useState } from 'react';
import type { Settings, View } from './tipos-online';

type Conn = 'connecting' | 'open' | 'closed';
const SESSION_KEY = 'lixo_session';

/** Mesmo servidor do Sem Noção e do Golpe. Em produção aponta pro Render; local usa o proxy do Vite. */
const WS_URL =
  import.meta.env.VITE_WS_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

interface Session {
  code: string;
  token: string;
}
// Modo demo/bot (?bot=Nome ou ?demo=host): cada quadro é um jogador; a sessão fica só na memória.
const PARAMS = new URLSearchParams(location.search);
export const SEM_SESSAO = PARAMS.has('bot') || PARAMS.has('demo');
export const temSessao = (): boolean => {
  if (SEM_SESSAO) return false;
  try {
    return !!localStorage.getItem(SESSION_KEY);
  } catch {
    return false;
  }
};
const loadSession = (): Session | null => {
  if (SEM_SESSAO) return null;
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
};

export function useLixo() {
  const [conn, setConn] = useState<Conn>('connecting');
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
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
      if (s) ws.send(JSON.stringify({ t: 'rejoin', game: 'amigo-lixo', ...s }));
      else setResuming(false);
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'state') {
        setOffset(m.serverNow - Date.now());
        setView(m as View);
        setResuming(false);
      } else if (m.t === 'joined') {
        if (!SEM_SESSAO) localStorage.setItem(SESSION_KEY, JSON.stringify({ code: m.code, token: m.token }));
      } else if (m.t === 'gone') {
        if (!SEM_SESSAO) localStorage.removeItem(SESSION_KEY);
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
    create: (name: string, code?: string) => send({ t: 'create', game: 'amigo-lixo', name, code }),
    join: (code: string, name: string) => send({ t: 'join', game: 'amigo-lixo', code, name }),
    settings: (s: Settings) => send({ t: 'settings', ...s }),
    start: () => send({ t: 'start' }),
    choose: (id: number) => send({ t: 'choose', id }),
    redraw: () => send({ t: 'redraw' }),
    point: () => send({ t: 'point' }),
    mark: (ids: string[]) => send({ t: 'mark', ids }),
    confirm: () => send({ t: 'confirm' }),
    next: () => send({ t: 'next' }),
    skip: () => send({ t: 'skip' }),
    prenda: () => send({ t: 'prenda' }),
    lobby: () => send({ t: 'lobby' }),
    leave: () => send({ t: 'leave' }),
  };
}

export type Lixo = ReturnType<typeof useLixo>;
