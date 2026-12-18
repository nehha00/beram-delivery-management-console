const EARTH_RADIUS_KM = 6371;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Great-circle distance in kilometres between two coordinates.
 * Tie-breaking is intentionally left to the caller.
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;

  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isValidCoordinate(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function moveTowards(from, to, stepKm) {
  const distance = haversineKm(from.lat, from.lng, to.lat, to.lng);

  if (!Number.isFinite(distance) || distance <= stepKm || distance === 0) {
    return { lat: to.lat, lng: to.lng, distance, arrived: true };
  }

  const ratio = stepKm / distance;
  return {
    lat: from.lat + (to.lat - from.lat) * ratio,
    lng: from.lng + (to.lng - from.lng) * ratio,
    distance,
    arrived: false,
  };
}

module.exports = { haversineKm, isValidCoordinate, moveTowards };
