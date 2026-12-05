import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  UploadCloud,
  Download,
  Trash2,
  UserX,
  QrCode,
  Copy,
  Share2,
  Wifi,
  WifiOff,
  Clock,
  ShieldAlert,
  Send,
  RefreshCw,
} from "lucide-react";
import { useToast } from "../context/ToastContext";
import { useActiveRoom } from "../context/ActiveRoomContext";
import { formatRoomCode } from "../context/HostModeContext";
import { filesApi, getApiBase, roomsApi } from "../services/api";
import { formatBytes, sha256File } from "../utils/checksum";
import { useRoomSocket } from "../hooks/useRoomSocket";
import { useWebRTC } from "../hooks/useWebRTC";
import QrModal from "../components/QrModal";
import ConfirmDialog from "../components/ConfirmDialog";

const CHUNK_SIZE = 5 * 1024 * 1024; // 5 MB chunks

export default function RoomWorkspacePage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { setActiveRoom } = useActiveRoom();
  const fileInputRef = useRef(null);

  const [room, setRoom] = useState(null);
  const [files, setFiles] = useState([]);
  const [p2pInbox, setP2pInbox] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState("--:--");
  const [uploads, setUploads] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);

  const savedCode = useMemo(
    () => sessionStorage.getItem(`ghostlab_code_${roomId}`) || "",
    [roomId]
  );

  const inviteUrl = savedCode
    ? `${window.location.origin}/rooms/join?code=${encodeURIComponent(savedCode)}`
    : `${window.location.origin}/rooms/join`;

  const loadRoomData = useCallback(async () => {
    try {
      const [roomData, filesData] = await Promise.all([
        roomsApi.get(roomId),
        filesApi.list(roomId),
      ]);
      setRoom(roomData);
      setFiles(filesData);
      setActiveRoom({
        id: roomData.id,
        name: roomData.name,
        peerCount: roomData.members?.length || 1,
        onUploaded: () => loadRoomData(),
      });
      setError("");
    } catch (err) {
      if (err.status === 410) {
        navigate("/rooms/expired", { replace: true });
        return;
      }
      setError(err.message || "Unable to load room.");
    } finally {
      setLoading(false);
    }
  }, [navigate, roomId]);

  useEffect(() => {
    loadRoomData();
  }, [loadRoomData]);

  // Live expiry countdown
  useEffect(() => {
    if (!room?.expires_at) return;
    const tick = () => {
      const diff = new Date(room.expires_at).getTime() - Date.now();
      if (diff <= 0) {
        setCountdown("00:00");
        navigate("/rooms/expired", { replace: true });
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      const pad = (n) => String(n).padStart(2, "0");
      setCountdown(hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [navigate, room?.expires_at]);

  const uploadToCloud = useCallback(
    async (file) => {
      const uploadId = `${Date.now()}-${file.name}`;
      setUploads((prev) => [
        { id: uploadId, name: file.name, size: file.size, progress: 0, status: "hashing", file },
        ...prev,
      ]);

      try {
        const checksum = await sha256File(file);
        setUploads((prev) =>
          prev.map((u) => (u.id === uploadId ? { ...u, status: "uploading" } : u))
        );

        const session = await filesApi.createUploadSession(roomId, {
          filename: file.name,
          file_size: file.size,
          checksum,
        });

        const apiBase = getApiBase();
        const targetUrl = session.upload_url.startsWith("http")
          ? session.upload_url
          : `${apiBase}${session.upload_url}`;

        if (session.storage_backend === "local" && file.size > CHUNK_SIZE) {
          let offset = 0;
          let chunkIdx = 0;
          while (offset < file.size) {
            const slice = file.slice(offset, offset + CHUNK_SIZE);
            const url = chunkIdx === 0 ? targetUrl : `${targetUrl}?append=true`;
            const res = await fetch(url, { method: "PUT", body: slice });
            if (!res.ok) throw new Error("Chunk upload failed");
            offset += slice.size;
            chunkIdx++;
            const pct = Math.min(100, Math.round((offset / file.size) * 100));
            setUploads((prev) =>
              prev.map((u) => (u.id === uploadId ? { ...u, progress: pct } : u))
            );
          }
        } else {
          const res = await fetch(targetUrl, {
            method: "PUT",
            body: file,
          });
          if (!res.ok) throw new Error("Upload failed");
          setUploads((prev) =>
            prev.map((u) => (u.id === uploadId ? { ...u, progress: 100 } : u))
          );
        }

        await filesApi.completeUpload(roomId, {
          file_id: session.file_id,
          checksum,
        });

        setUploads((prev) =>
          prev.map((u) => (u.id === uploadId ? { ...u, status: "completed", progress: 100 } : u))
        );
        showToast(`${file.name} uploaded!`, "mint");
        loadRoomData();
      } catch (err) {
        setUploads((prev) =>
          prev.map((u) =>
            u.id === uploadId ? { ...u, status: "failed", error: err.message } : u
          )
        );
        showToast(err.message || `Failed to upload ${file.name}`, "error");
      }
    },
    [loadRoomData, roomId, showToast]
  );

  // WebSocket + WebRTC wiring
  const webrtcSignalRef = useRef(null);
  const { connected, onlineMemberIds, sendSignal } = useRoomSocket(roomId, (msg) => {
    if (msg.type === "room_update") {
      if (msg.event === "room_closed") {
        navigate("/rooms/expired", { replace: true });
        return;
      }
      if (msg.event === "you_were_revoked") {
        showToast("Your access to this room was revoked.", "error");
        navigate("/share", { replace: true });
        return;
      }
      loadRoomData();
    } else if (
      msg.type === "webrtc_offer" ||
      msg.type === "webrtc_answer" ||
      msg.type === "webrtc_ice"
    ) {
      webrtcSignalRef.current?.(msg);
    }
  });

  const { p2pTransfers, handleSignal, sendFileToPeer } = useWebRTC({
    sendSignal,
    onFileReceived: ({ name, size, blob, verified, route }) => {
      const url = URL.createObjectURL(blob);
      setP2pInbox((prev) => [{ name, size, url, verified, route, id: Date.now() }, ...prev]);
      showToast(`Received ${name} (${route})`, verified ? "mint" : "pink");
    },
    onFallbackNeeded: (file, reason) => {
      showToast(`P2P unavailable (${reason}) — falling back to Cloud`, "yellow");
      uploadToCloud(file);
    },
  });

  useEffect(() => {
    webrtcSignalRef.current = handleSignal;
  }, [handleSignal]);

  const handleFilesSelected = (fileList) => {
    if (!fileList || fileList.length === 0) return;
    Array.from(fileList).forEach((file) => {
      if (room?.transfer_mode === "p2p") {
        const otherPeers = onlineMemberIds.filter((id) => id !== room.your_member_id);
        if (otherPeers.length > 0) {
          sendFileToPeer(otherPeers[0], file);
          return;
        }
      }
      uploadToCloud(file);
    });
  };

  const handleDownload = async (file) => {
    try {
      const res = await filesApi.getDownloadUrl(file.id, roomId);
      const apiBase = getApiBase();
      const url = res.download_url.startsWith("http")
        ? res.download_url
        : `${apiBase}${res.download_url}`;
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      showToast(err.message || "Download failed", "error");
    }
  };

  const handleDeleteFile = async (fileId) => {
    try {
      await filesApi.deleteFile(fileId);
      showToast("File removed.", "yellow");
      loadRoomData();
    } catch (err) {
      showToast(err.message || "Could not remove file", "error");
    }
  };

  const handleRevokeMember = async (memberId) => {
    try {
      await roomsApi.revokeMember(roomId, memberId);
      showToast("Participant revoked.", "pink");
      loadRoomData();
    } catch (err) {
      showToast(err.message || "Could not revoke participant", "error");
    }
  };

  const handleCloseRoom = async () => {
    try {
      await roomsApi.close(roomId);
      setCloseConfirmOpen(false);
      showToast("Room closed.", "pink");
      navigate("/share");
    } catch (err) {
      showToast(err.message || "Could not close room", "error");
    }
  };

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied!`, "mint");
    } catch {
      showToast("Clipboard access denied.", "error");
    }
  };

  if (loading) {
    return <div className="toon-card p-6">Loading room workspace...</div>;
  }

  if (error || !room) {
    return (
      <div className="toon-card p-6 max-w-md mx-auto text-center space-y-3">
        <ShieldAlert className="w-8 h-8 mx-auto text-[#FF6B9D]" />
        <h1 className="text-xl font-bold">Access Denied or Unavailable</h1>
        <p className="text-sm text-[#18181B]/75">{error || "Room not found."}</p>
      </div>
    );
  }

  const isOwner = room.your_role === "owner";
  const otherOnlinePeers = onlineMemberIds.filter((id) => id !== room.your_member_id);

  return (
    <div className="space-y-6">
      {/* Room Header */}
      <div className="toon-card-paper p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{room.name}</h1>
            <span className="toon-pill bg-[#38BDF8] px-2.5 py-0.5 text-[11px] font-mono-code font-bold uppercase">
              {room.transfer_mode}
            </span>
            <span
              className={`toon-pill px-2.5 py-0.5 text-[11px] font-bold flex items-center gap-1 ${
                connected ? "bg-[#4ADE80]" : "bg-[#FF6B9D]"
              }`}
            >
              {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {connected ? "Live" : "Reconnecting"}
            </span>
          </div>
          <p className="font-mono-code text-xs text-[#18181B]/65">ID: {room.id}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="toon-pill bg-[#FFE600] px-3.5 py-1.5 font-mono-code text-sm font-bold flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            {countdown}
          </div>
          {savedCode && (
            <button
              type="button"
              onClick={() => copyText(savedCode, "Room number")}
              className="toon-btn bg-[#FFFDF7] px-3.5 py-1.5 text-sm font-mono-code font-bold tracking-[0.18em]"
              title="Click to copy 6-digit room number"
            >
              <Copy className="w-3.5 h-3.5" />
              {formatRoomCode(savedCode)}
            </button>
          )}
          <button
            type="button"
            onClick={() => copyText(inviteUrl, "Invite link")}
            className="toon-btn bg-[#FFFDF7] px-3 py-1.5 text-xs"
          >
            <Share2 className="w-3.5 h-3.5" />
            Invite
          </button>
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="toon-btn bg-[#C084FC] px-3 py-1.5 text-xs"
          >
            <QrCode className="w-3.5 h-3.5" />
            QR
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => setCloseConfirmOpen(true)}
              className="toon-btn bg-[#FF6B9D] px-3 py-1.5 text-xs"
            >
              Close Room
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 cols: Upload & Files */}
        <div className="lg:col-span-2 space-y-5">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            className={`toon-card p-6 text-center space-y-3 border-dashed transition-colors ${
              dragging ? "bg-[#FFE600]/40" : "bg-[#FFFDF7]"
            }`}
          >
            <UploadCloud className="w-10 h-10 mx-auto" />
            <div className="space-y-1">
              <p className="font-bold text-base">Drag &amp; drop files here</p>
              <p className="text-xs text-[#18181B]/70">
                Up to 500 MB per file • 2 GB room cap • PDF, Office, Images, Audio/Video, ZIP/RAR
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="toon-btn bg-[#FFE600] px-4 py-2 text-sm"
              >
                Choose Files (Cloud)
              </button>
              {otherOnlinePeers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.onchange = () => {
                      if (input.files?.[0]) {
                        sendFileToPeer(otherOnlinePeers[0], input.files[0]);
                      }
                    };
                    input.click();
                  }}
                  className="toon-btn bg-[#4ADE80] px-4 py-2 text-sm"
                >
                  <Send className="w-4 h-4" />
                  Send Direct P2P
                </button>
              )}
            </div>
          </div>

          {/* Active Uploads / P2P Progress */}
          {(uploads.length > 0 || p2pTransfers.length > 0) && (
            <div className="toon-card p-4 space-y-2.5">
              <h2 className="text-sm font-bold uppercase font-mono-code">Active Transfers</h2>
              {uploads.map((u) => (
                <div key={u.id} className="bg-[#FFF6E5] border-2 border-[#18181B] rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="truncate">{u.name}</span>
                    <span className="font-mono-code">
                      Cloud • {u.status} ({u.progress}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-white border border-[#18181B] rounded-full overflow-hidden">
                    <div className="h-full bg-[#4ADE80]" style={{ width: `${u.progress}%` }} />
                  </div>
                  {u.status === "failed" && (
                    <button
                      type="button"
                      onClick={() => uploadToCloud(u.file)}
                      className="toon-btn bg-[#FFE600] px-2.5 py-1 text-xs"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Retry
                    </button>
                  )}
                </div>
              ))}
              {p2pTransfers.map((t) => (
                <div key={t.id} className="bg-[#FFF6E5] border-2 border-[#18181B] rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="truncate">{t.name}</span>
                    <span className="font-mono-code">
                      {t.route} • {t.status} ({t.progress}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-white border border-[#18181B] rounded-full overflow-hidden">
                    <div className="h-full bg-[#38BDF8]" style={{ width: `${t.progress}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* P2P Received Files */}
          {p2pInbox.length > 0 && (
            <div className="toon-card p-4 space-y-2.5">
              <h2 className="text-sm font-bold uppercase font-mono-code">Received via P2P</h2>
              {p2pInbox.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 bg-[#4ADE80]/25 border-2 border-[#18181B] rounded-xl p-3"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{item.name}</p>
                    <p className="text-xs font-mono-code">
                      {formatBytes(item.size)} • {item.route} •{" "}
                      {item.verified ? "Checksum OK" : "Checksum mismatch"}
                    </p>
                  </div>
                  <a
                    href={item.url}
                    download={item.name}
                    className="toon-btn bg-[#FFE600] px-3 py-1.5 text-xs shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Save
                  </a>
                </div>
              ))}
            </div>
          )}

          {/* Cloud Files List */}
          <div className="toon-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Room Files ({files.length}/20)</h2>
              <span className="text-xs font-mono-code text-[#18181B]/70">Cloud-based</span>
            </div>

            {files.length === 0 ? (
              <p className="text-sm text-[#18181B]/65 py-4 text-center">
                No files uploaded yet. Drop a file above to share it securely.
              </p>
            ) : (
              <div className="space-y-2.5">
                {files.map((f) => (
                  <div
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF7] border-2 border-[#18181B] rounded-xl p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm truncate">{f.original_filename}</p>
                      <p className="text-xs font-mono-code text-[#18181B]/65">
                        {formatBytes(f.file_size)} • {f.mime_type}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownload(f)}
                        className="toon-btn bg-[#38BDF8] px-3 py-1.5 text-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => handleDeleteFile(f.id)}
                          aria-label={`Remove ${f.original_filename}`}
                          className="toon-btn bg-[#FF6B9D] px-2.5 py-1.5 text-xs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right col: Participants */}
        <div className="toon-card p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">
              Participants ({room.members.length}/{room.max_members})
            </h2>
          </div>

          <div className="space-y-2.5">
            {room.members.map((m) => {
              const isOnline = onlineMemberIds.includes(m.id);
              const isMe = m.id === room.your_member_id;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 bg-[#FFF6E5] border-2 border-[#18181B] rounded-xl p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full border border-[#18181B] ${
                          isOnline ? "bg-[#4ADE80]" : "bg-gray-300"
                        }`}
                      />
                      <span className="font-bold text-sm truncate">
                        {m.display_name} {isMe && "(You)"}
                      </span>
                    </div>
                    <span className="font-mono-code text-[11px] uppercase text-[#18181B]/65">
                      {m.role}
                    </span>
                  </div>

                  {isOwner && m.role !== "owner" && (
                    <button
                      type="button"
                      onClick={() => handleRevokeMember(m.id)}
                      title="Revoke participant"
                      aria-label={`Revoke ${m.display_name}`}
                      className="toon-btn bg-[#FF6B9D] px-2.5 py-1.5 text-xs"
                    >
                      <UserX className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <QrModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        roomCode={savedCode}
        inviteUrl={inviteUrl}
        roomName={room.name}
      />

      <ConfirmDialog
        open={closeConfirmOpen}
        title="Close Room?"
        message="Closing this room will immediately disconnect all participants and schedule all uploaded files for deletion."
        confirmLabel="Yes, Close Room"
        onConfirm={handleCloseRoom}
        onCancel={() => setCloseConfirmOpen(false)}
      />
    </div>
  );
}
