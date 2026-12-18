const coordinates = (point) => {
  const lat = Number(point?.lat);
  const lng = Number(point?.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return `${lat}%2C${lng}`;
};

/**
 * Opens the pinned spot in Google Maps.
 */
export const googleMapsUrl = (point) => {
  const query = coordinates(point);

  return query ? `https://www.google.com/maps/search/?api=1&query=${query}` : null;
};

/**
 * Walking directions to the pinned spot, starting from the helper's position
 * when the browser already knows where they are.
 */
export const googleMapsDirectionsUrl = (from, to) => {
  const destination = coordinates(to);

  if (!destination) return null;

  const origin = coordinates(from);
  const originPart = origin ? `&origin=${origin}` : '';

  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=walking${originPart}`;
};
