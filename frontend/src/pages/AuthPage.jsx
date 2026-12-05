import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { LogIn, UserPlus, KeyRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
        showToast("Welcome back to GHOSTLAB!", "mint");
      } else {
        await register(email, password, displayName);
        showToast("Account created! You're in.", "mint");
      }
      navigate("/share");
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[480px] mx-auto py-4 sm:py-8 space-y-5">
      <div className="toon-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2 bg-[#FFF6E5] p-1.5 rounded-xl border-2 border-[#18181B]">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors ${
              mode === "login"
                ? "bg-[#FFE600] border-2 border-[#18181B] shadow-[2px_2px_0px_#18181B]"
                : "hover:bg-black/5"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors ${
              mode === "register"
                ? "bg-[#4ADE80] border-2 border-[#18181B] shadow-[2px_2px_0px_#18181B]"
                : "hover:bg-black/5"
            }`}
          >
            Create Account
          </button>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold">
            {mode === "login" ? "Sign in to GHOSTLAB" : "Join GHOSTLAB"}
          </h1>
          <p className="text-sm text-[#18181B]/75">
            {mode === "login"
              ? "Access your temporary transfer rooms and manage active shares."
              : "Create an account to own rooms, manage participants, and track transfers."}
          </p>
        </div>

        {error && (
          <div className="bg-[#FF6B9D]/25 border-2 border-[#18181B] rounded-xl p-3 text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div className="space-y-1.5">
              <label htmlFor="displayName" className="block text-sm font-bold">
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                minLength={2}
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Casper"
                className="toon-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-bold">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="agent@ghostlab.dev"
              className="toon-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-bold">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "At least 8 characters" : "••••••••"}
              className="toon-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="toon-btn bg-[#FFE600] w-full py-3 text-base"
          >
            {mode === "login" ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            {submitting
              ? "Working..."
              : mode === "login"
              ? "Sign In"
              : "Create Account"}
          </button>
        </form>

        <div className="pt-3 border-t-2 border-dashed border-[#18181B]/20 text-center space-y-2">
          <p className="text-xs text-[#18181B]/70">
            Have a room code or invite link? Guests can join authorized rooms directly.
          </p>
          <Link to="/rooms/join" className="toon-btn bg-[#FFF6E5] px-4 py-2 text-xs">
            <KeyRound className="w-4 h-4" />
            Join Room as Guest
          </Link>
        </div>
      </div>
    </div>
  );
}
