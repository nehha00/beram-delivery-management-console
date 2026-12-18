export const ORDER_FLOW = [
  "placed",
  "accepted",
  "rider_assigned",
  "picked_up",
  "delivered",
];

export const ORDER_STATUS_META = {
  placed: {
    label: "Placed",
    short: "Placed",
    dot: "bg-amber-500",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200/80",
    hex: "#d97706",
    description: "Awaiting admin acceptance",
  },
  accepted: {
    label: "Accepted",
    short: "Accepted",
    dot: "bg-sky-500",
    bg: "bg-sky-50",
    text: "text-sky-700",
    border: "border-sky-200/80",
    hex: "#0284c7",
    description: "Accepted and queued for dispatch",
  },
  rider_assigned: {
    label: "Rider Assigned",
    short: "Assigned",
    dot: "bg-indigo-600",
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    border: "border-indigo-200/80",
    hex: "#4338ca",
    description: "Rider heading to store",
  },
  picked_up: {
    label: "Picked Up",
    short: "In Transit",
    dot: "bg-teal-600",
    bg: "bg-teal-50",
    text: "text-teal-700",
    border: "border-teal-200/80",
    hex: "#0d9488",
    description: "En route to customer",
  },
  delivered: {
    label: "Delivered",
    short: "Delivered",
    dot: "bg-emerald-600",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200/80",
    hex: "#059669",
    description: "Successfully completed",
  },
  cancelled: {
    label: "Cancelled",
    short: "Cancelled",
    dot: "bg-rose-500",
    bg: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-200/80",
    hex: "#e11d48",
    description: "Order cancelled",
  },
};

export const RIDER_AVAILABILITY_META = {
  available: {
    label: "Available",
    dot: "bg-emerald-500",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200/80",
    hex: "#059669",
  },
  busy: {
    label: "On Delivery",
    dot: "bg-indigo-600",
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    border: "border-indigo-200/80",
    hex: "#4338ca",
  },
  unavailable: {
    label: "Unavailable",
    dot: "bg-slate-400",
    bg: "bg-slate-100",
    text: "text-slate-600",
    border: "border-slate-200",
    hex: "#64748b",
  },
};

export const NAGPUR_CENTER = [21.1458, 79.0882];

export const NAGPUR_PRESETS = [
  { label: "Sitabuldi", lat: 21.1466, lng: 79.082 },
  { label: "Dharampeth", lat: 21.1394, lng: 79.0605 },
  { label: "Sadar Bazar", lat: 21.1618, lng: 79.0764 },
  { label: "Civil Lines", lat: 21.1552, lng: 79.0868 },
  { label: "Wardha Road", lat: 21.1142, lng: 79.0836 },
  { label: "Pratap Nagar", lat: 21.1177, lng: 79.0512 },
  { label: "Manish Nagar", lat: 21.0956, lng: 79.0668 },
  { label: "Shankar Nagar", lat: 21.1338, lng: 79.0641 },
  { label: "Ramdaspeth", lat: 21.1355, lng: 79.0785 },
  { label: "Hingna T-Point", lat: 21.1112, lng: 79.0196 },
];

export function formatCurrency(amount) {
  const value = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateTime(dateInput) {
  if (!dateInput) return "—";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTimeOnly(dateInput) {
  if (!dateInput) return "—";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return "—";
  const diffSec = Math.round((Date.now() - new Date(dateInput).getTime()) / 1000);
  if (diffSec < 5) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatCoords(location) {
  if (!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lng))) {
    return "No coordinates";
  }
  return `${Number(location.lat).toFixed(4)}, ${Number(location.lng).toFixed(4)}`;
}

export function haversineKm(from, to) {
  if (
    !from ||
    !to ||
    !Number.isFinite(Number(from.lat)) ||
    !Number.isFinite(Number(from.lng)) ||
    !Number.isFinite(Number(to.lat)) ||
    !Number.isFinite(Number(to.lng))
  ) {
    return null;
  }
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km) {
  if (km === null || km === undefined || !Number.isFinite(km)) return "—";
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2)} km`;
}

export function getAutoCancelRemaining(createdAt, nowMs = Date.now()) {
  const deadline = new Date(createdAt).getTime() + 2 * 60 * 1000;
  const remainingSec = Math.max(0, Math.ceil((deadline - nowMs) / 1000));
  return remainingSec;
}

export function formatCountdown(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function initialsOf(name) {
  if (!name) return "?";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1];
  if (/^\d+$/.test(last)) {
    return `${parts[0][0]}${last}`.slice(0, 3).toUpperCase();
  }
  return `${parts[0][0]}${last[0]}`.toUpperCase();
}
