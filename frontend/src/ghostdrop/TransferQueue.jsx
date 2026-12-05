import { RefreshCw, XCircle } from "lucide-react";
import { formatBytes } from "../utils/checksum";

export default function TransferQueue({ transfers, onRetry, onCancel }) {
  if (!transfers || transfers.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="text-[11px] font-mono-code font-bold uppercase text-[#18181B]/70">
        Transfers ({transfers.length})
      </div>
      <div className="space-y-2 max-h-44 overflow-y-auto pr-0.5">
        {transfers.map((t) => (
          <div
            key={t.id}
            className="bg-[#FFFDF7] border-2 border-[#18181B] rounded-xl p-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold truncate">{t.name}</span>
              <span className="font-mono-code text-[11px] shrink-0">
                {formatBytes(t.size)}
              </span>
            </div>

            <div className="w-full h-2 bg-[#FFF6E5] border border-[#18181B] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  t.status === "failed"
                    ? "bg-[#FF6B9D]"
                    : t.status === "completed"
                    ? "bg-[#4ADE80]"
                    : "bg-[#38BDF8]"
                }`}
                style={{ width: `${t.progress}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono-code">
              <span className="text-[#18181B]/75">
                Cloud • {t.status} ({t.progress}%)
              </span>
              <div className="flex items-center gap-1.5">
                {t.status === "failed" && (
                  <button
                    type="button"
                    onClick={() => onRetry(t)}
                    className="toon-btn bg-[#FFE600] px-2 py-0.5 text-[10px]"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </button>
                )}
                {(t.status === "queued" || t.status === "uploading") && (
                  <button
                    type="button"
                    onClick={() => onCancel(t.id)}
                    className="toon-btn bg-[#FF6B9D] px-2 py-0.5 text-[10px]"
                  >
                    <XCircle className="w-3 h-3" />
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
