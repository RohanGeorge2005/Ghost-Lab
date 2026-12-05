import { useEffect, useState } from "react";
import { StickyNote, Copy, Trash2, HardDrive } from "lucide-react";
import { useToast } from "../context/ToastContext";
import ConfirmDialog from "../components/ConfirmDialog";

const DOODLE_KEY = "ghostlab_doodle_note";
const DOODLE_SAVED_KEY = "ghostlab_doodle_saved_at";

export default function DoodlePage() {
  const [text, setText] = useState(() => localStorage.getItem(DOODLE_KEY) || "");
  const [savedAt, setSavedAt] = useState(
    () => localStorage.getItem(DOODLE_SAVED_KEY) || ""
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { showToast } = useToast();

  // Auto-save to localStorage only (never uploaded)
  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem(DOODLE_KEY, text);
      const now = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      localStorage.setItem(DOODLE_SAVED_KEY, now);
      setSavedAt(now);
    }, 250);
    return () => clearTimeout(timer);
  }, [text]);

  const handleCopy = async () => {
    if (!text) {
      showToast("Scratchpad is empty.", "yellow");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("SNAGGED TO CLIPBOARD!", "mint");
    } catch {
      showToast("Clipboard access denied.", "error");
    }
  };

  const handleNuke = () => {
    setText("");
    localStorage.removeItem(DOODLE_KEY);
    localStorage.removeItem(DOODLE_SAVED_KEY);
    setSavedAt("");
    setConfirmOpen(false);
    showToast("Scratchpad cleared.", "pink");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="toon-card-paper p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="bg-[#4ADE80] border-2 border-[#18181B] rounded-xl p-2 shadow-[2px_2px_0px_#18181B]">
            <StickyNote className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">DOODLE</h1>
            <p className="text-xs sm:text-sm text-[#18181B]/75 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5" />
              Stored locally on this device only — never uploaded or shared.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="toon-btn bg-[#FFE600] px-3.5 py-2 text-xs sm:text-sm"
          >
            <Copy className="w-4 h-4" />
            Copy Content
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="toon-btn bg-[#FF6B9D] px-3.5 py-2 text-xs sm:text-sm"
          >
            <Trash2 className="w-4 h-4" />
            NUKE IT
          </button>
        </div>
      </div>

      <div className="toon-card p-4 sm:p-5 space-y-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Jot down commands, meeting notes, IP addresses, or quick ideas..."
          aria-label="Private scratchpad"
          rows={15}
          className="toon-input w-full p-4 font-mono-code text-sm leading-relaxed resize-y bg-[#FFFDF7]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-code text-[#18181B]/70">
          <span>{text.length} characters</span>
          <span>{savedAt ? `Auto-saved at ${savedAt}` : "Ready"}</span>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Nuke Scratchpad?"
        message="This will permanently erase your local DOODLE notes on this device. This action cannot be undone."
        confirmLabel="Yes, NUKE IT"
        onConfirm={handleNuke}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
