import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { NAGPUR_CENTER } from "../../utils/format";

const pinIcon = L.divIcon({
  className: "beram-marker",
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#e11d48;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(225,29,72,0.45);display:flex;align-items:center;justify-content:center;">
    <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
  </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function ClickHandler({ onChange }) {
  useMapEvents({
    click(e) {
      onChange?.({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

function Recenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.panTo([lat, lng], { animate: true, duration: 0.4 });
    }
  }, [lat, lng, map]);
  return null;
}

export function CoordinatePickerMap({ lat, lng, onChange }) {
  const valid = Number.isFinite(lat) && Number.isFinite(lng);
  const center = valid ? [lat, lng] : NAGPUR_CENTER;

  return (
    <MapContainer
      center={center}
      zoom={13}
      scrollWheelZoom
      className="w-full h-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onChange={onChange} />
      {valid && <Recenter lat={lat} lng={lng} />}
      {valid && <Marker position={[lat, lng]} icon={pinIcon} />}
    </MapContainer>
  );
}
