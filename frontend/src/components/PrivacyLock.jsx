import { Lock, Unlock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import GhostLogo from "./GhostLogo";

export default function PrivacyLock({ onUnlock }) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const handleUnlock = () => {
    if (isAuthenticated) {
      onUnlock();
    } else {
      onUnlock();
      navigate("/auth");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Lock Screen"
      className="fixed inset-0 z-[10000] bg-[#FFFDF7] ghost-grid-bg flex items-center justify-center p-4"
    >
      <div className="toon-card max-w-md w-full p-6 sm:p-8 text-center space-y-5">
        <div className="flex justify-center">
          <div className="relative">
            <GhostLogo className="w-16 h-16" />
            <span className="absolute -bottom-1 -right-1 bg-[#FF6B9D] border-2 border-[#18181B] rounded-full p-1.5 shadow-[2px_2px_0px_#18181B]">
              <Lock className="w-4 h-4 text-[#18181B]" />
            </span>
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Privacy Shield Active</h1>
          <p className="text-sm text-[#18181B]/75">
            GHOSTLAB workspace content is hidden from view.
            {isAuthenticated
              ? ` Signed in as ${user?.display_name || user?.email}.`
              : " Unlock to return or sign in."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleUnlock}
          className="toon-btn bg-[#FFE600] w-full py-3 px-4 text-base"
        >
          <Unlock className="w-5 h-5" />
          {isAuthenticated ? "Unlock Workspace" : "Unlock & Sign In"}
        </button>
      </div>
    </div>
  );
}
