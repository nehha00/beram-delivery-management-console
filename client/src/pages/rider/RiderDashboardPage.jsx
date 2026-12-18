import { useCallback, useEffect, useState } from "react";
import {
  Package,
  CheckCircle2,
  MapPin,
  Store as StoreIcon,
  User,
  Navigation,
  Bike,
  Clock,
  Eye,
} from "lucide-react";
import { ridersApi, ordersApi, getApiError } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { usePolling } from "../../hooks/usePolling";
import { RiderLayout } from "../../components/layout/RiderLayout";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { OrderStatusBadge } from "../../components/ui/Badge";
import { LoadingState, ErrorState } from "../../components/ui/LoadingState";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { OrderLifecycleSteps } from "../../components/orders/OrderTimeline";
import { OrderDetailDrawer } from "../../components/orders/OrderDetailDrawer";
import { LiveTrackingMap } from "../../components/map/LiveTrackingMap";
import {
  formatCurrency,
  formatDateTime,
  formatCoords,
  formatDistance,
  haversineKm,
} from "../../utils/format";

export default function RiderDashboardPage() {
  const { updateUser } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("active");
  const [togglingAvail, setTogglingAvail] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { order, nextStatus }
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await ridersApi.me();
      const data = res.data.data;
      setProfile(data);
      updateUser({
        isAvailable: data.isAvailable,
        activeOrderCount: data.activeOrders,
        location: data.location,
      });
      setSelectedOrder((prev) => {
        if (!prev) return null;
        return data.orders?.find((o) => o._id === prev._id) || prev;
      });
      setError("");
    } catch (err) {
      if (!profile) setError(getApiError(err, "Failed to load your rider dashboard"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  // Poll every 3s so server-side rider movement and auto-pickup/delivery update live
  usePolling(() => loadData(true), 3000, true);

  const handleToggleAvailability = async () => {
    if (!profile) return;
    setTogglingAvail(true);
    try {
      const res = await ridersApi.toggleMyAvailability(!profile.isAvailable);
      toast.success(res.data.message);
      await loadData(true);
    } catch (err) {
      toast.error(getApiError(err, "Could not update availability"));
    } finally {
      setTogglingAvail(false);
    }
  };

  const executeStatusUpdate = async () => {
    if (!confirmAction) return;
    const { order, nextStatus } = confirmAction;
    setActionLoading(true);
    try {
      await ordersApi.updateStatus(order._id, nextStatus);
      toast.success(
        nextStatus === "picked_up"
          ? `${order.orderNumber} marked Picked Up!`
          : `${order.orderNumber} delivered successfully!`
      );
      setConfirmAction(null);
      await loadData(true);
    } catch (err) {
      toast.error(getApiError(err, "Status update failed"));
    } finally {
      setActionLoading(false);
    }
  };

  const allOrders = profile?.orders || [];
  const activeOrders = allOrders.filter((o) =>
    ["rider_assigned", "picked_up"].includes(o.status)
  );
  const completedOrders = allOrders.filter((o) =>
    ["delivered", "cancelled"].includes(o.status)
  );
  const pickedUpCount = activeOrders.filter((o) => o.status === "picked_up").length;

  return (
    <RiderLayout
      isAvailable={profile?.isAvailable}
      togglingAvailability={togglingAvail}
      onToggleAvailability={handleToggleAvailability}
      onRefresh={() => loadData(false)}
      refreshing={refreshing}
    >
      {loading ? (
        <LoadingState label="Loading your assigned deliveries…" />
      ) : error || !profile ? (
        <ErrorState message={error} onRetry={() => loadData(false)} />
      ) : (
        <div className="space-y-6 animate-fade-in">
          {/* Welcome Banner */}
          <div className="bg-gradient-to-r from-[#0f172a] via-[#1e3a8a] to-[#0f766e] rounded-2xl p-6 text-white shadow-md shadow-blue-950/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-teal-300 uppercase tracking-wider">
                  Rider Console
                </p>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight mt-1">
                  Hello, {profile.name}
                </h1>
                <p className="text-xs text-blue-100/80 mt-1.5 flex items-center gap-1.5 tabular-nums">
                  <MapPin className="w-3.5 h-3.5 text-teal-300" />
                  Current GPS: {formatCoords(profile.location)}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-center">
                <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5">
                  <p className="text-lg sm:text-xl font-bold tabular-nums">
                    {activeOrders.length}/2
                  </p>
                  <p className="text-[10px] text-blue-100/80">Active</p>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5">
                  <p className="text-lg sm:text-xl font-bold tabular-nums">{pickedUpCount}</p>
                  <p className="text-[10px] text-blue-100/80">In Transit</p>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5">
                  <p className="text-lg sm:text-xl font-bold tabular-nums">
                    {profile.completedDeliveries}
                  </p>
                  <p className="text-[10px] text-blue-100/80">Delivered</p>
                </div>
              </div>
            </div>
          </div>

          {/* Live Route Map if active deliveries */}
          {activeOrders.length > 0 && (
            <Card className="overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-teal-600" />
                  Live Route & Assigned Drops
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                  Auto-sync 3s
                </span>
              </div>
              <div className="h-64 sm:h-72">
                <LiveTrackingMap
                  stores={activeOrders.map((o) => o.storeInfo).filter(Boolean)}
                  riders={[profile]}
                  activeOrders={activeOrders}
                  compact
                />
              </div>
            </Card>
          )}

          {/* Tabs */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("active")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                tab === "active"
                  ? "bg-[#1e3a8a] text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              Active Deliveries ({activeOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("completed")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                tab === "completed"
                  ? "bg-[#1e3a8a] text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              Completed History ({completedOrders.length})
            </button>
          </div>

          {/* Active Deliveries */}
          {tab === "active" ? (
            activeOrders.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Bike}
                  title="No active deliveries"
                  description={
                    profile.isAvailable
                      ? "You're online and ready! The dispatcher will assign the nearest order automatically."
                      : "You're currently offline. Switch to Online in the header to receive orders."
                  }
                />
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {activeOrders.map((order) => {
                  const isAssigned = order.status === "rider_assigned";
                  const distToStore = haversineKm(profile.location, order.storeInfo?.location);
                  const distToCust = haversineKm(profile.location, order.customerLocation);
                  const nextStatus = isAssigned ? "picked_up" : "delivered";

                  return (
                    <Card key={order._id} className="p-5 sm:p-6 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="text-sm font-bold text-[#1e3a8a] tabular-nums">
                            {order.orderNumber}
                          </span>
                          <OrderStatusBadge status={order.status} />
                          <span className="text-xs font-semibold text-slate-800 tabular-nums">
                            {formatCurrency(order.amount)}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatDateTime(order.acceptedAt || order.createdAt)}
                        </span>
                      </div>

                      <OrderLifecycleSteps status={order.status} />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div
                          className={`rounded-xl border p-3.5 ${
                            isAssigned
                              ? "bg-indigo-50/60 border-indigo-200"
                              : "bg-slate-50 border-slate-100"
                          }`}
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <StoreIcon className="w-3.5 h-3.5 text-[#1e3a8a]" />
                            1. Pickup Store
                          </p>
                          <p className="text-sm font-semibold text-slate-900 mt-1">{order.store}</p>
                          {order.storeInfo?.address && (
                            <p className="text-xs text-slate-500 mt-0.5">{order.storeInfo.address}</p>
                          )}
                          {isAssigned && distToStore !== null && (
                            <p className="text-xs font-semibold text-indigo-700 mt-1.5 tabular-nums">
                              {formatDistance(distToStore)} away from you
                            </p>
                          )}
                        </div>

                        <div
                          className={`rounded-xl border p-3.5 ${
                            !isAssigned
                              ? "bg-teal-50/60 border-teal-200"
                              : "bg-slate-50 border-slate-100"
                          }`}
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-rose-500" />
                            2. Drop Customer
                          </p>
                          <p className="text-sm font-semibold text-slate-900 mt-1">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {formatCoords(order.customerLocation)}
                          </p>
                          {!isAssigned && distToCust !== null && (
                            <p className="text-xs font-semibold text-teal-700 mt-1.5 tabular-nums">
                              {formatDistance(distToCust)} away from you
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedOrder(order)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Details & History
                        </Button>
                        <Button
                          variant={isAssigned ? "primary" : "teal"}
                          size="md"
                          onClick={() => setConfirmAction({ order, nextStatus })}
                        >
                          {isAssigned ? (
                            <>
                              <Package className="w-4 h-4" />
                              Mark Picked Up
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4" />
                              Mark Delivered
                            </>
                          )}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )
          ) : completedOrders.length === 0 ? (
            <Card>
              <EmptyState
                icon={CheckCircle2}
                title="No completed deliveries yet"
                description="Orders you complete will be listed here with timestamps."
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-slate-100">
                {completedOrders.map((order) => (
                  <button
                    key={order._id}
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-xs font-bold text-[#1e3a8a] tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {order.customerName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {order.store} • {formatDateTime(order.deliveredAt || order.updatedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-bold text-slate-800 tabular-nums hidden sm:inline">
                        {formatCurrency(order.amount)}
                      </span>
                      <OrderStatusBadge status={order.status} size="xs" />
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      <OrderDetailDrawer
        order={selectedOrder}
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        role="rider"
        onAdvance={(order, nextStatus) => setConfirmAction({ order, nextStatus })}
      />

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeStatusUpdate}
        loading={actionLoading}
        variant={confirmAction?.nextStatus === "delivered" ? "teal" : "primary"}
        title={
          confirmAction?.nextStatus === "picked_up"
            ? `Confirm pickup for ${confirmAction?.order?.orderNumber}?`
            : `Confirm delivery of ${confirmAction?.order?.orderNumber}?`
        }
        message={
          confirmAction?.nextStatus === "picked_up"
            ? `Confirm that you have collected the order from ${confirmAction?.order?.store}.`
            : `Confirm that you have handed over the order to ${confirmAction?.order?.customerName}. This will complete the delivery and free up an active order slot.`
        }
        confirmLabel={
          confirmAction?.nextStatus === "picked_up" ? "Yes, Picked Up" : "Yes, Delivered"
        }
      />
    </RiderLayout>
  );
}
