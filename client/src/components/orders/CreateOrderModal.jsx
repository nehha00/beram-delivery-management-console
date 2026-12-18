import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { CoordinatePickerMap } from "../map/CoordinatePickerMap";
import { NAGPUR_PRESETS } from "../../utils/format";

export function CreateOrderModal({ open, onClose, stores = [], onSubmit, loading }) {
  const [store, setStore] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [amount, setAmount] = useState("349");
  const [lat, setLat] = useState("21.1394");
  const [lng, setLng] = useState("79.0605");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      const activeStores = stores.filter((s) => s.isActive);
      if (activeStores.length && !store) {
        setStore(activeStores[0].name);
      }
      setError("");
    }
  }, [open, stores, store]);

  const handlePreset = (preset) => {
    setLat(preset.lat.toFixed(6));
    setLng(preset.lng.toFixed(6));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const parsedAmount = Number(amount);
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);

    if (!store) return setError("Please select a fulfillment store.");
    if (customerName.trim().length < 2) return setError("Customer name must be at least 2 characters.");
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return setError("Order amount must be greater than ₹0.");
    }
    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      return setError("Enter valid latitude (-90 to 90) and longitude (-180 to 180).");
    }

    const ok = await onSubmit({
      store,
      customerName: customerName.trim(),
      amount: parsedAmount,
      customerLocation: { lat: parsedLat, lng: parsedLng },
    });

    if (ok) {
      setCustomerName("");
      setAmount("349");
      onClose();
    }
  };

  const activeStores = stores.filter((s) => s.isActive);

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title="Create New Order"
      subtitle="Orders start in Placed status and auto-cancel if not accepted within 2 minutes."
      maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={loading}>
            Create Order
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Fulfillment Store
            </label>
            <select
              value={store}
              onChange={(e) => setStore(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
              required
            >
              {activeStores.length === 0 && <option value="">No active stores</option>}
              {activeStores.map((s) => (
                <option key={s._id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Customer Name
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Tanvi Kulkarni"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Order Amount (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
              required
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-500" />
              Customer Delivery Location (Nagpur)
            </label>
            <span className="text-[11px] text-slate-400">Click map or pick area</span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {NAGPUR_PRESETS.slice(0, 6).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePreset(preset)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 hover:bg-blue-50 hover:text-[#1e3a8a] text-slate-600 transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="h-44 rounded-xl overflow-hidden border border-slate-200 mb-3">
            <CoordinatePickerMap
              lat={Number(lat)}
              lng={Number(lng)}
              onChange={(next) => {
                setLat(next.lat.toFixed(6));
                setLng(next.lng.toFixed(6));
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-[#1e3a8a]"
                required
              />
            </div>
          </div>
        </div>

        {error && (
          <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
