import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { DEFAULT_MAP_CENTER } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

const markerIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

export default function PickupMapOverview({ pickups = [], height = 'h-80' }) {
  const validPickups = pickups.filter(
    (p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))
  );

  if (validPickups.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title="No geolocated pickups yet"
        description="Pickup markers will appear here once requests with coordinates are available."
      />
    );
  }

  const center = [Number(validPickups[0].lat), Number(validPickups[0].lng)] || DEFAULT_MAP_CENTER;

  return (
    <div className={`${height} w-full rounded-2xl overflow-hidden border border-emerald-200`}>
      <MapContainer center={center} zoom={12} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {validPickups.map((p) => (
          <Marker key={p._id} position={[Number(p.lat), Number(p.lng)]} icon={markerIcon}>
            <Popup>
              <div className="space-y-1 text-xs min-w-[180px]">
                <div className="flex items-center justify-between gap-2">
                  <strong>{p.requestCode}</strong>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-slate-700">
                  <strong>Category:</strong> {p.wasteCategory} ({p.estimatedWeight} kg est.)
                </p>
                {p.citizenId?.name && (
                  <p className="text-slate-600">
                    <strong>Citizen:</strong> {p.citizenId.name}
                  </p>
                )}
                <p className="text-slate-600">{p.address}</p>
                <p className="text-slate-500">
                  {formatDate(p.pickupDate)} • {p.timeSlot}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
