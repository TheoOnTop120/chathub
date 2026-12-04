import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import "./Toast.css";
import type { ToastType } from "../../contexts/ToastContext";
import { ToastContext } from "../../contexts/ToastContext";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  duration: number;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Set<number>>(new Set());

  const remove = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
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
        let timer = 0;
        timer = window.setTimeout(() => {
          timersRef.current.delete(timer);
          remove(id);
        }, toast.duration);
        timersRef.current.add(timer);
      }
    },
    [remove],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toaster">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast toast--${t.type}`}
            role={t.type === "error" ? "alert" : "status"}
            aria-atomic="true"
          >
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
