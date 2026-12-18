import { useEffect, useMemo } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { campusIcon, destinationIcon, pickupIcon, userIcon } from './mapIcons';

const DEFAULT_CENTER = [-6.97115, 107.62924];
const DEFAULT_ZOOM = 17;

function toLatLng(value) {
  if (!value) return null;
  if (value.lat === null || value.lat === undefined) return null;
  if (value.lng === null || value.lng === undefined) return null;

  const lat = Number(value.lat);
  const lng = Number(value.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return [lat, lng];
}

function MapClicks({ onPick }) {
  useMapEvents({
    click(event) {
      onPick?.({
        lat: Number(event.latlng.lat.toFixed(6)),
        lng: Number(event.latlng.lng.toFixed(6)),
      });
    },
  });

  return null;
}

/**
 * Keeps the pin in view when it moves to another campus.
 */
function FollowPin({ lat, lng }) {
  const map = useMap();

  useEffect(() => {
    if (lat === null || lng === null) return;

    map.setView([lat, lng], map.getZoom(), { animate: false });
  }, [map, lat, lng]);

  return null;
}

export default function LocationPicker({
  locations = [],
  pickup,
  destination,
  onPick,
  userPosition,
  height = 320,
}) {
  const campuses = useMemo(
    () =>
      locations.filter(
        (location) =>
          location.latitude !== null &&
          location.latitude !== undefined &&
          location.longitude !== null &&
          location.longitude !== undefined &&
          Number.isFinite(Number(location.latitude)) &&
          Number.isFinite(Number(location.longitude)),
      ),
    [locations],
  );

  const pickupPoint = toLatLng(pickup);
  const destinationPoint = toLatLng(destination);
  const userPoint = toLatLng(userPosition);
  const userAccuracy = Number(userPosition?.accuracy);

  return (
    <div className="map-picker" style={{ height }}>
      <MapContainer
        center={pickupPoint ?? destinationPoint ?? DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        scrollWheelZoom={false}
        className="map-picker__map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {campuses.map((location) => (
          <Marker
            key={location.id}
            position={[Number(location.latitude), Number(location.longitude)]}
            icon={campusIcon}
            eventHandlers={{
              click: () =>
                onPick?.({
                  lat: Number(Number(location.latitude).toFixed(6)),
                  lng: Number(Number(location.longitude).toFixed(6)),
                }),
            }}
          >
            <Popup>{location.name}</Popup>
          </Marker>
        ))}

        {pickupPoint ? (
          <Marker position={pickupPoint} icon={pickupIcon}>
            <Popup>Pickup point</Popup>
          </Marker>
        ) : null}

        {destinationPoint ? (
          <Marker position={destinationPoint} icon={destinationIcon}>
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

        <MapClicks onPick={onPick} />
        <FollowPin lat={pickupPoint ? pickupPoint[0] : null} lng={pickupPoint ? pickupPoint[1] : null} />
      </MapContainer>
    </div>
  );
}
