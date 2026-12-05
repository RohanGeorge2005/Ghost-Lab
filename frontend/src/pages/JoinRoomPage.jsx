import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { KeyRound, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { roomsApi, setRoomGuestToken } from "../services/api";

export default function JoinRoomPage() {
  const [searchParams] = useSearchParams();
  const initialDigits = (searchParams.get("code") || "").replace(/\D/g, "").slice(0, 6);
  const [roomCode, setRoomCode] = useState(initialDigits);
  const [guestName, setGuestName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const submitJoin = useCallback(
    async (digits) => {
      if (digits.length !== 6 || submitting) return;
      setError("");
      setSubmitting(true);
      try {
        const res = await roomsApi.join({
          room_code: digits,
          guest_name: !isAuthenticated && guestName.trim() ? guestName.trim() : undefined,
          device_name: navigator.userAgent.includes("Mobile") ? "Mobile Browser" : "Desktop Browser",
        });
        if (res.guest_token) {
          setRoomGuestToken(res.room.id, res.guest_token);
        }
        showToast(`Joined ${res.room.name}!`, "mint");
        navigate(`/rooms/${res.room.id}`);
      } catch (err) {
        if (err.status === 410) {
          navigate("/rooms/expired", { replace: true });
          return;
        }
        setError(err.message || "Could not join room.");
      } finally {
        setSubmitting(false);
      }
    },
    [guestName, isAuthenticated, navigate, showToast, submitting]
  );

  useEffect(() => {
    const code = (searchParams.get("code") || "").replace(/\D/g, "").slice(0, 6);
    if (code) {
      setRoomCode(code);
      if (code.length === 6) {
        submitJoin(code);
      }
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDigitChange = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
    setRoomCode(digits);
    setError("");
    if (digits.length === 6) {
      submitJoin(digits);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitJoin(roomCode);
  };

  return (
    <div className="max-w-[480px] mx-auto py-6">
      <div className="toon-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <span className="bg-[#38BDF8] border-2 border-[#18181B] rounded-xl p-2.5 shadow-[2px_2px_0px_#18181B]">
            <KeyRound className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">Join with Room Number</h1>
            <p className="text-xs text-[#18181B]/75">
              Enter the 6-digit room number — auto-joins on the 6th digit
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-[#FF6B9D]/25 border-2 border-[#18181B] rounded-xl p-3 text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-4">
          {!isAuthenticated && (
            <div className="space-y-1.5">
              <label htmlFor="guestName" className="block text-sm font-bold">
                Your Name (Optional)
              </label>
              <input
                id="guestName"
                type="text"
                minLength={2}
                maxLength={60}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Alex on Phone"
                className="toon-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="roomCode" className="block text-sm font-bold">
              6-Digit Room Number
            </label>
            <input
              id="roomCode"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              required
              autoFocus
              value={roomCode}
              onChange={handleDigitChange}
              placeholder="482910"
              className="toon-input w-full px-4 py-3 text-2xl sm:text-3xl text-center font-mono-code font-bold tracking-[0.35em]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || roomCode.length !== 6}
            className="toon-btn bg-[#4ADE80] w-full py-3 text-base"
          >
            {submitting ? "Joining Room..." : "Enter Room"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
