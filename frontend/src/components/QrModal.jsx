import { QRCodeSVG } from "qrcode.react";
import { Copy, X, QrCode } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { formatRoomCode } from "../context/HostModeContext";

export default function QrModal({ open, onClose, roomCode, inviteUrl, roomName }) {
  const { showToast } = useToast();
  if (!open) return null;

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied!`, "mint");
    } catch {
      showToast("Clipboard access denied.", "error");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[10000] bg-[#18181B]/50 flex items-center justify-center p-4"
    >
      <div className="toon-card max-w-sm w-full p-6 space-y-5 text-center">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <QrCode className="w-5 h-5" />
            <span>Room Invite</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="p-1.5 rounded-lg hover:bg-[#FFF6E5]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm font-semibold">{roomName}</p>

        <div className="bg-[#FFFDF7] border-2 border-[#18181B] rounded-2xl p-4 inline-flex shadow-[3px_3px_0px_#18181B]">
          <QRCodeSVG value={inviteUrl} size={196} bgColor="#FFFDF7" fgColor="#18181B" />
        </div>

        {roomCode && (
          <div className="space-y-1.5">
            <div className="font-mono-code text-2xl font-bold tracking-[0.25em] bg-[#FFE600] border-2 border-[#18181B] rounded-xl py-2.5 px-3">
              {formatRoomCode(roomCode)}
            </div>
            <button
              type="button"
              onClick={() => copyText(roomCode, "Room number")}
              className="toon-btn bg-[#FFFDF7] w-full py-2 text-xs"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Room Number
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => copyText(inviteUrl, "Invite link")}
          className="toon-btn bg-[#38BDF8] w-full py-2.5 text-sm"
        >
          <Copy className="w-4 h-4" />
          Copy Invite Link
        </button>
      </div>
    </div>
  );
}
