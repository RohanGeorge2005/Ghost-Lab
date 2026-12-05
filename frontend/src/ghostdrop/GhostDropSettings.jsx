import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ghost, Save, RotateCcw, Bell, ShieldCheck, Power } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getStoredToken, roomsApi } from "../services/api";
import { invokeTauri, isTauri } from "../utils/tauri";

export default function GhostDropSettings() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [rooms, setRooms] = useState([]);
  const [autostart, setAutostart] = useState(false);
  const [settings, setSettings] = useState({
    enabled: true,
    always_on_top: true,
    require_confirmation: true,
    notifications_enabled: true,
    active_room_id: "",
    active_room_name: "",
    active_room_expires_at: "",
    receiver_label: "",
    transfer_mode: "auto",
  });

  useEffect(() => {
    if (isAuthenticated) {
      roomsApi.list().then(setRooms).catch(() => setRooms([]));
    }
    if (isTauri()) {
      invokeTauri("get_ghostdrop_settings").then((cfg) => {
        if (cfg) setSettings((prev) => ({ ...prev, ...cfg }));
      });
      import("@tauri-apps/plugin-autostart")
        .then(({ isEnabled }) => isEnabled())
        .then(setAutostart)
        .catch(() => {});
    }
  }, [isAuthenticated]);

  const handleSave = async (e) => {
    e.preventDefault();
    const selectedRoom = rooms.find((r) => r.id === settings.active_room_id);
    const payload = {
      ...settings,
      active_room_id: settings.active_room_id || null,
      active_room_name: selectedRoom ? selectedRoom.name : settings.active_room_name || null,
      active_room_expires_at: selectedRoom
        ? selectedRoom.expires_at
        : settings.active_room_expires_at || null,
      receiver_label: settings.receiver_label || null,
      auth_token: getStoredToken() || null,
    };

    if (isTauri()) {
      await invokeTauri("save_ghostdrop_settings", { settings: payload });
      showToast("GhostDrop settings saved!", "mint");
    } else {
      localStorage.setItem("ghostdrop_web_prefs", JSON.stringify(payload));
      showToast("Preferences saved (desktop widget active in Windows app).", "yellow");
    }
  };

  const toggleAutostart = async (checked) => {
    setAutostart(checked);
    if (!isTauri()) return;
    try {
      const { enable, disable } = await import("@tauri-apps/plugin-autostart");
      if (checked) await enable();
      else await disable();
      showToast(checked ? "Windows startup enabled." : "Windows startup disabled.", "mint");
    } catch {
      showToast("Could not update startup setting.", "error");
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="toon-card-paper p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="bg-[#FFE600] border-2 border-[#18181B] rounded-xl p-2 shadow-[2px_2px_0px_#18181B]">
            <Ghost className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">GhostDrop Settings</h1>
            <p className="text-xs sm:text-sm text-[#18181B]/75">
              Configure the floating Windows desktop drop widget &amp; default receiver
            </p>
          </div>
        </div>
        {!isTauri() && (
          <span className="toon-pill bg-[#38BDF8] px-3 py-1 text-xs font-bold">
            Browser Mode
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="toon-card p-6 space-y-5">
        {/* Receiver / Room selection */}
        <div className="space-y-2">
          <label htmlFor="gdRoom" className="block text-sm font-bold">
            Active Transfer Room
          </label>
          {isAuthenticated ? (
            <select
              id="gdRoom"
              value={settings.active_room_id || ""}
              onChange={(e) =>
                setSettings((s) => ({ ...s, active_room_id: e.target.value }))
              }
              className="toon-input w-full px-3.5 py-2.5 text-sm"
            >
              <option value="">-- Select an active room --</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.members.length}/{r.max_members} peers)
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-[#18181B]/75">
              <Link to="/auth" className="underline font-bold">
                Sign in
              </Link>{" "}
              to select an active room for GhostDrop.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="gdReceiver" className="block text-sm font-bold">
            Default Receiver Label
          </label>
          <input
            id="gdReceiver"
            type="text"
            value={settings.receiver_label || ""}
            onChange={(e) => setSettings((s) => ({ ...s, receiver_label: e.target.value }))}
            placeholder="e.g. Design Team, My Phone"
            className="toon-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="gdMode" className="block text-sm font-bold">
            Preferred Transfer Mode
          </label>
          <select
            id="gdMode"
            value={settings.transfer_mode}
            onChange={(e) => setSettings((s) => ({ ...s, transfer_mode: e.target.value }))}
            className="toon-input w-full px-3.5 py-2.5 text-sm"
          >
            <option value="auto">Automatic (P2P + Cloud Fallback)</option>
            <option value="cloud">Cloud (Private Signed Storage)</option>
            <option value="p2p">Peer-to-Peer</option>
          </select>
        </div>

        <div className="toon-card-paper p-4 space-y-2.5 text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
              className="w-4 h-4 accent-[#18181B]"
            />
            <span>Enable floating GhostDrop widget</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.always_on_top}
              onChange={(e) => setSettings((s) => ({ ...s, always_on_top: e.target.checked }))}
              className="w-4 h-4 accent-[#18181B]"
            />
            <span>Keep GhostDrop always on top</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.require_confirmation}
              onChange={(e) =>
                setSettings((s) => ({ ...s, require_confirmation: e.target.checked }))
              }
              className="w-4 h-4 accent-[#18181B]"
            />
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Require confirmation before uploading dropped files
            </span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.notifications_enabled}
              onChange={(e) =>
                setSettings((s) => ({ ...s, notifications_enabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#18181B]"
            />
            <span className="flex items-center gap-1.5">
              <Bell className="w-4 h-4" />
              Enable Windows desktop notifications
            </span>
          </label>

          {isTauri() && (
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autostart}
                onChange={(e) => toggleAutostart(e.target.checked)}
                className="w-4 h-4 accent-[#18181B]"
              />
              <span className="flex items-center gap-1.5">
                <Power className="w-4 h-4" />
                Start GhostLab when Windows starts
              </span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="submit" className="toon-btn bg-[#FFE600] px-5 py-2.5 text-sm">
            <Save className="w-4 h-4" />
            Save GhostDrop Settings
          </button>

          {isTauri() && (
            <button
              type="button"
              onClick={async () => {
                await invokeTauri("reset_widget_position_cmd");
                showToast("Widget position reset.", "mint");
              }}
              className="toon-btn bg-[#FFF6E5] px-4 py-2.5 text-sm"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Widget Position
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
