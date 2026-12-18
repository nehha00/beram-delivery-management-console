import { useCallback, useEffect, useMemo, useState } from "react";
import { Radio, RefreshCw, Bike, MapPin, Phone, Package, Search } from "lucide-react";
import { trackingApi, getApiError } from "../../services/api";
import { usePolling } from "../../hooks/usePolling";
import { Card } from "../../components/ui/Card";
import { RiderStatusBadge, OrderStatusBadge } from "../../components/ui/Badge";
import { LoadingState, ErrorState } from "../../components/ui/LoadingState";
import { LiveTrackingMap } from "../../components/map/LiveTrackingMap";
import {
  formatCoords,
  formatDistance,
  formatTimeOnly,
  haversineKm,
  initialsOf,
} from "../../utils/format";

export default function LiveMapPage({ refreshKey, onSelectOrder }) {
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRiderId, setSelectedRiderId] = useState(null);
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [search, setSearch] = useState("");

  const loadSnapshot = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await trackingApi.snapshot();
      setSnapshot(res.data.data);
      setError("");
    } catch (err) {
      if (!snapshot) setError(getApiError(err, "Failed to load live tracking data"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadSnapshot(true);
  }, [loadSnapshot, refreshKey]);

  // Poll every 3 seconds to match backend movement simulation cadence
  usePolling(() => loadSnapshot(true), 3000, true);

  const riders = snapshot?.riders || [];
  const filteredRiders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return riders.filter((r) => {
      if (availabilityFilter !== "all" && r.availability !== availabilityFilter) return false;
      if (q && !r.name?.toLowerCase().includes(q) && !r.phone?.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [riders, availabilityFilter, search]);

  const selectedRider = useMemo(
    () => riders.find((r) => String(r._id) === String(selectedRiderId)) || null,
    [riders, selectedRiderId]
  );

  if (loading) return <LoadingState label="Connecting to live GPS feed…" />;
  if (error || !snapshot) {
    return <ErrorState message={error} onRetry={() => loadSnapshot(false)} />;
  }

  const sim = snapshot.simulation || {};
  const counts = {
    all: riders.length,
    busy: riders.filter((r) => r.availability === "busy").length,
    available: riders.filter((r) => r.availability === "available").length,
    unavailable: riders.filter((r) => r.availability === "unavailable").length,
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Live Simulation Strip */}
      <Card className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className="inline-flex items-center gap-2 font-semibold text-teal-700">
            <Radio className={`w-4 h-4 ${sim.running ? "animate-pulse" : "text-slate-400"}`} />
            {sim.running ? "Backend Simulation Running" : "Simulation Idle"}
          </span>
          <span className="text-slate-500 tabular-nums">
            Tick <strong className="text-slate-900">#{sim.ticks ?? 0}</strong>
          </span>
          <span className="text-slate-500 tabular-nums">
            Active deliveries:{" "}
            <strong className="text-slate-900">{snapshot.activeOrders?.length || 0}</strong>
          </span>
          <span className="hidden md:inline text-slate-500 tabular-nums">
            Speed: <strong className="text-slate-900">{sim.speedKmh || 55} km/h</strong> • Every{" "}
            <strong className="text-slate-900">{(sim.intervalMs || 3000) / 1000}s</strong>
          </span>
          <span className="hidden lg:inline text-slate-400 tabular-nums">
            Updated {formatTimeOnly(snapshot.updatedAt)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => loadSnapshot(false)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#1e3a8a]" : ""}`} />
          Sync Now
        </button>
      </Card>

      {/* Split Map + Rider Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <Card className="xl:col-span-8 overflow-hidden h-[500px] sm:h-[600px] xl:h-[680px]">
          <LiveTrackingMap
            stores={snapshot.stores || []}
            riders={riders}
            activeOrders={snapshot.activeOrders || []}
            selectedRiderId={selectedRiderId}
            onSelectRider={(rider) => setSelectedRiderId(rider._id)}
            onSelectOrder={onSelectOrder}
          />
        </Card>

        <Card className="xl:col-span-4 flex flex-col max-h-[680px] overflow-hidden">
          {/* Header & Filters */}
          <div className="p-4 border-b border-slate-100 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Bike className="w-4 h-4 text-[#1e3a8a]" />
                Fleet Tracker
              </h3>
              {selectedRiderId && (
                <button
                  type="button"
                  onClick={() => setSelectedRiderId(null)}
                  className="text-[11px] font-semibold text-[#1e3a8a] hover:underline cursor-pointer"
                >
                  Clear focus
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter riders…"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
              />
            </div>

            <div className="grid grid-cols-4 gap-1">
              {[
                { key: "all", label: "All" },
                { key: "busy", label: "Active" },
                { key: "available", label: "Free" },
                { key: "unavailable", label: "Off" },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setAvailabilityFilter(item.key)}
                  className={`py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer tabular-nums ${
                    availabilityFilter === item.key
                      ? "bg-[#1e3a8a] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {item.label} ({counts[item.key]})
                </button>
              ))}
            </div>
          </div>

          {/* Selected Rider Detail Banner */}
          {selectedRider && (
            <div className="p-4 bg-blue-50/70 border-b border-blue-100 space-y-2.5 shrink-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#1e3a8a] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {initialsOf(selectedRider.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {selectedRider.name}
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1 tabular-nums">
                      <Phone className="w-3 h-3" />
                      {selectedRider.phone || "No phone"}
                    </p>
                  </div>
                </div>
                <RiderStatusBadge availability={selectedRider.availability} size="xs" />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-teal-600" />
                  {formatCoords(selectedRider.location)}
                </span>
                <span className="font-semibold text-slate-800">
                  Load: {selectedRider.activeOrders}/2
                </span>
              </div>

              {(selectedRider.activeOrdersList || []).length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Assigned Active Orders
                  </p>
                  {selectedRider.activeOrdersList.map((ord) => {
                    const target =
                      ord.status === "rider_assigned"
                        ? ord.storeInfo?.location
                        : ord.customerLocation;
                    const dist = haversineKm(selectedRider.location, target);
                    return (
                      <button
                        key={ord._id}
                        type="button"
                        onClick={() => onSelectOrder?.(ord)}
                        className="w-full text-left bg-white border border-blue-200/70 rounded-xl p-2.5 hover:border-[#1e3a8a] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1e3a8a] tabular-nums">
                            {ord.orderNumber || `#${String(ord._id).slice(-6)}`}
                          </span>
                          <OrderStatusBadge status={ord.status} size="xs" />
                        </div>
                        <p className="text-xs font-medium text-slate-800 mt-1 truncate">
                          {ord.customerName} • {ord.store}
                        </p>
                        <p className="text-[11px] text-teal-700 font-medium mt-0.5 tabular-nums">
                          {ord.status === "rider_assigned"
                            ? `Heading to store (${formatDistance(dist)})`
                            : `Heading to customer (${formatDistance(dist)})`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 italic flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" /> No active orders assigned.
                </p>
              )}
            </div>
          )}

          {/* Rider List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredRiders.map((rider) => {
              const selected = String(rider._id) === String(selectedRiderId);
              const load = rider.activeOrders ?? 0;
              return (
                <button
                  key={rider._id}
                  type="button"
                  onClick={() => setSelectedRiderId(rider._id)}
                  className={`w-full px-4 py-3 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    selected ? "bg-blue-50/80" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        rider.availability === "busy"
                          ? "bg-indigo-700"
                          : rider.availability === "available"
                          ? "bg-emerald-600"
                          : "bg-slate-400"
                      }`}
                    >
                      {initialsOf(rider.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{rider.name}</p>
                      <p className="text-[10.5px] text-slate-500 truncate tabular-nums">
                        {formatCoords(rider.location)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`text-[10.5px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                        load >= 2
                          ? "bg-indigo-100 text-indigo-800"
                          : load === 1
                          ? "bg-teal-50 text-teal-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {load}/2
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {rider.completedDeliveries} done
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
