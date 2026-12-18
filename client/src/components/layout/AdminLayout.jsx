import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  MapPin,
  Bike,
  Store,
  LogOut,
  Menu,
  X,
  Plus,
  Radio,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";
import { initialsOf } from "../../utils/format";

const NAV_ITEMS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/orders", label: "Orders", icon: Package },
  { to: "/admin/map", label: "Live Map", icon: MapPin, badge: "LIVE" },
  { to: "/admin/riders", label: "Riders", icon: Bike },
  { to: "/admin/stores", label: "Stores", icon: Store },
];

const PAGE_TITLES = {
  "/admin": { title: "Operations Overview", subtitle: "Real-time Nagpur delivery metrics & fleet health" },
  "/admin/orders": { title: "Orders Management", subtitle: "Create, accept, dispatch & monitor all orders" },
  "/admin/map": { title: "Live Delivery Map", subtitle: "Real-time GPS tracking powered by backend simulation" },
  "/admin/riders": { title: "Rider Fleet", subtitle: "Availability, active load limits (max 2) & assignments" },
  "/admin/stores": { title: "Store Network", subtitle: "Manage fulfillment stores & pickup coordinates" },
};

export function AdminLayout({ children, onNewOrder }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pageMeta = PAGE_TITLES[location.pathname] || PAGE_TITLES["/admin"];

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0f172a] text-slate-200">
      {/* Brand */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            navigate("/admin");
            setSidebarOpen(false);
          }}
          className="flex items-center gap-3 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563eb] to-teal-500 flex items-center justify-center shadow-lg shadow-blue-900/40 shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7.5L12 3L20 7.5V16.5L12 21L4 16.5V7.5Z"
                stroke="white"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M12 12L20 7.5" stroke="white" strokeWidth="1.75" strokeLinecap="round" />
              <path d="M12 12L4 7.5" stroke="white" strokeWidth="1.75" strokeLinecap="round" />
              <path d="M12 12V21" stroke="white" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          </div>
          <div className="text-left leading-tight">
            <span className="text-white font-bold text-base tracking-tight block">BeRAM</span>
            <span className="text-[10px] font-medium uppercase tracking-widest text-teal-400">
              Dispatch Console
            </span>
          </div>
        </button>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Operations
        </p>
        {NAV_ITEMS.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `group flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                isActive
                  ? "bg-blue-600/20 text-white border border-blue-500/30 shadow-xs"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/70 border border-transparent"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? "text-teal-400" : "text-slate-500 group-hover:text-slate-300"
                    }`}
                    strokeWidth={1.8}
                  />
                  <span className="truncate">{label}</span>
                </span>
                {badge ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-teal-500/15 text-teal-300 border border-teal-500/25 text-[10px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
                    {badge}
                  </span>
                ) : isActive ? (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : null}
              </>
            )}
          </NavLink>
        ))}

        <div className="pt-5 mt-5 border-t border-slate-800/80 px-3">
          <div className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-300">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              Engine Active
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
              Server simulation updates rider coordinates and auto-cancels stale orders after 2 min.
            </p>
          </div>
        </div>
      </nav>

      {/* User footer */}
      <div className="p-3 border-t border-slate-800/80 shrink-0">
        <div className="flex items-center gap-3 p-2 rounded-xl bg-slate-800/40">
          <div className="w-9 h-9 rounded-lg bg-[#1e3a8a] text-white text-xs font-bold flex items-center justify-center shrink-0">
            {initialsOf(user?.name || "Admin")}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">{user?.name || "Admin"}</p>
            <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-700/70 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8fb]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-[1080] lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 tracking-tight truncate">
                {pageMeta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200/80 text-teal-700 text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
              Nagpur Live
            </div>
            {onNewOrder && (
              <Button size="sm" onClick={onNewOrder} className="sm:px-3.5 sm:py-2 sm:text-xs">
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">New Order</span>
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
