import { useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import {
  Share2,
  Code2,
  Grid3X3,
  StickyNote,
  Calculator,
  Activity,
  PlusCircle,
  KeyRound,
  Ghost,
  Maximize2,
  PictureInPicture2,
} from "lucide-react";
import { useBrightness } from "../context/BrightnessContext";
import { useToast } from "../context/ToastContext";
import { useActiveRoom } from "../context/ActiveRoomContext";
import { useHostMode } from "../context/HostModeContext";
import BrightnessBanner from "./BrightnessBanner";
import Header from "./Header";
import PrivacyLock from "./PrivacyLock";
import GhostDropOrb from "./GhostDropOrb";
import GhostLogo from "./GhostLogo";

const WORKSPACES = [
  { path: "/share", label: "SHARE", icon: Share2 },
  { path: "/code", label: "CODE", icon: Code2 },
  { path: "/matrix", label: "MATRIX", icon: Grid3X3 },
  { path: "/doodle", label: "DOODLE", icon: StickyNote },
  { path: "/tools", label: "TOOLS", icon: Calculator },
];

export default function Layout({ children }) {
  const { brightness } = useBrightness();
  const { showToast } = useToast();
  const { activeRoom } = useActiveRoom();
  const { isHost } = useHostMode();
  const [locked, setLocked] = useState(false);
  const [minimizedToGhost, setMinimizedToGhost] = useState(false);
  const [pipWindow, setPipWindow] = useState(null);
  const location = useLocation();
  const dimOpacity = Math.max(0, Math.min(0.85, (100 - brightness) / 100));

  const handlePopOutPip = async () => {
    if (!("documentPictureInPicture" in window)) {
      showToast("Pop-Out PiP not supported in this browser — using in-app Ghost Orb.", "yellow");
      setMinimizedToGhost(true);
      return;
    }
    try {
      const pip = await window.documentPictureInPicture.requestWindow({
        width: 150,
        height: 150,
      });
      pip.addEventListener("pagehide", () => {
        setPipWindow(null);
      });
      setPipWindow(pip);
      setMinimizedToGhost(true);
    } catch {
      showToast("Could not open PiP window — using in-app Ghost Orb.", "yellow");
      setMinimizedToGhost(true);
    }
  };

  const handleRestore = () => {
    if (pipWindow) {
      pipWindow.close();
      setPipWindow(null);
    }
    setMinimizedToGhost(false);
  };

  return (
    <div className="min-h-screen flex flex-col ghost-grid-bg text-[#18181B]">
      {/* Minimal Stealth View when Minimized to Ghost */}
      {minimizedToGhost && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="toon-card max-w-md w-full p-6 text-center space-y-4">
            <div className="flex justify-center">
              <GhostLogo className="w-12 h-12" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold">Minimized to Ghost Orb</h2>
              <p className="text-xs sm:text-sm text-[#18181B]/75">
                {activeRoom?.id
                  ? `Ready to auto-upload dropped files to "${activeRoom.name}".`
                  : "No active room selected. Restore dashboard to join or create a room."}
              </p>
              <p className="text-xs font-mono-code text-[#18181B]/60">
                Double-click the floating Ghost Orb to restore.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleRestore}
                className="toon-btn bg-[#FFE600] px-4 py-2 text-xs sm:text-sm"
              >
                <Maximize2 className="w-4 h-4" />
                Restore Dashboard
              </button>
              <button
                type="button"
                onClick={handlePopOutPip}
                className="toon-btn bg-[#38BDF8] px-4 py-2 text-xs sm:text-sm"
              >
                <PictureInPicture2 className="w-4 h-4" />
                Pop-Out Desktop Ghost
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Dashboard Chrome (hidden without unmounting to keep room WS/WebRTC alive) */}
      <div className={minimizedToGhost ? "hidden" : "flex-1 flex flex-col"}>
        <Header
          onLock={() => setLocked(true)}
          onMinimizeToGhost={() => setMinimizedToGhost(true)}
        />

        {/* Full-Width Horizontal Top Navigation Bar */}
        <div className="w-full bg-[#FFFDF7] border-b-2 border-[#18181B]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
            {/* Left: Workspace Tabs */}
            <nav
              aria-label="Workspace Navigation"
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
            >
              {WORKSPACES.map((ws) => {
                const Icon = ws.icon;
                const active =
                  location.pathname === ws.path ||
                  (ws.path === "/share" &&
                    (location.pathname.startsWith("/rooms") ||
                      location.pathname === "/activity"));
                return (
                  <Link
                    key={ws.path}
                    to={ws.path}
                    className={`toon-btn shrink-0 px-3.5 py-1.5 text-xs sm:text-sm font-bold ${
                      active
                        ? "bg-[#FFE600] shadow-[3px_3px_0px_#18181B]"
                        : "bg-[#FFF6E5] hover:bg-[#FFE600]/40"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{ws.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Right: Quick Actions */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 lg:justify-end">
              {isHost && (
                <Link
                  to="/rooms/create"
                  className="toon-btn shrink-0 bg-[#FFE600] px-3 py-1.5 text-xs font-bold shadow-[3px_3px_0px_#18181B]"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" />
                  <span>Create Room</span>
                </Link>
              )}
              <Link
                to="/rooms/join"
                className="toon-btn shrink-0 bg-[#38BDF8] px-3 py-1.5 text-xs font-bold shadow-[3px_3px_0px_#18181B]"
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>Join Room</span>
              </Link>
              <Link
                to="/activity"
                className="toon-btn shrink-0 bg-[#FFF6E5] px-3 py-1.5 text-xs font-bold shadow-[3px_3px_0px_#18181B]"
              >
                <Activity className="w-4 h-4 shrink-0" />
                <span>Transfer Activity</span>
              </Link>
              <Link
                to="/ghostdrop-settings"
                className="toon-btn shrink-0 bg-[#C084FC] px-3 py-1.5 text-xs font-bold shadow-[3px_3px_0px_#18181B]"
              >
                <Ghost className="w-4 h-4 shrink-0" />
                <span>GhostDrop</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Full-Width Main Content Area */}
        <main className="w-full flex-1">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-10">
            {children}
          </div>
        </main>
      </div>

      {createPortal(
        <div
          id="glare-dimmer"
          aria-hidden="true"
          style={{
            position: "fixed",
            inset: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "#000000",
            opacity: dimOpacity,
            pointerEvents: "none",
            zIndex: 9998,
            transition: "opacity 120ms ease",
          }}
        />,
        document.body
      )}

      {createPortal(<BrightnessBanner />, document.body)}

      {(minimizedToGhost || pipWindow) && (
        <GhostDropOrb
          onRestore={handleRestore}
          pipWindow={pipWindow}
          onClosePip={() => setPipWindow(null)}
        />
      )}

      {locked && <PrivacyLock onUnlock={() => setLocked(false)} />}
    </div>
  );
}
