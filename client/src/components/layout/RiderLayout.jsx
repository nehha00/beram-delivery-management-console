import { useNavigate } from "react-router-dom";
import { LogOut, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { initialsOf } from "../../utils/format";

export function RiderLayout({
  children,
  isAvailable,
  togglingAvailability,
  onToggleAvailability,
  onRefresh,
  refreshing,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#f6f8fb] flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1e3a8a] to-teal-600 flex items-center justify-center shadow-sm shrink-0">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 7.5L12 3L20 7.5V16.5L12 21L4 16.5V7.5Z"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M12 12L20 7.5M12 12L4 7.5M12 12V21" stroke="white" strokeWidth="1.75" />
              </svg>
            </div>
            <div className="leading-tight min-w-0">
              <span className="font-bold text-slate-900 tracking-tight text-sm sm:text-base block truncate">
                BeRAM Rider
              </span>
              <span className="text-[11px] text-slate-500 hidden sm:block">
                Partner Delivery Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {typeof isAvailable === "boolean" && onToggleAvailability && (
              <button
                type="button"
                disabled={togglingAvailability}
                onClick={onToggleAvailability}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-60 ${
                  isAvailable
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                    : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isAvailable ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                  }`}
                />
                <span>{isAvailable ? "Online" : "Offline"}</span>
              </button>
            )}

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                title="Refresh orders"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-[#1e3a8a]" : ""}`} />
              </button>
            )}

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-lg bg-[#1e3a8a] text-white text-xs font-bold flex items-center justify-center">
                {initialsOf(user?.name || "Rider")}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
                <p className="text-[11px] text-slate-500">Rider</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
