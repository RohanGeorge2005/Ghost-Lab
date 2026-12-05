import { AlertTriangle, X } from "lucide-react";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmColor = "bg-[#FF6B9D]",
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[10000] bg-[#18181B]/50 flex items-center justify-center p-4"
    >
      <div className="toon-card max-w-md w-full p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="bg-[#FFE600] border-2 border-[#18181B] rounded-xl p-2 shadow-[2px_2px_0px_#18181B]">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg hover:bg-[#FFF6E5]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#18181B]/80 leading-relaxed">{message}</p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="toon-btn bg-[#FFFDF7] px-4 py-2 text-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`toon-btn ${confirmColor} px-4 py-2 text-sm`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
