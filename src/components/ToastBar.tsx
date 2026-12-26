import { X } from "lucide-react";
import { usePiHub } from "../context/PiHubContext";

export function ToastBar() {
  const { toasts, dismissToast } = usePiHub();
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-20 left-1/2 z-[70] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4 md:bottom-24">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur-md transition-all ${
            toast.tone === "error"
              ? "border-rose-500/40 bg-[#1a1014]/95 text-rose-100"
              : toast.tone === "success"
                ? "border-emerald-500/40 bg-[#0d1914]/95 text-emerald-100"
                : "border-[var(--border)] bg-[var(--surface-elevated)]/95 text-[var(--fg)]"
          }`}
        >
          <span className="font-medium">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] focus-ring"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
