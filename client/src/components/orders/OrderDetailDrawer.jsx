import { useEffect, useState } from "react";
import {
  MapPin,
  Store as StoreIcon,
  User,
  Bike,
  Phone,
  IndianRupee,
  Clock,
  CheckCircle2,
  XCircle,
  Navigation,
} from "lucide-react";
import { SlideOver } from "../ui/SlideOver";
import { OrderStatusBadge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { OrderLifecycleSteps, OrderHistoryList } from "./OrderTimeline";
import { LiveTrackingMap } from "../map/LiveTrackingMap";
import {
  formatCurrency,
  formatDateTime,
  formatCoords,
  formatDistance,
  haversineKm,
  getAutoCancelRemaining,
  formatCountdown,
} from "../../utils/format";

export function OrderDetailDrawer({
  order,
  open,
  onClose,
  role = "admin",
  onAccept,
  onCancel,
  onAdvance,
  actionLoading,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!open || !order || order.status !== "placed") return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open, order]);

  if (!order) return null;

  const storeLoc = order.storeInfo?.location;
  const custLoc = order.customerLocation;
  const riderLoc = order.rider?.location;

  const riderToStoreKm = haversineKm(riderLoc, storeLoc);
  const storeToCustomerKm = haversineKm(storeLoc, custLoc);
  const riderToCustomerKm = haversineKm(riderLoc, custLoc);

  const remainingSec =
    order.status === "placed" ? getAutoCancelRemaining(order.createdAt, nowMs) : null;

  const canAccept = role === "admin" && order.status === "placed";
  const canCancel =
    role === "admin" && ["placed", "accepted", "rider_assigned"].includes(order.status);
  const canPickUp = role === "rider" && order.status === "rider_assigned";
  const canDeliver = role === "rider" && order.status === "picked_up";

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={order.orderNumber || `Order #${order._id?.slice(-6)}`}
      subtitle={`Created ${formatDateTime(order.createdAt)}`}
      headerExtra={<OrderStatusBadge status={order.status} />}
    >
      <div className="space-y-5">
        {/* Auto-cancel notice for Placed orders */}
        {order.status === "placed" && remainingSec !== null && (
          <div
            className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
              remainingSec <= 30
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs font-medium">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {remainingSec > 0
                  ? "Unaccepted orders auto-cancel after 2 minutes."
                  : "Auto-cancellation window reached — cancelling shortly."}
              </span>
            </div>
            <span className="text-sm font-bold tabular-nums shrink-0">
              {formatCountdown(remainingSec)}
            </span>
          </div>
        )}

        {/* Lifecycle progress */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-3.5">
            Delivery Progress
          </h3>
          <OrderLifecycleSteps status={order.status} />
        </div>

        {/* Actions */}
        {(canAccept || canCancel || canPickUp || canDeliver) && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap gap-2.5">
            {canAccept && (
              <Button
                variant="primary"
                onClick={() => onAccept?.(order)}
                loading={actionLoading === "accept"}
                className="flex-1"
              >
                <CheckCircle2 className="w-4 h-4" />
                Accept & Assign Nearest Rider
              </Button>
            )}
            {canCancel && (
              <Button
                variant="dangerOutline"
                onClick={() => onCancel?.(order)}
                loading={actionLoading === "cancel"}
              >
                <XCircle className="w-4 h-4" />
                Cancel Order
              </Button>
            )}
            {canPickUp && (
              <Button
                variant="primary"
                onClick={() => onAdvance?.(order, "picked_up")}
                loading={actionLoading === "status"}
                className="flex-1"
              >
                <StoreIcon className="w-4 h-4" />
                Mark Picked Up
              </Button>
            )}
            {canDeliver && (
              <Button
                variant="teal"
                onClick={() => onAdvance?.(order, "delivered")}
                loading={actionLoading === "status"}
                className="flex-1"
              >
                <CheckCircle2 className="w-4 h-4" />
                Mark Delivered
              </Button>
            )}
          </div>
        )}

        {/* Key Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-2">
              <User className="w-3.5 h-3.5" />
              Customer
            </div>
            <p className="text-sm font-semibold text-slate-900">{order.customerName}</p>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1 tabular-nums">
              <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
              {formatCoords(custLoc)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-2">
              <IndianRupee className="w-3.5 h-3.5" />
              Order Value
            </div>
            <p className="text-lg font-bold text-slate-900 tabular-nums">
              {formatCurrency(order.amount)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1 tabular-nums">
              <Navigation className="w-3 h-3 text-teal-600 shrink-0" />
              Trip distance: {formatDistance(storeToCustomerKm)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-2">
              <StoreIcon className="w-3.5 h-3.5 text-[#1e3a8a]" />
              Pickup Store
            </div>
            <p className="text-sm font-semibold text-slate-900">{order.store}</p>
            {order.storeInfo?.address && (
              <p className="text-xs text-slate-500 mt-1 leading-snug">{order.storeInfo.address}</p>
            )}
            <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
              {formatCoords(storeLoc)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-2">
              <Bike className="w-3.5 h-3.5 text-teal-600" />
              Assigned Rider
            </div>
            {order.rider ? (
              <>
                <p className="text-sm font-semibold text-slate-900">{order.rider.name}</p>
                {order.rider.phone && (
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1 tabular-nums">
                    <Phone className="w-3 h-3" />
                    {order.rider.phone}
                  </p>
                )}
                <p className="text-[11px] text-indigo-700 font-medium mt-1 tabular-nums">
                  {order.status === "rider_assigned" && riderToStoreKm !== null
                    ? `${formatDistance(riderToStoreKm)} to store`
                    : order.status === "picked_up" && riderToCustomerKm !== null
                    ? `${formatDistance(riderToCustomerKm)} to customer`
                    : formatCoords(riderLoc)}
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-400 italic">No rider assigned</p>
            )}
          </div>
        </div>

        {/* Mini Route Map */}
        {storeLoc && custLoc && (
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Route Preview</span>
              <span className="text-[11px] text-slate-400">OpenStreetMap</span>
            </div>
            <div className="h-52">
              <LiveTrackingMap
                stores={order.storeInfo ? [order.storeInfo] : []}
                riders={
                  order.rider && order.rider.location
                    ? [
                        {
                          ...order.rider,
                          availability: order.rider.isAvailable ? "busy" : "unavailable",
                          activeOrders: order.rider.activeOrderCount || 1,
                        },
                      ]
                    : []
                }
                activeOrders={[order]}
                compact
              />
            </div>
          </div>
        )}

        {/* Status History */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-3.5">
            Audit History
          </h3>
          <OrderHistoryList history={order.statusHistory} />
        </div>
      </div>
    </SlideOver>
  );
}
