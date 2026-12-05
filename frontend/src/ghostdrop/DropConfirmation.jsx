import { Check, X, FolderOpen, FileText, AlertTriangle } from "lucide-react";
import { formatBytes } from "../utils/checksum";

export default function DropConfirmation({ scan, receiverName, roomName, onConfirm, onCancel }) {
  if (!scan) return null;

  const supportedFiles = scan.files.filter((f) => f.supported);
  const unsupportedFiles = scan.files.filter((f) => !f.supported);

  return (
    <div className="toon-card-paper p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-sm">
          {scan.is_folder_drop ? <FolderOpen className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
          <span>Confirm Transfer</span>
        </div>
        <span className="font-mono-code text-[11px] bg-[#FFE600] border border-[#18181B] rounded-full px-2 py-0.5 font-bold">
          {supportedFiles.length} file(s) • {formatBytes(scan.total_size)}
        </span>
      </div>

      <p className="text-xs text-[#18181B]/80">
        Sending to <strong>{receiverName || roomName || "Active Room"}</strong>:
      </p>

      <div className="max-h-32 overflow-y-auto space-y-1 bg-[#FFFDF7] border-2 border-[#18181B] rounded-xl p-2 text-xs font-mono-code">
        {supportedFiles.slice(0, 25).map((f) => (
          <div key={f.path} className="flex items-center justify-between gap-2">
            <span className="truncate">{f.relative_path || f.name}</span>
            <span className="shrink-0 text-[#18181B]/65">{formatBytes(f.size)}</span>
          </div>
        ))}
        {supportedFiles.length > 25 && (
          <div className="text-[#18181B]/60">...and {supportedFiles.length - 25} more</div>
        )}
      </div>

      {unsupportedFiles.length > 0 && (
        <div className="flex items-start gap-1.5 text-[11px] text-[#18181B] bg-[#FF6B9D]/25 border border-[#18181B] rounded-lg p-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            {unsupportedFiles.length} item(s) skipped (unsupported type, empty, or &gt;500 MB).
          </span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className="toon-btn bg-[#FFFDF7] px-3 py-1.5 text-xs">
          <X className="w-3.5 h-3.5" />
          Cancel
        </button>
        <button
          type="button"
          disabled={supportedFiles.length === 0}
          onClick={() => onConfirm(supportedFiles)}
          className="toon-btn bg-[#4ADE80] px-3 py-1.5 text-xs"
        >
          <Check className="w-3.5 h-3.5" />
          Send Now
        </button>
      </div>
    </div>
  );
}
