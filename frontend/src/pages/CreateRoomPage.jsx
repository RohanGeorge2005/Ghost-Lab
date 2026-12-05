import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PlusCircle, Shield, Clock, Zap, Lock, Copy, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatRoomCode, useHostMode } from "../context/HostModeContext";
import { roomsApi } from "../services/api";

const EXPIRY_OPTIONS = [
  { value: 5, label: "5 minutes" },
  { value: 15, label: "15 minutes" },
  { value: 30, label: "30 minutes (Default)" },
  { value: 60, label: "1 hour" },
  { value: 360, label: "6 hours" },
  { value: 720, label: "12 hours" },
  { value: 1440, label: "24 hours (Max)" },
];

export default function CreateRoomPage() {
  const { isAuthenticated } = useAuth();
  const { isHost, unlockHost } = useHostMode();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [pin, setPin] = useState("");
  const [name, setName] = useState("");
  const [transferMode, setTransferMode] = useState("auto");
  const [expiryMinutes, setExpiryMinutes] = useState(30);
  const [allowGuests, setAllowGuests] = useState(true);
  const [allowMemberUploads, setAllowMemberUploads] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdResult, setCreatedResult] = useState(null);

  if (!isHost) {
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="toon-card p-6 space-y-4 text-center">
          <div className="w-12 h-12 mx-auto bg-[#FFE600] border-2 border-[#18181B] rounded-xl flex items-center justify-center shadow-[2px_2px_0px_#18181B]">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold">Host Access Required</h1>
          <p className="text-sm text-[#18181B]/75">
            Only the host can generate new 6-digit room numbers. Enter the host
            PIN or return to join an existing room.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (unlockHost(pin)) {
                showToast("Host Mode unlocked!", "mint");
              } else {
                showToast("Incorrect Host PIN.", "error");
              }
            }}
            className="space-y-3"
          >
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter Host PIN"
              className="toon-input w-full px-3.5 py-2.5 text-center font-mono-code text-lg tracking-widest"
            />
            <button type="submit" className="toon-btn bg-[#FFE600] w-full py-2.5 text-sm">
              Unlock Host Mode
            </button>
          </form>
          <Link to="/rooms/join" className="toon-btn bg-[#38BDF8] w-full py-2.5 text-sm">
            Join with Room Number
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="toon-card p-6 text-center space-y-4">
          <h1 className="text-2xl font-bold">Sign In Required</h1>
          <p className="text-sm text-[#18181B]/75">
            Sign in to your host account to create and own temporary transfer rooms.
          </p>
          <Link to="/auth" className="toon-btn bg-[#FFE600] px-5 py-2.5 text-sm">
            Sign In / Register
          </Link>
        </div>
      </div>
    );
  }

  if (createdResult) {
    const copyCode = async () => {
      try {
        await navigator.clipboard.writeText(createdResult.room_code);
        showToast("Room number copied!", "mint");
      } catch {
        showToast("Clipboard access denied.", "error");
      }
    };

    return (
      <div className="max-w-md mx-auto py-8">
        <div className="toon-card p-6 sm:p-8 text-center space-y-5">
          <span className="toon-pill bg-[#4ADE80] px-3 py-1 text-xs font-bold inline-block">
            Room Claimed
          </span>
          <h1 className="text-2xl font-bold">{createdResult.room.name}</h1>
          <p className="text-xs text-[#18181B]/75">
            Share this 6-digit room number with participants:
          </p>

          <div className="font-mono-code text-4xl font-bold tracking-[0.25em] bg-[#FFE600] border-2 border-[#18181B] rounded-2xl py-4 px-4 shadow-[4px_4px_0px_#18181B]">
            {formatRoomCode(createdResult.room_code)}
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={copyCode}
              className="toon-btn bg-[#FFFDF7] w-full py-2.5 text-sm"
            >
              <Copy className="w-4 h-4" />
              Copy 6-Digit Room Number
            </button>
            <button
              type="button"
              onClick={() => navigate(`/rooms/${createdResult.room.id}`)}
              className="toon-btn bg-[#38BDF8] w-full py-3 text-base"
            >
              Enter Room Workspace
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await roomsApi.create({
        name: name.trim() || "GhostLab Drop",
        transfer_mode: transferMode,
        expiry_minutes: Number(expiryMinutes),
        allow_guests: allowGuests,
        allow_member_uploads: allowMemberUploads,
      });
      sessionStorage.setItem(`ghostlab_code_${res.room.id}`, res.room_code);
      setCreatedResult(res);
      showToast("6-digit room number generated!", "mint");
    } catch (err) {
      setError(err.message || "Failed to create room.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="toon-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <span className="bg-[#FFE600] border-2 border-[#18181B] rounded-xl p-2.5 shadow-[2px_2px_0px_#18181B]">
            <PlusCircle className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">Create Room Number</h1>
            <p className="text-xs sm:text-sm text-[#18181B]/75">
              Host Mode active • Generates a 6-digit numeric room code
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-[#FF6B9D]/25 border-2 border-[#18181B] rounded-xl p-3 text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="roomName" className="block text-sm font-bold">
              Room Name
            </label>
            <input
              id="roomName"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Design Handoff, Build Artifacts"
              className="toon-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-sm font-bold">
              <Zap className="w-4 h-4" />
              Transfer Mode
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: "auto", label: "Automatic", desc: "P2P + Cloud fallback" },
                { id: "p2p", label: "Peer-to-Peer", desc: "WebRTC DataChannel" },
                { id: "cloud", label: "Cloud", desc: "Private signed storage" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTransferMode(m.id)}
                  className={`p-3 rounded-xl border-2 border-[#18181B] text-left transition-all ${
                    transferMode === m.id
                      ? "bg-[#38BDF8] shadow-[3px_3px_0px_#18181B]"
                      : "bg-[#FFFDF7] hover:bg-[#FFF6E5]"
                  }`}
                >
                  <div className="font-bold text-sm">{m.label}</div>
                  <div className="text-xs text-[#18181B]/75">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="expiry" className="flex items-center gap-1.5 text-sm font-bold">
              <Clock className="w-4 h-4" />
              Expiry Duration
            </label>
            <select
              id="expiry"
              value={expiryMinutes}
              onChange={(e) => setExpiryMinutes(Number(e.target.value))}
              className="toon-input w-full px-3.5 py-2.5 text-sm"
            >
              {EXPIRY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="toon-card-paper p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Shield className="w-4 h-4" />
              Room Permissions
            </div>
            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={allowGuests}
                onChange={(e) => setAllowGuests(e.target.checked)}
                className="w-4 h-4 accent-[#18181B]"
              />
              <span>Allow guest participants with valid room number</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={allowMemberUploads}
                onChange={(e) => setAllowMemberUploads(e.target.checked)}
                className="w-4 h-4 accent-[#18181B]"
              />
              <span>Allow participants to upload files</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="toon-btn bg-[#FFE600] w-full py-3 text-base"
          >
            <PlusCircle className="w-5 h-5" />
            {submitting ? "Generating..." : "Create Room Number"}
          </button>
        </form>
      </div>
    </div>
  );
}
