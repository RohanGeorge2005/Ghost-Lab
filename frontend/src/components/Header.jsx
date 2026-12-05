import { Link } from "react-router-dom";
import { Lock, LogIn, User, ShieldCheck, Minus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import GhostLogo from "./GhostLogo";

export default function Header({ onLock, onMinimizeToGhost }) {
  const { user, isAuthenticated } = useAuth();

  return (
    <header className="sticky top-0 bg-[#FFFDF7] border-b-2 border-[#18181B]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <GhostLogo className="w-9 h-9 transition-transform group-hover:-rotate-6" />
          <div className="flex items-center gap-2">
            <span className="text-xl sm:text-2xl font-bold tracking-tight pink-wavy-underline">
              GHOSTLAB
            </span>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-bold font-mono-code bg-[#FFE600] border-2 border-[#18181B] rounded-full shadow-[2px_2px_0px_#18181B]">
              TOON v3
            </span>
          </div>
        </Link>

        {/* Right controls: Auth + Minimize to Ghost + Privacy Lock */}
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <Link
              to="/profile"
              className="toon-btn bg-[#FFF6E5] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm"
              title="Profile & Settings"
            >
              <span
                className="w-5 h-5 rounded-full border-2 border-[#18181B] flex items-center justify-center shrink-0"
                style={{ backgroundColor: user?.avatar_color || "#FFE600" }}
              >
                <User className="w-3 h-3 text-[#18181B]" />
              </span>
              <span className="hidden sm:inline max-w-[110px] truncate">
                {user?.display_name || "Agent"}
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-[#18181B] hidden md:inline" />
            </Link>
          ) : (
            <Link
              to="/auth"
              className="toon-btn bg-[#4ADE80] px-3 py-1.5 text-xs sm:text-sm"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </Link>
          )}

          <button
            type="button"
            onClick={onMinimizeToGhost}
            title="Minimize to Ghost Orb"
            aria-label="Minimize to Ghost"
            className="toon-pill bg-[#FFE600] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-bold flex items-center gap-1 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
            <span className="hidden md:inline">Ghost</span>
          </button>

          <button
            type="button"
            onClick={onLock}
            title="Privacy Lock (Quick Hide)"
            aria-label="Activate privacy lock"
            className="toon-btn relative z-[9999] bg-[#FF6B9D] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm"
          >
            <Lock className="w-4 h-4" />
            <span className="hidden sm:inline">Lock</span>
          </button>
        </div>
      </div>
    </header>
  );
}
