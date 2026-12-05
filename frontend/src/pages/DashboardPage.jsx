import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  PlusCircle,
  KeyRound,
  Activity,
  Server,
  ShieldCheck,
  Clock,
  Users,
  HardDrive,
  Lock,
  Unlock,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHostMode } from "../context/HostModeContext";
import { useToast } from "../context/ToastContext";
import { authApi, roomsApi, setRoomGuestToken } from "../services/api";

export default function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const { isHost, unlockHost, lockHost } = useHostMode();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState(false);
  const [myRooms, setMyRooms] = useState([]);
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [pinPromptOpen, setPinPromptOpen] = useState(false);
  const [hostPin, setHostPin] = useState("");

  useEffect(() => {
    let active = true;
    authApi
      .health()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealthError(true);
      });
    if (isAuthenticated) {
      roomsApi
        .list()
        .then((rooms) => {
          if (active) setMyRooms(rooms);
        })
        .catch(() => {});
    } else {
      setMyRooms([]);
    }
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleQuickJoin = async (digits) => {
    if (digits.length !== 6 || joining) return;
    setJoining(true);
    try {
      const res = await roomsApi.join({
        room_code: digits,
        device_name: navigator.userAgent.includes("Mobile") ? "Mobile Browser" : "Desktop Browser",
      });
      if (res.guest_token) {
        setRoomGuestToken(res.room.id, res.guest_token);
      }
      showToast(`Joined ${res.room.name}!`, "mint");
      navigate(`/rooms/${res.room.id}`);
    } catch (err) {
      if (err.status === 410) {
        navigate("/rooms/expired");
      } else {
        showToast(err.message || "Invalid room number", "error");
      }
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">SHARE Dashboard</h1>
          <p className="text-sm text-[#18181B]/75">
            {isAuthenticated
              ? `Ready for secure transfers, ${user?.display_name}.`
              : "Enter a 6-digit room number to join an active transfer room."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isHost ? (
            <>
              <Link to="/rooms/create" className="toon-btn bg-[#FFE600] px-4 py-2.5 text-sm">
                <PlusCircle className="w-4 h-4" />
                Create Room Number
              </Link>
              <button
                type="button"
                onClick={() => {
                  lockHost();
                  showToast("Host Mode locked.", "yellow");
                }}
                className="toon-pill bg-[#4ADE80] px-3 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                title="Host Mode Unlocked (click to lock)"
              >
                <Unlock className="w-3.5 h-3.5" />
                Host Active
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setPinPromptOpen((v) => !v)}
              className="toon-pill bg-[#FFF6E5] px-3 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              title="Unlock Host Mode to create rooms"
            >
              <Lock className="w-3.5 h-3.5" />
              Host Lock
            </button>
          )}
          <Link to="/rooms/join" className="toon-btn bg-[#38BDF8] px-4 py-2.5 text-sm">
            <KeyRound className="w-4 h-4" />
            Join Room
          </Link>
        </div>
      </div>

      {/* Subtle Host PIN Unlock Strip */}
      {pinPromptOpen && !isHost && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (unlockHost(hostPin)) {
              setPinPromptOpen(false);
              setHostPin("");
              showToast("Host Mode unlocked!", "mint");
            } else {
              showToast("Incorrect Host PIN.", "error");
            }
          }}
          className="toon-card-paper p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <span className="text-xs sm:text-sm font-bold">
            Enter Host PIN to unlock 6-digit room creation:
          </span>
          <div className="flex items-center gap-2">
            <input
              type="password"
              inputMode="numeric"
              value={hostPin}
              onChange={(e) => setHostPin(e.target.value)}
              placeholder="Host PIN"
              className="toon-input px-3 py-1.5 text-sm font-mono-code w-32"
            />
            <button type="submit" className="toon-btn bg-[#FFE600] px-3.5 py-1.5 text-xs">
              Unlock
            </button>
          </div>
        </form>
      )}

      {/* System Status & Limits */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="toon-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#18181B]/70">
            <span>API STATUS</span>
            <Server className="w-4 h-4" />
          </div>
          <div className="text-lg font-bold flex items-center gap-2">
            <span
              className={`w-3 h-3 rounded-full border border-[#18181B] ${
                health ? "bg-[#4ADE80]" : healthError ? "bg-[#FF6B9D]" : "bg-[#FFE600]"
              }`}
            />
            {health ? "Connected" : healthError ? "Offline" : "Checking..."}
          </div>
          <p className="text-xs font-mono-code text-[#18181B]/65">
            {health ? `Storage: ${health.storage_backend}` : "FastAPI backend"}
          </p>
        </div>

        <div className="toon-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#18181B]/70">
            <span>MAX FILE / ROOM</span>
            <HardDrive className="w-4 h-4" />
          </div>
          <div className="text-lg font-bold">500 MB / 2 GB</div>
          <p className="text-xs text-[#18181B]/65">Up to 20 files per room</p>
        </div>

        <div className="toon-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#18181B]/70">
            <span>PARTICIPANT CAP</span>
            <Users className="w-4 h-4" />
          </div>
          <div className="text-lg font-bold">5 Peers Max</div>
          <p className="text-xs text-[#18181B]/65">Includes room owner</p>
        </div>

        <div className="toon-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#18181B]/70">
            <span>MAX LIFETIME</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-lg font-bold">24 Hours</div>
          <p className="text-xs text-[#18181B]/65">Default 30 minutes</p>
        </div>
      </div>

      {/* Main Actions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 toon-card-paper p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" />
            <h2 className="text-xl font-bold">Temporary Transfer Rooms</h2>
          </div>
          <p className="text-sm text-[#18181B]/80">
            Share documents, archives, or media via direct WebRTC DataChannel or
            private cloud storage. 6-digit room numbers are hashed server-side
            and all objects self-destruct when the timer hits zero.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            {isHost && (
              <Link to="/rooms/create" className="toon-btn bg-[#FFE600] px-4 py-2.5 text-sm">
                <PlusCircle className="w-4 h-4" />
                Create Room Number
              </Link>
            )}
            <Link to="/activity" className="toon-btn bg-[#FFFDF7] px-4 py-2.5 text-sm">
              <Activity className="w-4 h-4" />
              View Transfer Activity
            </Link>
          </div>
        </div>

        {/* Numeric Keypad-Friendly Join Box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleQuickJoin(joinCode);
          }}
          className="toon-card p-6 space-y-3"
        >
          <h2 className="text-lg font-bold">Join with Room Number</h2>
          <p className="text-xs text-[#18181B]/75">
            Enter a 6-digit room number (e.g. <span className="font-mono-code font-bold">482910</span>):
          </p>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            value={joinCode}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
              setJoinCode(digits);
              if (digits.length === 6) handleQuickJoin(digits);
            }}
            placeholder="482910"
            aria-label="6-digit room number"
            className="toon-input w-full px-3 py-2.5 text-xl text-center font-mono-code font-bold tracking-[0.3em]"
          />
          <button
            type="submit"
            disabled={joining || joinCode.length !== 6}
            className="toon-btn bg-[#4ADE80] w-full py-2.5 text-sm"
          >
            {joining ? "Joining..." : "Join Room"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      {isAuthenticated && myRooms.length > 0 && (
        <div className="toon-card p-5 space-y-3">
          <h2 className="text-lg font-bold">Your Active Rooms ({myRooms.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {myRooms.map((r) => (
              <Link
                key={r.id}
                to={`/rooms/${r.id}`}
                className="bg-[#FFF6E5] border-2 border-[#18181B] rounded-xl p-3.5 hover:bg-[#FFE600]/40 transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm truncate">{r.name}</span>
                  <span className="font-mono-code text-[11px] uppercase px-2 py-0.5 bg-white border border-[#18181B] rounded-full">
                    {r.transfer_mode}
                  </span>
                </div>
                <p className="text-xs text-[#18181B]/70">
                  {r.members.length}/{r.max_members} peers • Expires{" "}
                  {new Date(r.expires_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
