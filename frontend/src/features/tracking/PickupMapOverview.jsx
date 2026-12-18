import { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { useGoogleMapsEnabled } from '../../hooks/useAutocompleteSuggestions';
import { useLanguage } from '../../context/LanguageContext';
import { DEFAULT_MAP_CENTER } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

function FitPickupBounds({ pickups }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !pickups || pickups.length === 0) return;

    if (pickups.length === 1) {
      map.panTo({ lat: Number(pickups[0].lat), lng: Number(pickups[0].lng) });
      return;
    }

    if (window.google?.maps?.LatLngBounds) {
      const bounds = new window.google.maps.LatLngBounds();
      pickups.forEach((p) => {
        bounds.extend({ lat: Number(p.lat), lng: Number(p.lng) });
      });
      map.fitBounds(bounds, 48);
    }
  }, [map, pickups]);

  return null;
}

function PickupMarker({ pickup, isSelected, onSelect }) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const handleClick = useCallback(() => {
    if (marker) {
      onSelect(pickup, marker);
    }
  }, [marker, onSelect, pickup]);

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: Number(pickup.lat), lng: Number(pickup.lng) }}
      onClick={handleClick}
      title={`${pickup.requestCode} — ${pickup.wasteCategory}`}
    >
      <Pin
        background={isSelected ? '#047857' : '#10b981'}
        borderColor="#064e3b"
        glyphColor="#ffffff"
      />
    </AdvancedMarker>
  );
}

export default function PickupMapOverview({ pickups = [], height = 'h-72 sm:h-80' }) {
  const { t, translateCategory } = useLanguage();
  const mapsEnabled = useGoogleMapsEnabled();
  const [selectedPickup, setSelectedPickup] = useState(null);
  const [selectedMarker, setSelectedMarker] = useState(null);

  const validPickups = pickups.filter(
    (p) =>
      p.lat !== null &&
      p.lat !== undefined &&
      p.lat !== '' &&
      p.lng !== null &&
      p.lng !== undefined &&
      p.lng !== '' &&
      Number.isFinite(Number(p.lat)) &&
      Number.isFinite(Number(p.lng))
  );

  const handleMarkerSelect = useCallback((pickup, marker) => {
    setSelectedPickup(pickup);
    setSelectedMarker(marker);
  }, []);

  if (validPickups.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title={t('map.noGeoTitle')}
        description={t('map.noGeoDesc')}
      />
    );
  }

  const center =
    validPickups.length > 0
      ? { lat: Number(validPickups[0].lat), lng: Number(validPickups[0].lng) }
      : { lat: DEFAULT_MAP_CENTER[0], lng: DEFAULT_MAP_CENTER[1] };

  if (!mapsEnabled) {
    return (
      <div
        className={`${height} w-full rounded-2xl border border-emerald-200 bg-mint-50/60 flex items-center justify-center p-6 text-center text-xs text-slate-500`}
      >
        {t('map.overviewKeyRequired')}
      </div>
    );
  }

  return (
    <div className={`${height} w-full rounded-2xl overflow-hidden border border-emerald-200`}>
      <Map
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        defaultZoom={12}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="h-full w-full"
      >
        <FitPickupBounds pickups={validPickups} />

        {validPickups.map((p) => (
          <PickupMarker
            key={p._id}
            pickup={p}
            isSelected={selectedPickup?._id === p._id}
            onSelect={handleMarkerSelect}
          />
        ))}

        {selectedPickup && selectedMarker && (
          <InfoWindow
            anchor={selectedMarker}
            maxWidth={260}
            onCloseClick={() => {
              setSelectedPickup(null);
              setSelectedMarker(null);
            }}
          >
            <div className="space-y-1 text-xs min-w-[180px] p-0.5">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-slate-900">{selectedPickup.requestCode}</strong>
                <StatusBadge status={selectedPickup.status} />
              </div>
              <p className="text-slate-700">
                <strong>{t('common.category')}:</strong>{' '}
                {translateCategory(selectedPickup.wasteCategory)} (
                {selectedPickup.estimatedWeight} {t('common.kg')} {t('citizen.estLabel')})
              </p>
              {selectedPickup.citizenId?.name && (
                <p className="text-slate-600">
                  <strong>{t('agent.citizenCol')}:</strong> {selectedPickup.citizenId.name}
                </p>
              )}
              <p className="text-slate-600">{selectedPickup.address}</p>
              <p className="text-slate-500">
                {formatDate(selectedPickup.pickupDate)} • {selectedPickup.timeSlot}
              </p>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedPickup.lat},${selectedPickup.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block pt-0.5 font-semibold text-emerald-700 underline"
              >
                {t('agent.openInMaps')}
              </a>
            </div>
          </InfoWindow>
        )}
      </Map>
    </div>
  );
}
