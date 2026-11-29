import { useCallback, useState } from "react";
import "./Toast.css";
import type { ToastType } from "../../contexts/ToastContext";
import { ToastContext } from "../../contexts/ToastContext";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  duration: number;
}



export // ToastContext imported from ../../contexts/ToastContext

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (opts: { type?: ToastType; message: string; duration?: number }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const toast: ToastItem = {
        id,
        type: opts.type ?? "info",
        message: opts.message,
        duration: opts.duration ?? 4000,
      };
      setToasts((prev) => [...prev, toast]);
      if (toast.duration > 0) {
        window.setTimeout(() => remove(id), toast.duration);
      }
    },
    [remove],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toaster" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.type}`} role="status">
            <span className="toast__icon" aria-hidden="true">
              {t.type === "success" && "✓"}
              {t.type === "error" && "!"}
              {t.type === "info" && "i"}
            </span>
            <span className="toast__message">{t.message}</span>
            <button
              type="button"
              className="toast__close"
              onClick={() => remove(t.id)}
              aria-label="Fermer la notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
