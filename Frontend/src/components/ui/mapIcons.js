import L from 'leaflet';

// The bundled Leaflet marker images never resolve under the bundler, so the
// markers are plain HTML nodes instead.
export const campusIcon = L.divIcon({
  className: 'map-dot',
  html: '<span class="map-dot__pin map-dot__pin--campus"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

export const pickupIcon = L.divIcon({
  className: 'map-dot',
  html: '<span class="map-dot__pin map-dot__pin--pickup"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

export const destinationIcon = L.divIcon({
  className: 'map-dot',
  html: '<span class="map-dot__pin map-dot__pin--destination"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

export const userIcon = L.divIcon({
  className: 'map-dot',
  html: '<span class="map-dot__pin map-dot__pin--me"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});
