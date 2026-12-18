import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  Bike,
  Store,
  IndianRupee,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { ordersApi, getApiError } from "../../services/api";
import { usePolling } from "../../hooks/usePolling";
import { StatCard } from "../../components/ui/StatCard";
import { Card, CardHeader } from "../../components/ui/Card";
import { OrderStatusBadge } from "../../components/ui/Badge";
import { LoadingState, ErrorState } from "../../components/ui/LoadingState";
import { Button } from "../../components/ui/Button";
import {
  ORDER_STATUS_META,
  formatCurrency,
  formatRelativeTime,
} from "../../utils/format";

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2.5 text-xs">
      <p className="font-semibold text-slate-900 mb-1.5">{label}</p>
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-slate-600 capitalize">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-semibold text-slate-900 tabular-nums">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function OverviewPage({ refreshKey, onSelectOrder }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const loadStats = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await ordersApi.stats();
      setStats(res.data.data);
      setError("");
    } catch (err) {
      if (!stats) setError(getApiError(err, "Failed to load dashboard statistics"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadStats(true);
  }, [loadStats, refreshKey]);

  usePolling(() => loadStats(true), 6000, true);

  if (loading) return <LoadingState label="Loading live operations metrics…" />;
  if (error || !stats) {
    return <ErrorState message={error} onRetry={() => loadStats(false)} />;
  }

  const statusBreakdown = [
    "placed",
    "accepted",
    "rider_assigned",
    "picked_up",
    "delivered",
    "cancelled",
  ].map((key) => ({
    key,
    label: ORDER_STATUS_META[key].label,
    count: stats.byStatus?.[key] || 0,
    hex: ORDER_STATUS_META[key].hex,
    pct: stats.totalOrders > 0 ? Math.round(((stats.byStatus?.[key] || 0) / stats.totalOrders) * 100) : 0,
  }));

  const storeChartData = (stats.byStore || []).map((s) => ({
    name: s.store.split(" ").slice(0, 2).join(" "),
    delivered: s.delivered,
    active: s.active,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 sm:gap-4">
        <StatCard
          label="Total Orders"
          value={stats.totalOrders.toLocaleString("en-IN")}
          sublabel={`${formatCurrency(stats.averageOrderValue)} avg value`}
          icon={Package}
          accent="indigo"
          onClick={() => navigate("/admin/orders")}
        />
        <StatCard
          label="Active Orders"
          value={stats.activeOrders}
          sublabel={`${stats.inTransitOrders || 0} with riders`}
          icon={Clock}
          accent="amber"
          onClick={() => navigate("/admin/orders?status=active")}
        />
        <StatCard
          label="Delivered"
          value={stats.deliveredOrders}
          sublabel={`${stats.fulfillmentRate || 0}% fulfillment`}
          icon={CheckCircle2}
          accent="emerald"
          onClick={() => navigate("/admin/orders?status=delivered")}
        />
        <StatCard
          label="Cancelled"
          value={stats.cancelledOrders}
          sublabel="Terminal / auto-cancel"
          icon={XCircle}
          accent="rose"
          onClick={() => navigate("/admin/orders?status=cancelled")}
        />
        <StatCard
          label="Active Riders"
          value={`${stats.activeRiders}/${stats.totalRiders}`}
          sublabel={`${stats.availableRiders} free • ${stats.busyRiders} busy`}
          icon={Bike}
          accent="teal"
          onClick={() => navigate("/admin/riders")}
        />
        <StatCard
          label="Total Stores"
          value={stats.totalStores}
          sublabel={`${stats.activeStores} accepting orders`}
          icon={Store}
          accent="slate"
          onClick={() => navigate("/admin/stores")}
        />
      </div>

      {/* Revenue Banner & Quick Action */}
      <div className="bg-gradient-to-r from-[#0f172a] via-[#1e3a8a] to-[#0f766e] rounded-2xl p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md shadow-blue-950/10">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <IndianRupee className="w-6 h-6 text-teal-300" />
          </div>
          <div>
            <p className="text-xs font-medium text-blue-100/80 uppercase tracking-wider">
              Delivered Revenue (MongoDB Live)
            </p>
            <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums mt-0.5">
              {formatCurrency(stats.totalRevenue)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadStats(false)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/map")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#0f172a] hover:bg-blue-50 text-xs font-semibold transition-colors cursor-pointer shadow-sm"
          >
            Open Live Map
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7">
          <CardHeader
            title="7-Day Order Volume"
            subtitle="Delivered, active and cancelled orders across the past week"
          />
          <div className="p-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats.recentTrend || []}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradDelivered" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradActive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1e3a8a" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#1e3a8a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="delivered"
                  name="Delivered"
                  stroke="#0d9488"
                  strokeWidth={2.2}
                  fill="url(#gradDelivered)"
                />
                <Area
                  type="monotone"
                  dataKey="active"
                  name="Active"
                  stroke="#1e3a8a"
                  strokeWidth={2}
                  fill="url(#gradActive)"
                />
                <Area
                  type="monotone"
                  dataKey="cancelled"
                  name="Cancelled"
                  stroke="#e11d48"
                  strokeWidth={1.6}
                  fill="transparent"
                  strokeDasharray="4 4"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader
            title="Lifecycle Distribution"
            subtitle="Current breakdown of all orders by status"
          />
          <div className="p-5 space-y-3.5">
            {statusBreakdown.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(`/admin/orders?status=${item.key}`)}
                className="w-full text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700 group-hover:text-[#1e3a8a] transition-colors flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.hex }}
                    />
                    {item.label}
                  </span>
                  <span className="tabular-nums text-slate-500">
                    <strong className="text-slate-900 font-semibold">{item.count}</strong>{" "}
                    <span className="text-[11px]">({item.pct}%)</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(item.pct, item.count > 0 ? 3 : 0)}%`,
                      backgroundColor: item.hex,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Store Bar Chart & Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-5">
          <CardHeader
            title="Performance by Store"
            subtitle="Delivered vs active order load"
            action={
              <Button variant="ghost" size="xs" onClick={() => navigate("/admin/stores")}>
                View all
              </Button>
            }
          />
          <div className="p-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={storeChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10.5, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="delivered" name="Delivered" fill="#1e3a8a" radius={[5, 5, 0, 0]} />
                <Bar dataKey="active" name="Active" fill="#0d9488" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader
            title="Recent Order Activity"
            subtitle="Latest updates across all fulfillment stores"
            action={
              <Button variant="ghost" size="xs" onClick={() => navigate("/admin/orders")}>
                All orders
              </Button>
            }
          />
          <div className="divide-y divide-slate-100">
            {(stats.recentActivity || []).map((order) => (
              <button
                key={order._id}
                type="button"
                onClick={() => onSelectOrder?.(order)}
                className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors text-left cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#1e3a8a] tabular-nums">
                      {order.orderNumber || `#${String(order._id).slice(-6)}`}
                    </span>
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {order.customerName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {order.store}
                    {order.rider?.name ? ` • Rider: ${order.rider.name}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="hidden sm:inline text-xs font-semibold text-slate-800 tabular-nums">
                    {formatCurrency(order.amount)}
                  </span>
                  <OrderStatusBadge status={order.status} size="xs" />
                  <span className="hidden md:inline text-[11px] text-slate-400 w-16 text-right tabular-nums">
                    {formatRelativeTime(order.updatedAt)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
