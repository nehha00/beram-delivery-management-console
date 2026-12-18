import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { Maximize2, Layers } from "lucide-react";
import {
  NAGPUR_CENTER,
  ORDER_STATUS_META,
  RIDER_AVAILABILITY_META,
  formatCurrency,
  formatDistance,
  haversineKm,
  initialsOf,
} from "../../utils/format";

function createStoreIcon(isSelected) {
  const size = isSelected ? 34 : 28;
  return L.divIcon({
    className: "beram-marker",
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:10px;
      background:#1e3a8a;border:2.5px solid #ffffff;
      box-shadow:0 4px 12px rgba(30,58,138,0.35);
      display:flex;align-items:center;justify-content:center;
      color:#ffffff;font-size:12px;font-weight:700;
    ">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
        <polyline points="9 22 9 12 15 12 15 22"></polyline>
      </svg>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createCustomerIcon(status) {
  const color = status === "picked_up" ? "#0d9488" : "#e11d48";
  return L.divIcon({
    className: "beram-marker",
    html: `<div style="
      width:18px;height:18px;border-radius:9999px;
      background:${color};border:2.5px solid #ffffff;
      box-shadow:0 3px 10px rgba(15,23,42,0.28);
    "></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function createRiderIcon(rider, isSelected) {
  const meta = RIDER_AVAILABILITY_META[rider.availability] || RIDER_AVAILABILITY_META.unavailable;
  const color = meta.hex;
  const size = isSelected ? 40 : 34;
  const showPulse = rider.availability === "busy";
  const ringColor = isSelected ? "#1e3a8a" : "#ffffff";

  return L.divIcon({
    className: "beram-marker",
    html: `<div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
      ${
        showPulse
          ? `<div class="rider-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.4;"></div>`
          : ""
      }
      <div style="
        position:relative;
        width:${size}px;height:${size}px;border-radius:9999px;
        background:${color};border:3px solid ${ringColor};
        box-shadow:0 4px 14px rgba(15,23,42,0.32);
        display:flex;align-items:center;justify-content:center;
        color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.02em;
      ">${initialsOf(rider.name)}</div>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function MapController({ focusPoint, fitPoints, fitTrigger }) {
  const map = useMap();

  useEffect(() => {
    if (focusPoint && Number.isFinite(focusPoint.lat) && Number.isFinite(focusPoint.lng)) {
      map.flyTo([focusPoint.lat, focusPoint.lng], Math.max(map.getZoom(), 15), {
        duration: 0.65,
      });
    }
  }, [focusPoint, map]);

  useEffect(() => {
    if (!fitPoints.length) return;
    if (fitPoints.length === 1) {
      map.setView(fitPoints[0], 14, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(fitPoints);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: true });
    }
  }, [fitTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

const TILE_LAYERS = {
  light: {
    label: "Clean Light",
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
  },
  osm: {
    label: "OpenStreetMap",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
};

export function LiveTrackingMap({
  stores = [],
  riders = [],
  activeOrders = [],
  selectedRiderId = null,
  onSelectRider,
  onSelectOrder,
  compact = false,
}) {
  const [tileMode, setTileMode] = useState("osm");
  const [fitTrigger, setFitTrigger] = useState(0);

  const selectedRider = useMemo(
    () => riders.find((r) => String(r._id) === String(selectedRiderId)) || null,
    [riders, selectedRiderId]
  );

  const focusPoint = useMemo(() => {
    if (
      selectedRider?.location &&
      Number.isFinite(selectedRider.location.lat) &&
      Number.isFinite(selectedRider.location.lng)
    ) {
      return selectedRider.location;
    }
    return null;
  }, [selectedRider]);

  const allPoints = useMemo(() => {
    const pts = [];
    for (const s of stores) {
      if (Number.isFinite(s.location?.lat) && Number.isFinite(s.location?.lng)) {
        pts.push([s.location.lat, s.location.lng]);
      }
    }
    for (const r of riders) {
      if (Number.isFinite(r.location?.lat) && Number.isFinite(r.location?.lng)) {
        pts.push([r.location.lat, r.location.lng]);
      }
    }
    for (const o of activeOrders) {
      if (Number.isFinite(o.customerLocation?.lat) && Number.isFinite(o.customerLocation?.lng)) {
        pts.push([o.customerLocation.lat, o.customerLocation.lng]);
      }
    }
    return pts;
  }, [stores, riders, activeOrders]);

  useEffect(() => {
    if (compact && allPoints.length > 0) {
      setFitTrigger((n) => n + 1);
    }
  }, [compact, allPoints.length]);

  const activeLayer = TILE_LAYERS[tileMode] || TILE_LAYERS.osm;

  const routeOrders = activeOrders.filter((o) =>
    ["rider_assigned", "picked_up"].includes(o.status)
  );

  return (
    <div className="relative w-full h-full">
      <MapContainer
        center={allPoints[0] || NAGPUR_CENTER}
        zoom={compact ? 13 : 13}
        scrollWheelZoom={!compact}
        className="w-full h-full"
      >
        <TileLayer attribution={activeLayer.attribution} url={activeLayer.url} />
        <MapController
          focusPoint={focusPoint}
          fitPoints={allPoints}
          fitTrigger={fitTrigger}
        />

        {/* Route lines for active assigned/picked up deliveries */}
        {routeOrders.map((order) => {
          const riderLoc = order.rider?.location;
          const storeLoc = order.storeInfo?.location;
          const custLoc = order.customerLocation;
          const highlight =
            !selectedRiderId || String(order.rider?._id || order.rider) === String(selectedRiderId);

          if (!highlight) return null;

          const lines = [];
          if (order.status === "rider_assigned" && riderLoc && storeLoc) {
            lines.push(
              <Polyline
                key={`${order._id}-to-store`}
                positions={[
                  [riderLoc.lat, riderLoc.lng],
                  [storeLoc.lat, storeLoc.lng],
                ]}
                pathOptions={{
                  color: "#4338ca",
                  weight: compact ? 3 : 3.5,
                  dashArray: "6 8",
                  opacity: 0.85,
                }}
              />
            );
          }
          if (order.status === "rider_assigned" && storeLoc && custLoc) {
            lines.push(
              <Polyline
                key={`${order._id}-store-cust`}
                positions={[
                  [storeLoc.lat, storeLoc.lng],
                  [custLoc.lat, custLoc.lng],
                ]}
                pathOptions={{
                  color: "#94a3b8",
                  weight: 2,
                  dashArray: "4 6",
                  opacity: 0.6,
                }}
              />
            );
          }
          if (order.status === "picked_up" && riderLoc && custLoc) {
            lines.push(
              <Polyline
                key={`${order._id}-to-cust`}
                positions={[
                  [riderLoc.lat, riderLoc.lng],
                  [custLoc.lat, custLoc.lng],
                ]}
                pathOptions={{
                  color: "#0d9488",
                  weight: compact ? 3.5 : 4,
                  opacity: 0.9,
                }}
              />
            );
          }
          return lines;
        })}

        {/* Store Markers */}
        {stores.map((store) => {
          if (!Number.isFinite(store.location?.lat) || !Number.isFinite(store.location?.lng)) {
            return null;
          }
          return (
            <Marker
              key={`store-${store._id || store.name}`}
              position={[store.location.lat, store.location.lng]}
              icon={createStoreIcon(false)}
            >
              <Popup>
                <div className="p-3.5">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1e3a8a] text-[10px] font-bold uppercase tracking-wide">
                      Store
                    </span>
                    {store.isActive === false && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{store.name}</p>
                  {store.address && (
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug">{store.address}</p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                    {store.location.lat.toFixed(4)}, {store.location.lng.toFixed(4)}
                  </p>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Customer Markers */}
        {activeOrders.map((order) => {
          const loc = order.customerLocation;
          if (!Number.isFinite(loc?.lat) || !Number.isFinite(loc?.lng)) return null;
          const statusMeta = ORDER_STATUS_META[order.status] || {};
          return (
            <Marker
              key={`cust-${order._id}`}
              position={[loc.lat, loc.lng]}
              icon={createCustomerIcon(order.status)}
            >
              <Popup>
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-bold text-[#1e3a8a] tabular-nums">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${statusMeta.bg} ${statusMeta.text}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{order.customerName}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{order.store}</p>
                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(order.amount)}
                    </span>
                    {onSelectOrder && (
                      <button
                        type="button"
                        onClick={() => onSelectOrder(order)}
                        className="text-[#1e3a8a] font-semibold hover:underline cursor-pointer"
                      >
                        Details
                      </button>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Rider Markers */}
        {riders.map((rider) => {
          if (!Number.isFinite(rider.location?.lat) || !Number.isFinite(rider.location?.lng)) {
            return null;
          }
          const isSelected = String(rider._id) === String(selectedRiderId);
          const meta =
            RIDER_AVAILABILITY_META[rider.availability] || RIDER_AVAILABILITY_META.unavailable;
          const assigned = rider.activeOrdersList || [];
          const primary = assigned[0];
          let targetLabel = "";
          if (primary) {
            const target =
              primary.status === "rider_assigned"
                ? primary.storeInfo?.location
                : primary.customerLocation;
            const dist = haversineKm(rider.location, target);
            if (dist !== null) {
              targetLabel =
                primary.status === "rider_assigned"
                  ? `${formatDistance(dist)} to store`
                  : `${formatDistance(dist)} to customer`;
            }
          }

          return (
            <Marker
              key={`rider-${rider._id}`}
              position={[rider.location.lat, rider.location.lng]}
              icon={createRiderIcon(rider, isSelected)}
              zIndexOffset={isSelected ? 1000 : rider.availability === "busy" ? 600 : 300}
              eventHandlers={{
                click: () => onSelectRider?.(rider),
              }}
            >
              <Popup>
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Rider
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${meta.bg} ${meta.text}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{rider.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Active load: <strong className="text-slate-800">{rider.activeOrders ?? 0}/2</strong>
                  </p>
                  {targetLabel && (
                    <p className="text-[11px] font-medium text-teal-700 mt-1 tabular-nums">
                      {primary.orderNumber} • {targetLabel}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                    {rider.location.lat.toFixed(4)}, {rider.location.lng.toFixed(4)}
                  </p>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Map Floating Controls */}
      {!compact && (
        <div className="absolute top-3 right-3 z-[400] flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setTileMode((m) => (m === "osm" ? "light" : "osm"))}
            title="Switch map style"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200 shadow-md text-xs font-medium text-slate-700 hover:text-[#1e3a8a] hover:border-blue-300 transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            {tileMode === "osm" ? "Light Style" : "OSM Map"}
          </button>
          <button
            type="button"
            onClick={() => setFitTrigger((n) => n + 1)}
            title="Fit all markers"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200 shadow-md text-xs font-medium text-slate-700 hover:text-[#1e3a8a] hover:border-blue-300 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fit Fleet
          </button>
        </div>
      )}

      {/* Map Legend */}
      {!compact && (
        <div className="hidden sm:flex absolute bottom-4 left-4 z-[400] items-center gap-4 px-3.5 py-2 rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200 shadow-md text-[11px] font-medium text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#1e3a8a]" /> Store
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-700" /> On Delivery
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Unavailable
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Customer
          </span>
        </div>
      )}
    </div>
  );
}
