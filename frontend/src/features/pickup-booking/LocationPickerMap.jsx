import { useEffect, useState } from 'react';
import { AdvancedMarker, Map, Pin, useMap } from '@vis.gl/react-google-maps';
import { LocateFixed } from 'lucide-react';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import { useGoogleMapsEnabled } from '../../hooks/useAutocompleteSuggestions';
import { useLanguage } from '../../context/LanguageContext';
import { DEFAULT_MAP_CENTER } from '../../utils/constants';

function MapCameraSync({ position }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !position) return;
    if (Number.isFinite(position.lat) && Number.isFinite(position.lng)) {
      map.panTo(position);
    }
  }, [map, position?.lat, position?.lng]);

  return null;
}

export default function LocationPickerMap({ lat, lng, onChange }) {
  const { t } = useLanguage();
  const mapsEnabled = useGoogleMapsEnabled();
  const [geoError, setGeoError] = useState('');

  const validLat =
    lat !== null && lat !== undefined && lat !== '' && Number.isFinite(Number(lat))
      ? Number(lat)
      : DEFAULT_MAP_CENTER[0];
  const validLng =
    lng !== null && lng !== undefined && lng !== '' && Number.isFinite(Number(lng))
      ? Number(lng)
      : DEFAULT_MAP_CENTER[1];
  const position = { lat: validLat, lng: validLng };

  const handleUseMyLocation = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError(t('map.geoUnsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        setGeoError(t('map.geoDenied'));
      },
      { timeout: 8000 }
    );
  };

  const handleMapClick = (event) => {
    const clicked = event?.detail?.latLng;
    if (!clicked) return;
    const nextLat = typeof clicked.lat === 'function' ? clicked.lat() : clicked.lat;
    const nextLng = typeof clicked.lng === 'function' ? clicked.lng() : clicked.lng;
    if (Number.isFinite(Number(nextLat)) && Number.isFinite(Number(nextLng))) {
      onChange(Number(Number(nextLat).toFixed(6)), Number(Number(nextLng).toFixed(6)));
    }
  };

  const handleMarkerDragEnd = (event) => {
    const dragged = event?.latLng;
    if (!dragged) return;
    const nextLat = typeof dragged.lat === 'function' ? dragged.lat() : dragged.lat;
    const nextLng = typeof dragged.lng === 'function' ? dragged.lng() : dragged.lng;
    if (Number.isFinite(Number(nextLat)) && Number.isFinite(Number(nextLng))) {
      onChange(Number(Number(nextLat).toFixed(6)), Number(Number(nextLng).toFixed(6)));
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">{t('map.pickerHint')}</p>
        <Button type="button" size="sm" variant="secondary" onClick={handleUseMyLocation}>
          <LocateFixed className="h-3.5 w-3.5" />
          {t('map.useMyLocation')}
        </Button>
      </div>

      {geoError && <Alert type="warning">{geoError}</Alert>}

      <div className="h-56 sm:h-64 w-full rounded-xl overflow-hidden border border-emerald-200 bg-slate-100">
        {mapsEnabled ? (
          <Map
            mapId="DEMO_MAP_ID"
            defaultCenter={position}
            defaultZoom={15}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            onClick={handleMapClick}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="h-full w-full"
          >
            <MapCameraSync position={position} />
            <AdvancedMarker
              position={position}
              draggable
              onDragEnd={handleMarkerDragEnd}
              title={t('map.selectedLocationTitle')}
            >
              <Pin background="#059669" borderColor="#064e3b" glyphColor="#ffffff" />
            </AdvancedMarker>
          </Map>
        ) : (
          <div className="h-full w-full flex items-center justify-center p-4 text-center text-xs text-slate-500">
            {t('map.mapsUnavailable', { lat: validLat, lng: validLng })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="bg-mint-50 px-3 py-2 rounded-lg border border-emerald-100">
          <span className="text-slate-500">{t('map.latitude')}</span>{' '}
          <strong className="text-slate-800">{validLat}</strong>
        </div>
        <div className="bg-mint-50 px-3 py-2 rounded-lg border border-emerald-100">
          <span className="text-slate-500">{t('map.longitude')}</span>{' '}
          <strong className="text-slate-800">{validLng}</strong>
        </div>
      </div>
    </div>
  );
}
