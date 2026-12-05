import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Save, LogOut, User, Shield } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const COLORS = ["#FFE600", "#38BDF8", "#FF6B9D", "#4ADE80", "#C084FC"];

export default function ProfilePage() {
  const { user, isAuthenticated, loading, updateProfile, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user?.display_name || "");
  const [avatarColor, setAvatarColor] = useState(user?.avatar_color || "#FFE600");
  const [saving, setSaving] = useState(false);

  if (loading) {
    return <div className="toon-card p-6 max-w-xl mx-auto">Loading profile...</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="toon-card p-6 max-w-md mx-auto text-center space-y-4">
        <h1 className="text-2xl font-bold">Not Signed In</h1>
        <p className="text-sm text-[#18181B]/75">
          Sign in to manage your GhostLab profile and owned transfer rooms.
        </p>
        <Link to="/auth" className="toon-btn bg-[#FFE600] px-5 py-2.5 text-sm">
          Go to Sign In
        </Link>
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        display_name: displayName || user.display_name,
        avatar_color: avatarColor,
      });
      showToast("Profile updated!", "mint");
    } catch (err) {
      showToast(err.message || "Failed to update profile", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast("Signed out.", "yellow");
    navigate("/");
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="toon-card p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-14 h-14 rounded-2xl border-2 border-[#18181B] shadow-[3px_3px_0px_#18181B] flex items-center justify-center"
              style={{ backgroundColor: avatarColor }}
            >
              <User className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{user.display_name}</h1>
              <p className="text-sm font-mono-code text-[#18181B]/70">{user.email}</p>
            </div>
          </div>
          <span className="toon-pill bg-[#4ADE80] px-3 py-1 text-xs font-bold flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" />
            Verified
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4 pt-2 border-t-2 border-[#18181B]/15">
          <div className="space-y-1.5">
            <label htmlFor="profileName" className="block text-sm font-bold">
              Display Name
            </label>
            <input
              id="profileName"
              type="text"
              minLength={2}
              maxLength={80}
              value={displayName || user.display_name}
              onChange={(e) => setDisplayName(e.target.value)}
              className="toon-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-bold">Avatar Accent</span>
            <div className="flex items-center gap-3">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  aria-label={`Select color ${c}`}
                  className={`w-9 h-9 rounded-xl border-2 border-[#18181B] transition-transform ${
                    avatarColor === c
                      ? "scale-110 shadow-[3px_3px_0px_#18181B]"
                      : "opacity-75 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="toon-btn bg-[#FFE600] px-5 py-2.5 text-sm"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Changes"}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="toon-btn bg-[#FF6B9D] px-4 py-2.5 text-sm"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
