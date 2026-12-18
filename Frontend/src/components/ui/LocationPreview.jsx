import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import { campusIcon, destinationIcon, pickupIcon, userIcon } from './mapIcons';

const DEFAULT_ZOOM = 17;

function coordinate(value) {
  if (value === null || value === undefined) return null;

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

function toPair(value) {
  if (!value) return null;

  const pair = [coordinate(value.lat), coordinate(value.lng)];

  return pair.every((part) => part !== null) ? pair : null;
}

const rounded = (latLng) => ({
  lat: Number(latLng.lat.toFixed(6)),
  lng: Number(latLng.lng.toFixed(6)),
});

export default function LocationPreview({
  location,
  pickup,
  destination,
  userPosition,
  note,
  height = 220,
  editable = false,
  onMove,
}) {
  const pickupPoint = toPair(pickup);
  const campusPoint = location ? toPair({ lat: location.latitude, lng: location.longitude }) : null;
  const destinationPoint = toPair(destination);
  const userPoint = toPair(userPosition);
  const userAccuracy = Number(userPosition?.accuracy);

  if (!pickupPoint && !campusPoint && !destinationPoint && !userPoint) return null;

  const dragHandlers = (kind) =>
    editable
      ? {
          dragend: (event) => {
            const moved = event.target?.getLatLng?.();
            if (moved) onMove?.(kind, rounded(moved));
          },
        }
      : undefined;

  return (
    <div className="map-preview" style={{ height }}>
      <MapContainer
        center={pickupPoint ?? destinationPoint ?? userPoint ?? campusPoint}
        zoom={DEFAULT_ZOOM}
        scrollWheelZoom={editable}
        dragging={editable}
        zoomControl={editable}
        doubleClickZoom={editable}
        className="map-preview__map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {campusPoint ? (
          <Marker position={campusPoint} icon={campusIcon}>
            <Popup>{location.name}</Popup>
          </Marker>
        ) : null}

        {pickupPoint && destinationPoint ? (
          <Polyline
            positions={[pickupPoint, destinationPoint]}
            pathOptions={{ color: '#c70a29', weight: 2, dashArray: '6 8', opacity: 0.7 }}
          />
        ) : null}

        {pickupPoint ? (
          <Marker
            position={pickupPoint}
            icon={pickupIcon}
            draggable={editable}
            eventHandlers={dragHandlers('pickup')}
          >
            <Popup>{note || 'Pickup point'}</Popup>
          </Marker>
        ) : null}

        {destinationPoint ? (
          <Marker
            position={destinationPoint}
            icon={destinationIcon}
            draggable={editable}
            eventHandlers={dragHandlers('destination')}
          >
            <Popup>Destination point</Popup>
          </Marker>
        ) : null}

        {userPoint ? (
          <>
            {Number.isFinite(userAccuracy) && userAccuracy > 0 ? (
              <Circle
                center={userPoint}
                radius={userAccuracy}
                pathOptions={{ color: '#2563eb', fillColor: '#2563eb', fillOpacity: 0.12, weight: 1 }}
              />
            ) : null}

            <Marker position={userPoint} icon={userIcon}>
              <Popup>You are here</Popup>
            </Marker>
          </>
        ) : null}
      </MapContainer>
    </div>
  );
}
