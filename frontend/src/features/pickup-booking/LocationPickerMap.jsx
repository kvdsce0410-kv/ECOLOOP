import { useEffect, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import { DEFAULT_MAP_CENTER } from '../../utils/constants';

// Fix default Leaflet marker icon paths in Vite builds
const markerIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function MapRecenter({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position && Number.isFinite(position[0]) && Number.isFinite(position[1])) {
      map.setView(position, map.getZoom());
    }
  }, [position, map]);
  return null;
}

function ClickAndDragMarker({ position, onChange }) {
  useMapEvents({
    click(e) {
      onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });

  return (
    <Marker
      position={position}
      icon={markerIcon}
      draggable
      eventHandlers={{
        dragend(e) {
          const { lat, lng } = e.target.getLatLng();
          onChange(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        },
      }}
    />
  );
}

export default function LocationPickerMap({ lat, lng, onChange }) {
  const [geoError, setGeoError] = useState('');
  const [tileError, setTileError] = useState(false);

  const validLat = Number.isFinite(Number(lat)) ? Number(lat) : DEFAULT_MAP_CENTER[0];
  const validLng = Number.isFinite(Number(lng)) ? Number(lng) : DEFAULT_MAP_CENTER[1];
  const position = [validLat, validLng];

  const handleUseMyLocation = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by this browser. Please click on the map.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        setGeoError('Location permission denied. Click or drag the map marker instead.');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">
          Click anywhere on the map or drag the pin to set your exact pickup coordinates.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={handleUseMyLocation}>
          <LocateFixed className="h-3.5 w-3.5" />
          Use My Location
        </Button>
      </div>

      {geoError && <Alert type="warning">{geoError}</Alert>}
      {tileError && (
        <Alert type="info">
          OpenStreetMap tiles failed to load offline. Coordinates ({validLat}, {validLng}) can still
          be edited manually below.
        </Alert>
      )}

      <div className="h-64 w-full rounded-xl overflow-hidden border border-emerald-200 bg-slate-100">
        <MapContainer center={position} zoom={13} className="h-full w-full">
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              tileerror: () => setTileError(true),
            }}
          />
          <MapRecenter position={position} />
          <ClickAndDragMarker position={position} onChange={onChange} />
        </MapContainer>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="bg-mint-50 px-3 py-2 rounded-lg border border-emerald-100">
          <span className="text-slate-500">Latitude:</span>{' '}
          <strong className="text-slate-800">{validLat}</strong>
        </div>
        <div className="bg-mint-50 px-3 py-2 rounded-lg border border-emerald-100">
          <span className="text-slate-500">Longitude:</span>{' '}
          <strong className="text-slate-800">{validLng}</strong>
        </div>
      </div>
    </div>
  );
}
