import { useCallback, useRef, useState } from "react";
import { sha256Buffer, sha256File } from "../utils/checksum";

const CHUNK_SIZE = 64 * 1024; // 64 KB chunks for WebRTC DataChannel

function getIceServers() {
  const stunRaw = import.meta.env.VITE_STUN_URLS || "stun:stun.l.google.com:19302";
  const servers = stunRaw
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean)
    .map((urls) => ({ urls }));

  const turnUrl = import.meta.env.VITE_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: import.meta.env.VITE_TURN_USERNAME || undefined,
      credential: import.meta.env.VITE_TURN_CREDENTIAL || undefined,
    });
  }
  return servers;
}

export function useWebRTC({ sendSignal, onFileReceived, onFallbackNeeded }) {
  const peersRef = useRef(new Map());
  const incomingRef = useRef(new Map());
  const [p2pTransfers, setP2pTransfers] = useState([]);

  const detectRouteType = async (pc) => {
    try {
      const stats = await pc.getStats();
      let selectedPair = null;
      const candidates = new Map();
      stats.forEach((report) => {
        if (report.type === "local-candidate" || report.type === "remote-candidate") {
          candidates.set(report.id, report);
        }
        if (report.type === "candidate-pair" && (report.selected || report.state === "succeeded")) {
          selectedPair = report;
        }
      });
      if (selectedPair) {
        const local = candidates.get(selectedPair.localCandidateId);
        const remote = candidates.get(selectedPair.remoteCandidateId);
        if (local?.candidateType === "relay" || remote?.candidateType === "relay") {
          return "TURN-relayed";
        }
        return "Direct P2P";
      }
    } catch {
      // ignore stats failure
    }
    return "Direct P2P";
  };

  const setupDataChannel = useCallback(
    (channel, peerId, pc) => {
      channel.binaryType = "arraybuffer";

      channel.onmessage = async (event) => {
        if (typeof event.data === "string") {
          const meta = JSON.parse(event.data);
          if (meta.kind === "file-meta") {
            const route = await detectRouteType(pc);
            incomingRef.current.set(peerId, {
              meta,
              chunks: [],
              received: 0,
              route,
            });
          } else if (meta.kind === "file-eof") {
            const state = incomingRef.current.get(peerId);
            if (!state) return;
            const blob = new Blob(state.chunks, { type: state.meta.mime || "application/octet-stream" });
            const buf = await blob.arrayBuffer();
            const digest = await sha256Buffer(buf);
            const verified = digest === state.meta.checksum;
            incomingRef.current.delete(peerId);
            if (onFileReceived) {
              onFileReceived({
                name: state.meta.name,
                size: state.meta.size,
                blob,
                verified,
                route: state.route,
              });
            }
          }
          return;
        }

        const state = incomingRef.current.get(peerId);
        if (!state) return;
        state.chunks.push(event.data);
        state.received += event.data.byteLength;
      };
    },
    [onFileReceived]
  );

  const getOrCreatePeer = useCallback(
    (peerId) => {
      if (peersRef.current.has(peerId)) {
        return peersRef.current.get(peerId);
      }
      const pc = new RTCPeerConnection({ iceServers: getIceServers() });

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendSignal({
            type: "webrtc_ice",
            target_member_id: peerId,
            payload: e.candidate,
          });
        }
      };

      pc.ondatachannel = (e) => {
        setupDataChannel(e.channel, peerId, pc);
      };

      peersRef.current.set(peerId, pc);
      return pc;
    },
    [sendSignal, setupDataChannel]
  );

  const handleSignal = useCallback(
    async (msg) => {
      const { type, from_member_id, payload } = msg;
      if (!from_member_id) return;

      if (type === "webrtc_offer") {
        const pc = getOrCreatePeer(from_member_id);
        await pc.setRemoteDescription(new RTCSessionDescription(payload));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({
          type: "webrtc_answer",
          target_member_id: from_member_id,
          payload: pc.localDescription,
        });
      } else if (type === "webrtc_answer") {
        const pc = peersRef.current.get(from_member_id);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(payload));
        }
      } else if (type === "webrtc_ice") {
        const pc = peersRef.current.get(from_member_id);
        if (pc && payload) {
          await pc.addIceCandidate(new RTCIceCandidate(payload)).catch(() => {});
        }
      }
    },
    [getOrCreatePeer, sendSignal]
  );

  const sendFileToPeer = useCallback(
    async (peerId, file) => {
      const transferId = `${Date.now()}-${file.name}`;
      setP2pTransfers((prev) => [
        { id: transferId, name: file.name, progress: 0, status: "connecting", route: "Negotiating" },
        ...prev,
      ]);

      try {
        const pc = getOrCreatePeer(peerId);
        const channel = pc.createDataChannel("ghostlab-file");
        setupDataChannel(channel, peerId, pc);

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({
          type: "webrtc_offer",
          target_member_id: peerId,
          payload: pc.localDescription,
        });

        // Wait up to 8s for DataChannel to open, else trigger Cloud fallback
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error("P2P connection timed out")), 8000);
          channel.onopen = () => {
            clearTimeout(timer);
            resolve();
          };
          channel.onerror = () => {
            clearTimeout(timer);
            reject(new Error("DataChannel error"));
          };
        });

        const route = await detectRouteType(pc);
        const checksum = await sha256File(file);
        channel.send(
          JSON.stringify({
            kind: "file-meta",
            name: file.name,
            size: file.size,
            mime: file.type,
            checksum,
          })
        );

        let offset = 0;
        while (offset < file.size) {
          const slice = await file.slice(offset, offset + CHUNK_SIZE).arrayBuffer();
          while (channel.bufferedAmount > CHUNK_SIZE * 16) {
            await new Promise((r) => setTimeout(r, 20));
          }
          channel.send(slice);
          offset += slice.byteLength;
          const pct = Math.min(100, Math.round((offset / file.size) * 100));
          setP2pTransfers((prev) =>
            prev.map((t) =>
              t.id === transferId ? { ...t, progress: pct, status: "sending", route } : t
            )
          );
        }

        channel.send(JSON.stringify({ kind: "file-eof" }));
        setP2pTransfers((prev) =>
          prev.map((t) =>
            t.id === transferId ? { ...t, progress: 100, status: "completed", route } : t
          )
        );
      } catch (err) {
        setP2pTransfers((prev) =>
          prev.map((t) =>
            t.id === transferId ? { ...t, status: "fallback-cloud", route: "Cloud Fallback" } : t
          )
        );
        if (onFallbackNeeded) {
          onFallbackNeeded(file, err.message);
        }
      }
    },
    [getOrCreatePeer, onFallbackNeeded, sendSignal, setupDataChannel]
  );

  return { p2pTransfers, handleSignal, sendFileToPeer };
}
