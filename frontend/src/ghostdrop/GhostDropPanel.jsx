import { useCallback, useEffect, useRef, useState } from "react";
import {
  Settings,
  X,
  UploadCloud,
  FolderOpen,
  FilePlus,
  ExternalLink,
  AlertTriangle,
  Users,
} from "lucide-react";
import GhostLogo from "../components/GhostLogo";
import DropConfirmation from "./DropConfirmation";
import TransferQueue from "./TransferQueue";
import { invokeTauri, listenTauri } from "../utils/tauri";
import { filesApi, getApiBase, roomsApi, setStoredToken } from "../services/api";

const CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB chunks via Rust IPC

export default function GhostDropPanel() {
  const [settings, setSettings] = useState(null);
  const [roomStatus, setRoomStatus] = useState({ valid: false, message: "No room selected" });
  const [pendingScan, setPendingScan] = useState(null);
  const [transfers, setTransfers] = useState([]);
  const cancelledIdsRef = useRef(new Set());

  const notify = useCallback(async (title, body) => {
    if (!settings?.notifications_enabled) return;
    try {
      const { isPermissionGranted, requestPermission, sendNotification } = await import(
        "@tauri-apps/plugin-notification"
      );
      let granted = await isPermissionGranted();
      if (!granted) {
        const perm = await requestPermission();
        granted = perm === "granted";
      }
      if (granted) {
        sendNotification({ title, body });
      }
    } catch {
      // ignore if notification plugin unavailable
    }
  }, [settings?.notifications_enabled]);

  const validateRoom = useCallback(async (cfg) => {
    if (cfg?.auth_token) {
      setStoredToken(cfg.auth_token);
    }
    if (!cfg?.active_room_id) {
      setRoomStatus({ valid: false, message: "No active room selected." });
      return;
    }
    try {
      const room = await roomsApi.get(cfg.active_room_id);
      setRoomStatus({
        valid: true,
        room,
        message: `Expires ${new Date(room.expires_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}`,
      });
    } catch (err) {
      setRoomStatus({
        valid: false,
        message:
          err.status === 410
            ? "Selected room has expired or closed."
            : err.message || "Room unavailable.",
      });
    }
  }, []);

  const loadSettings = useCallback(async () => {
    const cfg = await invokeTauri("get_ghostdrop_settings");
    if (cfg) {
      setSettings(cfg);
      validateRoom(cfg);
    }
  }, [validateRoom]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const uploadEntries = useCallback(
    async (entries) => {
      if (!settings?.active_room_id || !roomStatus.valid) {
        await notify("GhostDrop Blocked", "Select a valid active room before uploading.");
        return;
      }

      for (const entry of entries) {
        const tid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setTransfers((prev) => [
          { id: tid, name: entry.relative_path || entry.name, size: entry.size, progress: 0, status: "uploading", entry },
          ...prev,
        ]);

        try {
          if (cancelledIdsRef.current.has(tid)) {
            throw new Error("Cancelled");
          }

          const checksum = await invokeTauri("compute_file_sha256_cmd", { path: entry.path });
          const session = await filesApi.createUploadSession(settings.active_room_id, {
            filename: entry.name,
            file_size: entry.size,
            checksum,
          });

          const apiBase = getApiBase();
          const targetUrl = session.upload_url.startsWith("http")
            ? session.upload_url
            : `${apiBase}${session.upload_url}`;

          let offset = 0;
          let chunkIdx = 0;
          while (offset < entry.size) {
            if (cancelledIdsRef.current.has(tid)) {
              throw new Error("Cancelled");
            }
            const bytes = await invokeTauri("read_local_file_chunk_cmd", {
              path: entry.path,
              offset,
              length: Math.min(CHUNK_SIZE, entry.size - offset),
            });
            const u8 = new Uint8Array(bytes);
            const url =
              session.storage_backend === "local" && chunkIdx > 0
                ? `${targetUrl}?append=true`
                : targetUrl;

            const res = await fetch(url, { method: "PUT", body: u8 });
            if (!res.ok) throw new Error(`Upload failed (${res.status})`);

            offset += u8.byteLength;
            chunkIdx++;
            const pct = Math.min(100, Math.round((offset / entry.size) * 100));
            setTransfers((prev) =>
              prev.map((t) => (t.id === tid ? { ...t, progress: pct } : t))
            );
          }

          await filesApi.completeUpload(settings.active_room_id, {
            file_id: session.file_id,
            checksum,
          });

          setTransfers((prev) =>
            prev.map((t) => (t.id === tid ? { ...t, progress: 100, status: "completed" } : t))
          );
          await notify("GhostDrop Complete", `${entry.name} shared securely.`);
        } catch (err) {
          const isCancelled = err.message === "Cancelled";
          setTransfers((prev) =>
            prev.map((t) =>
              t.id === tid ? { ...t, status: isCancelled ? "cancelled" : "failed" } : t
            )
          );
          if (!isCancelled) {
            await notify("GhostDrop Failed", `${entry.name}: ${err.message}`);
          }
        }
      }
    },
    [notify, roomStatus.valid, settings?.active_room_id]
  );

  // Listen for native drag-and-drop & settings updates
  useEffect(() => {
    let unlistenDrop = () => {};
    let unlistenSettings = () => {};

    listenTauri("ghostdrop://files-dropped", (ev) => {
      const scan = ev.payload;
      if (!scan) return;
      if (settings?.require_confirmation !== false || scan.is_folder_drop) {
        setPendingScan(scan);
      } else {
        const supported = scan.files.filter((f) => f.supported);
        if (supported.length > 0) uploadEntries(supported);
      }
    }).then((fn) => {
      unlistenDrop = fn;
    });

    listenTauri("ghostdrop://settings-changed", (ev) => {
      setSettings(ev.payload);
      validateRoom(ev.payload);
    }).then((fn) => {
      unlistenSettings = fn;
    });

    return () => {
      unlistenDrop();
      unlistenSettings();
    };
  }, [settings?.require_confirmation, uploadEntries, validateRoom]);

  const handleBrowse = async (directory) => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({ directory, multiple: true });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      const scan = await invokeTauri("scan_dropped_paths_cmd", { paths });
      if (scan) setPendingScan(scan);
    } catch {
      // ignore cancelled dialog
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#18181B] border-2 border-[#18181B] flex flex-col p-3.5 gap-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#18181B]">
        <div className="flex items-center gap-2">
          <GhostLogo className="w-7 h-7" />
          <span className="font-bold text-base tracking-tight">GHOSTDROP</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => invokeTauri("show_main_window_cmd", { route: "/ghostdrop-settings" })}
            title="GhostDrop Settings"
            className="toon-btn bg-[#FFF6E5] p-1.5"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => invokeTauri("hide_ghostdrop_panel_cmd")}
            title="Close Panel"
            className="toon-btn bg-[#FF6B9D] p-1.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Receiver Section */}
      <div className="toon-card-paper p-3 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <span className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            {settings?.receiver_label || settings?.active_room_name || "No Receiver Selected"}
          </span>
          <button
            type="button"
            onClick={() => invokeTauri("show_main_window_cmd", { route: "/ghostdrop-settings" })}
            className="underline text-[11px]"
          >
            Change
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono-code">
          {roomStatus.valid ? (
            <span className="text-[#18181B]/80">
              Room: {settings?.active_room_name} • {roomStatus.message}
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[#FF6B9D] font-bold">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {roomStatus.message}
            </span>
          )}
        </div>
      </div>

      {/* Pending Drop Confirmation */}
      {pendingScan ? (
        <DropConfirmation
          scan={pendingScan}
          receiverName={settings?.receiver_label}
          roomName={settings?.active_room_name}
          onConfirm={(files) => {
            setPendingScan(null);
            uploadEntries(files);
          }}
          onCancel={() => setPendingScan(null)}
        />
      ) : (
        /* Drop Zone */
        <div className="toon-card border-dashed p-4 text-center space-y-2 bg-[#FFF6E5]/50">
          <UploadCloud className="w-8 h-8 mx-auto" />
          <div className="font-bold text-xs tracking-wide">DROP FILES OR FOLDERS HERE</div>
          <p className="text-[11px] text-[#18181B]/70">
            Share securely with your selected receiver
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleBrowse(false)}
              className="toon-btn bg-[#FFE600] px-2.5 py-1.5 text-xs"
            >
              <FilePlus className="w-3.5 h-3.5" />
              Browse Files
            </button>
            <button
              type="button"
              onClick={() => handleBrowse(true)}
              className="toon-btn bg-[#38BDF8] px-2.5 py-1.5 text-xs"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Browse Folder
            </button>
          </div>
        </div>
      )}

      {/* Transfers */}
      <TransferQueue
        transfers={transfers}
        onRetry={(t) => uploadEntries([t.entry])}
        onCancel={(id) => cancelledIdsRef.current.add(id)}
      />

      {/* Footer */}
      <button
        type="button"
        onClick={() => invokeTauri("show_main_window_cmd")}
        className="mt-auto toon-btn bg-[#FFFDF7] w-full py-2 text-xs"
      >
        <ExternalLink className="w-3.5 h-3.5" />
        Open GhostLab
      </button>
    </div>
  );
}
