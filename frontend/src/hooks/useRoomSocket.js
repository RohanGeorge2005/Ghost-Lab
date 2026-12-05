import { useCallback, useEffect, useRef, useState } from "react";
import { getEffectiveRoomToken } from "../services/api";
import { isTauri } from "../utils/tauri";

function getWsBaseUrl() {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (isTauri()) return "ws://localhost:8000";
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}`;
}

export function useRoomSocket(roomId, onMessage) {
  const [connected, setConnected] = useState(false);
  const [onlineMemberIds, setOnlineMemberIds] = useState([]);
  const wsRef = useRef(null);
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    const token = getEffectiveRoomToken(roomId);
    if (!roomId || !token) return;

    const url = `${getWsBaseUrl()}/ws/rooms/${roomId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "presence" && Array.isArray(data.online_member_ids)) {
          setOnlineMemberIds(data.online_member_ids);
        }
        if (onMessageRef.current) {
          onMessageRef.current(data);
        }
      } catch {
        // ignore malformed frames
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [roomId]);

  const sendSignal = useCallback((payload) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  return { connected, onlineMemberIds, sendSignal };
}
