import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Eye,
  Clock,
  ChevronLeft,
  ChevronRight,
  Package,
} from "lucide-react";
import { ordersApi, storesApi, getApiError } from "../../services/api";
import { usePolling } from "../../hooks/usePolling";
import { useToast } from "../../context/ToastContext";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { OrderStatusBadge } from "../../components/ui/Badge";
import { LoadingState, ErrorState } from "../../components/ui/LoadingState";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import {
  formatCurrency,
  formatDateTime,
  getAutoCancelRemaining,
  formatCountdown,
} from "../../utils/format";

const STATUS_TABS = [
  { key: "", label: "All" },
  { key: "active", label: "Active" },
  { key: "placed", label: "Placed" },
  { key: "accepted", label: "Accepted" },
  { key: "rider_assigned", label: "Assigned" },
  { key: "picked_up", label: "Picked Up" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];

export default function OrdersPage({ refreshKey, onSelectOrder, onOrdersChanged }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [stores, setStores] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [storeFilter, setStoreFilter] = useState(searchParams.get("store") || "");
  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [actionBusy, setActionBusy] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const toast = useToast();

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Update URL params lightly for bookmarkable filters
  useEffect(() => {
    const next = {};
    if (status) next.status = status;
    if (storeFilter) next.store = storeFilter;
    if (search) next.search = search;
    setSearchParams(next, { replace: true });
  }, [status, storeFilter, search, setSearchParams]);

  // Sync live countdown every second for placed orders
  useEffect(() => {
    const hasPlaced = orders.some((o) => o.status === "placed");
    if (!hasPlaced) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [orders]);

  useEffect(() => {
    storesApi
      .list()
      .then((res) => setStores(res.data.data || []))
      .catch(() => {});
  }, []);

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await ordersApi.list({
          page,
          limit: 12,
          ...(status ? { status } : {}),
          ...(storeFilter ? { store: storeFilter } : {}),
          ...(search ? { search } : {}),
          sort,
        });
        setOrders(res.data.data || []);
        setPagination(res.data.pagination || { page: 1, limit: 12, total: 0, pages: 1 });
        setError("");
      } catch (err) {
        if (!orders.length) setError(getApiError(err, "Failed to load orders"));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, status, storeFilter, search, sort] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    fetchOrders(false);
  }, [fetchOrders, refreshKey]);

  usePolling(() => fetchOrders(true), 5000, true);

  const handleAccept = async (order, e) => {
    e?.stopPropagation();
    setActionBusy(`${order._id}-accept`);
    try {
      const res = await ordersApi.accept(order._id);
      toast.success(res.data.message || "Order accepted and rider assigned");
      await fetchOrders(true);
      onOrdersChanged?.();
    } catch (err) {
      toast.error(getApiError(err, "Could not accept order"));
    } finally {
      setActionBusy(null);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setActionBusy(`${cancelTarget._id}-cancel`);
    try {
      await ordersApi.cancel(cancelTarget._id);
      toast.success(`${cancelTarget.orderNumber || "Order"} cancelled`);
      setCancelTarget(null);
      await fetchOrders(true);
      onOrdersChanged?.();
    } catch (err) {
      toast.error(getApiError(err, "Could not cancel order"));
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Filter Controls */}
      <Card className="p-4 space-y-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = status === tab.key;
            return (
              <button
                key={tab.key || "all"}
                type="button"
                onClick={() => {
                  setStatus(tab.key);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-[#1e3a8a] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search order #, customer, or store…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={storeFilter}
              onChange={(e) => {
                setStoreFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
            >
              <option value="">All Stores</option>
              {stores.map((s) => (
                <option key={s._id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="amount_desc">Highest amount</option>
              <option value="amount_asc">Lowest amount</option>
            </select>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => fetchOrders(false)}
              disabled={refreshing}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Table Card */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading orders…" />
        ) : error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={() => fetchOrders(false)} />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No matching orders"
            description="Try adjusting your search or status filter, or create a new order."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Store</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Rider</th>
                    <th className="py-3 px-4">Created</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {orders.map((order) => {
                    const isPlaced = order.status === "placed";
                    const canCancel = ["placed", "accepted", "rider_assigned"].includes(order.status);
                    const remaining = isPlaced
                      ? getAutoCancelRemaining(order.createdAt, nowMs)
                      : null;

                    return (
                      <tr
                        key={order._id}
                        onClick={() => onSelectOrder?.(order)}
                        className="hover:bg-blue-50/30 transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="text-xs font-bold text-[#1e3a8a] tabular-nums">
                            {order.orderNumber || order._id.slice(-6)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-xs font-semibold text-slate-900">
                            {order.customerName}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-xs text-slate-600 whitespace-nowrap">{order.store}</p>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span className="text-xs font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(order.amount)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <OrderStatusBadge status={order.status} size="xs" />
                            {isPlaced && remaining !== null && (
                              <span
                                title="Auto-cancel countdown"
                                className={`inline-flex items-center gap-1 text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                                  remaining <= 30
                                    ? "bg-rose-100 text-rose-700"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                <Clock className="w-2.5 h-2.5" />
                                {formatCountdown(remaining)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {order.rider ? (
                            <span className="text-xs font-medium text-slate-800">
                              {order.rider.name}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {formatDateTime(order.createdAt)}
                          </span>
                        </td>
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            {isPlaced && (
                              <Button
                                size="xs"
                                variant="primary"
                                loading={actionBusy === `${order._id}-accept`}
                                onClick={(e) => handleAccept(order, e)}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Accept
                              </Button>
                            )}
                            {canCancel && (
                              <Button
                                size="xs"
                                variant="dangerOutline"
                                loading={actionBusy === `${order._id}-cancel`}
                                onClick={() => setCancelTarget(order)}
                              >
                                <XCircle className="w-3 h-3" />
                                Cancel
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectOrder?.(order)}
                              title="View details"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#1e3a8a] hover:bg-blue-50 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-500 tabular-nums">
                Showing{" "}
                <strong className="text-slate-800">
                  {(pagination.page - 1) * pagination.limit + 1}–
                  {Math.min(pagination.page * pagination.limit, pagination.total)}
                </strong>{" "}
                of <strong className="text-slate-800">{pagination.total}</strong> orders
              </p>

              <div className="flex items-center gap-2">
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </Button>
                <span className="text-xs font-medium text-slate-600 tabular-nums px-2">
                  Page {pagination.page} / {pagination.pages}
                </span>
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        loading={Boolean(cancelTarget && actionBusy === `${cancelTarget._id}-cancel`)}
        title={`Cancel ${cancelTarget?.orderNumber || "order"}?`}
        message={
          cancelTarget?.rider
            ? `This will cancel the order for ${cancelTarget.customerName}, stop delivery simulation, and free up ${cancelTarget.rider.name}'s active order slot.`
            : `This will permanently cancel the order for ${cancelTarget?.customerName}. Cancelled orders cannot be reopened.`
        }
        confirmLabel="Cancel Order"
      />
    </div>
  );
}
