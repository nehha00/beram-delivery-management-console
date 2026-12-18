import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Bike, ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getApiError } from "../services/api";
import { Button } from "../components/ui/Button";

export default function LoginPage() {
  const [roleTab, setRoleTab] = useState("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const applyDemo = (demoEmail, demoPass, role) => {
    setRoleTab(role);
    setEmail(demoEmail);
    setPassword(demoPass);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.name}!`);
      if (user.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/rider", { replace: true });
      }
    } catch (err) {
      setError(getApiError(err, "Invalid email or password."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#f6f8fb]">
      {/* Left Brand / Logistics Panel */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-[#0f172a] text-white relative overflow-hidden flex-col justify-between p-12">
        {/* Subtle geometric backdrop */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-teal-500/15 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563eb] to-teal-500 flex items-center justify-center shadow-lg shadow-blue-950/50">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7.5L12 3L20 7.5V16.5L12 21L4 16.5V7.5Z"
                stroke="white"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M12 12L20 7.5M12 12L4 7.5M12 12V21" stroke="white" strokeWidth="1.75" />
            </svg>
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight block leading-none">BeRAM</span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-teal-400 font-semibold">
              Delivery Console
            </span>
          </div>
        </div>

        <div className="relative z-10 max-w-lg my-auto py-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-teal-300 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
            Nagpur Hyperlocal Dispatch Platform
          </div>
          <h1 className="text-4xl xl:text-[42px] font-bold tracking-tight leading-[1.12] text-white">
            Precision dispatch, live telemetry & automated fleet routing.
          </h1>
          <p className="text-slate-300/90 text-base mt-5 leading-relaxed">
            Real-time Haversine nearest-rider assignment, strict two-order capacity enforcement,
            server-driven GPS simulation, and instant order lifecycle visibility.
          </p>

          <div className="grid grid-cols-3 gap-4 mt-10 pt-8 border-t border-white/10">
            <div>
              <p className="text-2xl font-bold text-white tabular-nums">5</p>
              <p className="text-xs text-slate-400 mt-0.5">Active Stores</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white tabular-nums">10</p>
              <p className="text-xs text-slate-400 mt-0.5">Fleet Riders</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-teal-400 tabular-nums">2 max</p>
              <p className="text-xs text-slate-400 mt-0.5">Orders / Rider</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500">
          <span>BeRAM Logistics Operations</span>
          <span>Nagpur, Maharashtra • IST</span>
        </div>
      </div>

      {/* Right Sign-in Form */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          {/* Mobile Brand */}
          <div className="flex lg:hidden items-center gap-3 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1e3a8a] to-teal-600 flex items-center justify-center shadow-md">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 7.5L12 3L20 7.5V16.5L12 21L4 16.5V7.5Z"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M12 12L20 7.5M12 12L4 7.5M12 12V21" stroke="white" strokeWidth="1.75" />
              </svg>
            </div>
            <div>
              <span className="text-lg font-bold text-slate-900 tracking-tight block leading-none">
                BeRAM
              </span>
              <span className="text-[10px] uppercase tracking-widest text-teal-700 font-semibold">
                Delivery Console
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xl shadow-slate-900/5 p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Sign in to BeRAM</h2>
              <p className="text-sm text-slate-500 mt-1">
                Access the {roleTab === "admin" ? "operations admin console" : "rider delivery portal"}.
              </p>
            </div>

            {/* Role Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => setRoleTab("admin")}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  roleTab === "admin"
                    ? "bg-white text-[#1e3a8a] shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Admin Console
              </button>
              <button
                type="button"
                onClick={() => setRoleTab("rider")}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  roleTab === "rider"
                    ? "bg-white text-teal-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Bike className="w-4 h-4" />
                Rider Portal
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={roleTab === "admin" ? "admin@beram.com" : "rider1@beram.com"}
                    className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a] transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a] transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                variant={roleTab === "rider" ? "teal" : "primary"}
                loading={submitting}
                className="w-full mt-2"
              >
                <span>Sign in</span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>

            {/* Quick Demo Credentials */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                Quick demo access
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => applyDemo("admin@beram.com", "Admin@123", "admin")}
                  className="text-left px-3 py-2 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-slate-800">Admin</p>
                  <p className="text-[10px] text-slate-500 truncate">admin@beram.com</p>
                </button>
                <button
                  type="button"
                  onClick={() => applyDemo("rider1@beram.com", "Rider@123", "rider")}
                  className="text-left px-3 py-2 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50/50 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-slate-800">Rider (Active)</p>
                  <p className="text-[10px] text-slate-500 truncate">rider1@beram.com</p>
                </button>
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 mt-6">
            Role-based access enforced server-side via JWT authentication.
          </p>
        </div>
      </div>
    </div>
  );
}
