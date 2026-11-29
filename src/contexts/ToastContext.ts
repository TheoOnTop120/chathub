import { createContext } from "react";

export type ToastType = "success" | "error" | "info";

export interface ToastContextValue {
  showToast: (opts: { type?: ToastType; message: string; duration?: number }) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);
