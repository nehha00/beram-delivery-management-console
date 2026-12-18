import { Loader2, AlertCircle } from "lucide-react";
import { Button } from "./Button";

export function LoadingState({ label = "Loading data…", className = "py-16" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 text-slate-500 ${className}`}>
      <Loader2 className="w-6 h-6 animate-spin text-[#1e3a8a]" />
      <p className="text-xs font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({ title = "Could not load data", message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 bg-white border border-rose-100 rounded-2xl">
      <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
        <AlertCircle className="w-5 h-5" />
      </div>
      <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      {message && <p className="text-xs text-slate-500 mt-1 max-w-sm">{message}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
