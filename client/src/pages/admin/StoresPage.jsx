import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Store as StoreIcon,
  MapPin,
  Edit3,
  Power,
  ArrowUpRight,
  Package,
  IndianRupee,
} from "lucide-react";
import { storesApi, getApiError } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { LoadingState, ErrorState } from "../../components/ui/LoadingState";
import { EmptyState } from "../../components/ui/EmptyState";
import { CoordinatePickerMap } from "../../components/map/CoordinatePickerMap";
import { formatCoords, formatCurrency } from "../../utils/format";

function StoreFormModal({ open, onClose, initialStore, onSaved }) {
  const isEdit = Boolean(initialStore);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("21.1498");
  const [lng, setLng] = useState("79.0806");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    if (initialStore) {
      setName(initialStore.name || "");
      setAddress(initialStore.address || "");
      setLat(initialStore.location?.lat?.toFixed(6) || "21.1498");
      setLng(initialStore.location?.lng?.toFixed(6) || "79.0806");
      setIsActive(Boolean(initialStore.isActive));
    } else {
      setName("");
      setAddress("");
      setLat("21.1458");
      setLng("79.0882");
      setIsActive(true);
    }
    setError("");
  }, [open, initialStore]);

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
      const payload = {
        name: name.trim(),
        address: address.trim(),
        location: { lat: parsedLat, lng: parsedLng },
        isActive,
      };
      if (isEdit) {
        await storesApi.update(initialStore._id, payload);
        toast.success(`${name.trim()} updated`);
      } else {
        await storesApi.create(payload);
        toast.success(`${name.trim()} added to store network`);
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(getApiError(err, "Failed to save store"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={isEdit ? `Edit ${initialStore.name}` : "Add New Store"}
      subtitle="Riders use store coordinates to compute Haversine pickup distance."
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={saving}>
            {isEdit ? "Save Changes" : "Create Store"}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Store Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Laxmi Nagar Fresh Hub"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Laxmi Nagar Square, Nagpur, Maharashtra"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Pickup Coordinates (Click map to pin)
          </label>
          <div className="h-44 rounded-xl overflow-hidden border border-slate-200 mb-2.5">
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
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-[#1e3a8a] focus:ring-blue-600"
          />
          <span className="text-xs font-medium text-slate-700">Store is active & accepting orders</span>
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

export default function StoresPage() {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const navigate = useNavigate();
  const toast = useToast();

  const loadStores = useCallback(async () => {
    try {
      const res = await storesApi.list();
      setStores(res.data.data || []);
      setError("");
    } catch (err) {
      if (!stores.length) setError(getApiError(err, "Failed to load stores"));
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  const handleToggleActive = async (store) => {
    setTogglingId(store._id);
    try {
      await storesApi.update(store._id, { isActive: !store.isActive });
      toast.success(`${store.name} marked ${!store.isActive ? "active" : "inactive"}`);
      await loadStores();
    } catch (err) {
      toast.error(getApiError(err, "Could not update store"));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">
            Showing <strong className="text-slate-800">{stores.length}</strong> fulfillment stores
            across Nagpur, India.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingStore(null);
            setModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4" />
          Add Store
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Loading stores…" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadStores} />
      ) : stores.length === 0 ? (
        <Card>
          <EmptyState
            icon={StoreIcon}
            title="No stores yet"
            description="Create a fulfillment store so orders can be placed and dispatched."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {stores.map((store) => (
            <Card
              key={store._id}
              className="p-5 flex flex-col gap-4 hover:border-blue-200 hover:shadow-md hover:shadow-slate-900/5 transition-all"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-[#1e3a8a] flex items-center justify-center shrink-0">
                    <StoreIcon className="w-5 h-5" strokeWidth={1.8} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">{store.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug line-clamp-2">
                      {store.address}
                    </p>
                  </div>
                </div>
                <Badge tone={store.isActive ? "emerald" : "slate"}>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      store.isActive ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                  {store.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 border border-slate-100 py-2 px-1">
                  <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wide flex items-center justify-center gap-1">
                    <Package className="w-3 h-3" /> Orders
                  </p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                    {store.totalOrders || 0}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-100 py-2 px-1">
                  <p className="text-[10px] font-medium text-amber-700 uppercase tracking-wide">
                    Active
                  </p>
                  <p className="text-sm font-bold text-amber-800 tabular-nums mt-0.5">
                    {store.activeOrders || 0}
                  </p>
                </div>
                <div className="rounded-xl bg-teal-50/70 border border-teal-100 py-2 px-1">
                  <p className="text-[10px] font-medium text-teal-700 uppercase tracking-wide flex items-center justify-center gap-0.5">
                    <IndianRupee className="w-2.5 h-2.5" /> Rev
                  </p>
                  <p className="text-sm font-bold text-teal-800 tabular-nums mt-0.5">
                    {formatCurrency(store.revenue || 0).replace("₹", "")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                {formatCoords(store.location)}
              </div>

              <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => navigate(`/admin/orders?store=${encodeURIComponent(store.name)}`)}
                >
                  View orders
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => {
                      setEditingStore(store);
                      setModalOpen(true);
                    }}
                  >
                    <Edit3 className="w-3 h-3" />
                    Edit
                  </Button>
                  <Button
                    size="xs"
                    variant={store.isActive ? "dangerOutline" : "teal"}
                    loading={togglingId === store._id}
                    onClick={() => handleToggleActive(store)}
                  >
                    <Power className="w-3 h-3" />
                    {store.isActive ? "Pause" : "Activate"}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <StoreFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialStore={editingStore}
        onSaved={loadStores}
      />
    </div>
  );
}
