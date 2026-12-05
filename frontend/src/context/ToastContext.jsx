import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, variant = "mint", duration = 3000) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, variant }]);
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }, [dismiss]);

  const variantClasses = {
    mint: "bg-[#4ADE80] text-[#18181B]",
    yellow: "bg-[#FFE600] text-[#18181B]",
    pink: "bg-[#FF6B9D] text-[#18181B]",
    cyan: "bg-[#38BDF8] text-[#18181B]",
    error: "bg-[#FF6B9D] text-[#18181B]",
  };

  const icons = {
    mint: <CheckCircle2 className="w-5 h-5 shrink-0" />,
    yellow: <Info className="w-5 h-5 shrink-0" />,
    pink: <AlertTriangle className="w-5 h-5 shrink-0" />,
    cyan: <Info className="w-5 h-5 shrink-0" />,
    error: <AlertTriangle className="w-5 h-5 shrink-0" />,
  };

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 right-5 z-[10000] flex flex-col gap-2 max-w-sm w-[calc(100%-2.5rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 border-2 border-[#18181B] rounded-xl shadow-[4px_4px_0px_#18181B] font-semibold text-sm ${
              variantClasses[t.variant] || variantClasses.mint
            }`}
          >
            <div className="flex items-center gap-2">
              {icons[t.variant] || icons.mint}
              <span>{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg hover:bg-black/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
