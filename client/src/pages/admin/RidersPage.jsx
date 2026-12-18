import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  Edit3,
  Power,
  Bike,
  CheckCircle2,
  AlertTriangle,
  Eye,
} from "lucide-react";
import { ridersApi, getApiError } from "../../services/api";
import { usePolling } from "../../hooks/usePolling";
import { useToast } from "../../context/ToastContext";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { RiderStatusBadge, OrderStatusBadge } from "../../components/ui/Badge";
import { LoadingState, ErrorState } from "../../components/ui/LoadingState";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { SlideOver } from "../../components/ui/SlideOver";
import { CoordinatePickerMap } from "../../components/map/CoordinatePickerMap";
import { formatCoords, formatCurrency, formatDateTime, initialsOf } from "../../utils/format";

function RiderFormModal({ open, onClose, initialRider, onSaved }) {
  const isEdit = Boolean(initialRider);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [lat, setLat] = useState("21.1458");
  const [lng, setLng] = useState("79.0882");
  const [isAvailable, setIsAvailable] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    if (initialRider) {
      setName(initialRider.name || "");
      setEmail(initialRider.email || "");
      setPassword("");
      setPhone(initialRider.phone || "");
      setLat(initialRider.location?.lat?.toFixed(6) || "21.1458");
      setLng(initialRider.location?.lng?.toFixed(6) || "79.0882");
      setIsAvailable(Boolean(initialRider.isAvailable));
    } else {
      setName("");
      setEmail("");
      setPassword("");
      setPhone("");
      setLat("21.1458");
      setLng("79.0882");
      setIsAvailable(true);
    }
    setError("");
  }, [open, initialRider]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      return setError("Valid latitude and longitude are required.");
    }

    setSaving(true);
    try {
      if (isEdit) {
        await ridersApi.update(initialRider._id, {
          name: name.trim(),
          phone: phone.trim(),
          isAvailable,
          location: { lat: parsedLat, lng: parsedLng },
        });
        toast.success(`${name.trim()} updated`);
      } else {
        await ridersApi.create({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
          isAvailable,
          location: { lat: parsedLat, lng: parsedLng },
        });
        toast.success(`Rider ${name.trim()} added to fleet`);
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(getApiError(err, "Failed to save rider"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={isEdit ? `Edit ${initialRider.name}` : "Add New Rider"}
      subtitle={
        isEdit
          ? "Update contact details, starting coordinates, or availability."
          : "Creates a new rider login account and places them on the Nagpur map."
      }
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={saving}>
            {isEdit ? "Save Changes" : "Add Rider"}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Siddharth Kale"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876501011"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
            />
          </div>
        </div>

        {!isEdit && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rider11@beram.com"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password (min 6)
              </label>
              <input
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Rider@123"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
                required
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Rider Location (Click map to adjust)
          </label>
          <div className="h-40 rounded-xl overflow-hidden border border-slate-200 mb-2.5">
            <CoordinatePickerMap
              lat={Number(lat)}
              lng={Number(lng)}
              onChange={(pt) => {
                setLat(pt.lat.toFixed(6));
                setLng(pt.lng.toFixed(6));
              }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="any"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="Latitude"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
              required
            />
            <input
              type="number"
              step="any"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder="Longitude"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
              required
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isAvailable}
            onChange={(e) => setIsAvailable(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-[#1e3a8a] focus:ring-blue-600"
          />
          <span className="text-xs font-medium text-slate-700">
            Mark rider as available for automatic order assignment
          </span>
        </label>

        {error && (
          <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export default function RidersPage({ onSelectOrder }) {
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRider, setEditingRider] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const [detailRider, setDetailRider] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const toast = useToast();

  const loadRiders = useCallback(async () => {
    try {
      const res = await ridersApi.list();
      setRiders(res.data.data || []);
      setError("");
    } catch (err) {
      if (!riders.length) setError(getApiError(err, "Failed to load riders"));
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadRiders();
  }, [loadRiders]);

  usePolling(loadRiders, 5000, true);

  const openDetail = async (rider) => {
    setDetailRider({ ...rider, orders: rider.activeOrdersList || [] });
    setDetailLoading(true);
    try {
      const res = await ridersApi.getOne(rider._id);
      setDetailRider(res.data.data);
    } catch (err) {
      toast.error(getApiError(err, "Could not load rider history"));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleAvailability = async (rider) => {
    setTogglingId(rider._id);
    try {
      const res = await ridersApi.toggleAvailability(rider._id, !rider.isAvailable);
      toast.success(res.data.message);
      await loadRiders();
    } catch (err) {
      toast.error(getApiError(err, "Could not update rider availability"));
    } finally {
      setTogglingId(null);
    }
  };

  const filtered = riders.filter((r) => {
    if (filter !== "all" && r.availability !== filter) return false;
    const q = search.trim().toLowerCase();
    if (
      q &&
      !r.name?.toLowerCase().includes(q) &&
      !r.email?.toLowerCase().includes(q) &&
      !r.phone?.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const counts = {
    all: riders.length,
    available: riders.filter((r) => r.availability === "available").length,
    busy: riders.filter((r) => r.availability === "busy").length,
    unavailable: riders.filter((r) => r.availability === "unavailable").length,
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "all", label: `All Riders (${counts.all})` },
            { key: "available", label: `Available (${counts.available})` },
            { key: "busy", label: `On Delivery (${counts.busy})` },
            { key: "unavailable", label: `Unavailable (${counts.unavailable})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                filter === tab.key
                  ? "bg-[#1e3a8a] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search riders…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
            />
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingRider(null);
              setModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Add Rider
          </Button>
        </div>
      </Card>

      {loading ? (
        <LoadingState label="Loading fleet…" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadRiders} />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bike}
            title="No riders found"
            description="Adjust your filter or add a new delivery rider to the Nagpur fleet."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((rider) => {
            const load = rider.activeOrders ?? 0;
            const pct = Math.min(100, (load / 2) * 100);
            return (
              <Card
                key={rider._id}
                className="p-5 flex flex-col gap-4 hover:border-blue-200 hover:shadow-md hover:shadow-slate-900/5 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl text-white text-sm font-bold flex items-center justify-center shrink-0 shadow-xs ${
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
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {rider.name}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 truncate mt-0.5">
                        <Mail className="w-3 h-3 shrink-0" />
                        {rider.email}
                      </p>
                    </div>
                  </div>
                  <RiderStatusBadge availability={rider.availability} size="xs" />
                </div>

                {/* Capacity Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-500">Active order capacity</span>
                    <span
                      className={`font-bold tabular-nums ${
                        load >= 2 ? "text-indigo-700" : "text-slate-900"
                      }`}
                    >
                      {load} / 2
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        load >= 2
                          ? "bg-indigo-700"
                          : load === 1
                          ? "bg-teal-600"
                          : "bg-emerald-400/50"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Phone className="w-3 h-3" /> Phone
                    </span>
                    <p className="font-semibold text-slate-800 mt-0.5 tabular-nums truncate">
                      {rider.phone || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Completed
                    </span>
                    <p className="font-semibold text-slate-800 mt-0.5 tabular-nums">
                      {rider.completedDeliveries} orders
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                  <span className="flex items-center gap-1.5 truncate">
                    {rider.hasLocation ? (
                      <>
                        <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        {formatCoords(rider.location)}
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        Missing coordinates
                      </>
                    )}
                  </span>
                </div>

                {/* Assigned active orders preview */}
                {(rider.activeOrdersList || []).length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Assigned Now
                      </p>
                      {rider.activeOrdersList.length > 2 && (
                        <button
                          type="button"
                          onClick={() => openDetail(rider)}
                          className="text-[10px] font-semibold text-[#1e3a8a] hover:underline cursor-pointer"
                        >
                          +{rider.activeOrdersList.length - 2} more
                        </button>
                      )}
                    </div>
                    {rider.activeOrdersList.slice(0, 2).map((ord) => (
                      <button
                        key={ord._id}
                        type="button"
                        onClick={() => onSelectOrder?.(ord)}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-indigo-50/60 hover:bg-indigo-100/70 border border-indigo-100 text-left transition-colors cursor-pointer"
                      >
                        <span className="text-[11px] font-semibold text-indigo-800 truncate tabular-nums">
                          {ord.orderNumber || `#${String(ord._id).slice(-6)}`} • {ord.customerName}
                        </span>
                        <OrderStatusBadge status={ord.status} size="xs" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => openDetail(rider)}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Orders
                  </Button>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => {
                        setEditingRider(rider);
                        setModalOpen(true);
                      }}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="xs"
                      variant={rider.isAvailable ? "dangerOutline" : "teal"}
                      loading={togglingId === rider._id}
                      onClick={() => handleToggleAvailability(rider)}
                    >
                      <Power className="w-3 h-3" />
                      {rider.isAvailable ? "Set Off" : "Set On"}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <RiderFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialRider={editingRider}
        onSaved={loadRiders}
      />

      {/* Rider Detail SlideOver */}
      <SlideOver
        open={Boolean(detailRider)}
        onClose={() => setDetailRider(null)}
        title={detailRider?.name || "Rider"}
        subtitle={detailRider?.email}
        headerExtra={
          detailRider && <RiderStatusBadge availability={detailRider.availability} size="xs" />
        }
      >
        {detailRider && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
                <p className="text-[11px] text-slate-500">Active</p>
                <p className="text-lg font-bold text-[#1e3a8a] tabular-nums mt-0.5">
                  {detailRider.activeOrders}/2
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
                <p className="text-[11px] text-slate-500">Completed</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                  {detailRider.completedDeliveries}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
                <p className="text-[11px] text-slate-500">Phone</p>
                <p className="text-xs font-semibold text-slate-800 tabular-nums mt-1.5 truncate">
                  {detailRider.phone || "—"}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <h4 className="text-xs font-semibold text-slate-900">
                  Recent & Assigned Orders ({detailRider.orders?.length || 0})
                </h4>
              </div>
              {detailLoading ? (
                <LoadingState label="Loading orders…" className="py-10" />
              ) : (detailRider.orders || []).length === 0 ? (
                <EmptyState icon={Bike} title="No orders yet" description="Orders assigned to this rider will appear here." />
              ) : (
                <div className="divide-y divide-slate-100">
                  {detailRider.orders.map((ord) => (
                    <button
                      key={ord._id}
                      type="button"
                      onClick={() => onSelectOrder?.(ord)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#1e3a8a] tabular-nums">
                            {ord.orderNumber || `#${String(ord._id).slice(-6)}`}
                          </span>
                          <span className="text-xs font-medium text-slate-800 truncate">
                            {ord.customerName}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {ord.store} • {formatDateTime(ord.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <OrderStatusBadge status={ord.status} size="xs" />
                        <span className="text-[11px] font-semibold text-slate-700 tabular-nums">
                          {formatCurrency(ord.amount)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOver>
    </div>
  );
}
