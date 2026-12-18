import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

const ToastContext = createContext(null);

const STYLES = {
  success: {
    icon: CheckCircle2,
    wrap: "bg-white border-emerald-200 text-slate-800 shadow-lg shadow-emerald-950/5",
    iconColor: "text-emerald-600",
    bar: "bg-emerald-500",
  },
  error: {
    icon: AlertCircle,
    wrap: "bg-white border-rose-200 text-slate-800 shadow-lg shadow-rose-950/5",
    iconColor: "text-rose-600",
    bar: "bg-rose-500",
  },
  warning: {
    icon: AlertTriangle,
    wrap: "bg-white border-amber-200 text-slate-800 shadow-lg shadow-amber-950/5",
    iconColor: "text-amber-600",
    bar: "bg-amber-500",
  },
  info: {
    icon: Info,
    wrap: "bg-white border-indigo-200 text-slate-800 shadow-lg shadow-indigo-950/5",
    iconColor: "text-indigo-600",
    bar: "bg-indigo-600",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (message, type = "info", duration = 4000) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  const toast = {
    success: (msg, duration) => show(msg, "success", duration),
    error: (msg, duration) => show(msg, "error", duration ?? 5000),
    warning: (msg, duration) => show(msg, "warning", duration),
    info: (msg, duration) => show(msg, "info", duration),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="fixed bottom-5 right-5 z-[1200] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const meta = STYLES[item.type] || STYLES.info;
          const Icon = meta.icon;
          return (
            <div
              key={item.id}
              className={`pointer-events-auto animate-fade-in relative overflow-hidden flex items-start gap-3 rounded-xl border px-4 py-3.5 ${meta.wrap}`}
            >
              <span className={`absolute left-0 top-0 bottom-0 w-1 ${meta.bar}`} />
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${meta.iconColor}`} />
              <p className="text-sm font-medium leading-snug flex-1">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="text-slate-400 hover:text-slate-600 transition-colors p-0.5 rounded"
                aria-label="Close notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
