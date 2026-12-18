import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, MapPin, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  isQuotaError,
  useAutocompleteSuggestions,
  useGoogleMapsEnabled,
} from '../../hooks/useAutocompleteSuggestions';

function parseAddressComponents(components = []) {
  if (!Array.isArray(components)) return {};
  const findComp = (type) =>
    components.find((c) => Array.isArray(c?.types) && c.types.includes(type));

  const localityComp =
    findComp('sublocality_level_1') || findComp('sublocality') || findComp('locality');
  const cityComp = findComp('locality') || findComp('administrative_area_level_2');
  const stateComp = findComp('administrative_area_level_1');
  const postalComp = findComp('postal_code');
  const countryComp = findComp('country');

  return {
    locality: localityComp?.longText || localityComp?.shortText || '',
    city: cityComp?.longText || cityComp?.shortText || '',
    state: stateComp?.longText || stateComp?.shortText || '',
    postalCode: postalComp?.longText || postalComp?.shortText || '',
    country: countryComp?.longText || countryComp?.shortText || '',
  };
}

function PlacesAddressAutocompleteInput({
  value,
  onChange,
  onPlaceSelect,
  placeholder,
  required,
  className,
  id,
  name,
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selecting, setSelecting] = useState(false);
  const [selectionError, setSelectionError] = useState(false);

  const containerRef = useRef(null);
  const suppressedValueRef = useRef(value || '');

  const trimmedValue = (value || '').trim();
  const isDirtySinceSelect = trimmedValue !== suppressedValueRef.current.trim();
  const shouldFetch = isOpen && trimmedValue.length >= 2 && isDirtySinceSelect;

  const { placesLib, suggestions, isLoading, error, hasSearched, retry, resetSession } =
    useAutocompleteSuggestions(value, shouldFetch);

  const placeSuggestions = suggestions.filter((s) => Boolean(s?.placePrediction));

  useEffect(() => {
    setActiveIndex(-1);
  }, [suggestions.length, value]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  const handleSelectSuggestion = useCallback(
    async (suggestion) => {
      const pred = suggestion?.placePrediction;
      if (!pred) return;

      const fallbackAddress = pred.text?.text || '';
      suppressedValueRef.current = fallbackAddress;
      onChange(fallbackAddress);
      setIsOpen(false);
      setActiveIndex(-1);
      setSelectionError(false);

      if (!placesLib) {
        resetSession();
        return;
      }

      setSelecting(true);
      try {
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['formattedAddress', 'location', 'displayName', 'addressComponents'],
        });

        const formattedAddress = place.formattedAddress || fallbackAddress;
        const rawLat =
          typeof place.location?.lat === 'function' ? place.location.lat() : place.location?.lat;
        const rawLng =
          typeof place.location?.lng === 'function' ? place.location.lng() : place.location?.lng;
        const hasValidLat =
          rawLat !== null && rawLat !== undefined && Number.isFinite(Number(rawLat));
        const hasValidLng =
          rawLng !== null && rawLng !== undefined && Number.isFinite(Number(rawLng));

        suppressedValueRef.current = formattedAddress;
        onChange(formattedAddress);

        if (onPlaceSelect) {
          onPlaceSelect({
            address: formattedAddress,
            lat: hasValidLat ? Number(Number(rawLat).toFixed(6)) : undefined,
            lng: hasValidLng ? Number(Number(rawLng).toFixed(6)) : undefined,
            placeId: pred.placeId,
            displayName: place.displayName,
            addressComponents: parseAddressComponents(place.addressComponents),
          });
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSelectionError(true);
        if (onPlaceSelect) {
          onPlaceSelect({
            address: fallbackAddress,
            placeId: pred.placeId,
          });
        }
      } finally {
        setSelecting(false);
        resetSession();
      }
    },
    [onChange, onPlaceSelect, placesLib, resetSession]
  );

  const handleInputChange = (e) => {
    const nextValue = e.target.value;
    suppressedValueRef.current = '';
    setSelectionError(false);
    onChange(nextValue);
    setIsOpen(true);
  };

  const handleKeyDown = (e) => {
    if (!isOpen || placeSuggestions.length === 0) {
      if (e.key === 'Escape') setIsOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % placeSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? placeSuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      void handleSelectSuggestion(placeSuggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const showEmptyNotice =
    !isLoading && !error && hasSearched && placeSuggestions.length === 0;

  const showDropdown =
    isOpen &&
    trimmedValue.length >= 2 &&
    isDirtySinceSelect &&
    (isLoading || placeSuggestions.length > 0 || showEmptyNotice);

  const activeError = Boolean(error) || selectionError;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          id={id}
          name={name}
          type="text"
          required={required}
          value={value}
          onChange={handleInputChange}
          onFocus={() => {
            if (trimmedValue.length >= 2 && isDirtySinceSelect) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          className={`${className} pr-9`}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-400">
          {isLoading || selecting ? (
            <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
          ) : (
            <MapPin className="h-4 w-4" />
          )}
        </span>
      </div>

      {activeError && (
        <div
          role="alert"
          className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>{t('common.autocompleteUnavailable')}</span>
          </span>
          {error && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                retry();
              }}
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-950 hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              {t('common.retry')}
            </button>
          )}
        </div>
      )}

      {showDropdown && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
        >
          {isLoading && placeSuggestions.length === 0 ? (
            <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
              <span>{t('common.searchingLocations')}</span>
            </div>
          ) : showEmptyNotice ? (
            <div className="px-3.5 py-3 text-xs text-slate-500">
              {t('common.noAddressMatches')}
            </div>
          ) : (
            <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto overscroll-contain">
              {placeSuggestions.map((suggestion, idx) => {
                const pred = suggestion.placePrediction;
                const mainText = pred.mainText?.text || pred.text?.text || '';
                const secondaryText = pred.secondaryText?.text || '';
                const isActive = idx === activeIndex;

                return (
                  <li key={pred.placeId || pred.text?.text || idx}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => void handleSelectSuggestion(suggestion)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex w-full items-start gap-2.5 px-3.5 py-3 sm:py-2.5 min-h-[44px] text-left transition-colors ${
                        isActive ? 'bg-emerald-50 text-forest-950' : 'hover:bg-mint-50'
                      }`}
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">
                          {mainText}
                        </span>
                        {secondaryText && (
                          <span className="block truncate text-xs text-slate-500">
                            {secondaryText}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-right text-[10px] font-medium text-slate-400">
            {t('common.poweredByGoogle')}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AddressAutocompleteInput({
  value,
  onChange,
  onPlaceSelect,
  placeholder,
  required = false,
  className = 'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500',
  id,
  name,
}) {
  const { t } = useTranslation();
  const mapsEnabled = useGoogleMapsEnabled();
  const resolvedPlaceholder = placeholder || t('auth.addressPh');

  if (!mapsEnabled) {
    return (
      <input
        id={id}
        name={name}
        type="text"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={resolvedPlaceholder}
        className={className}
      />
    );
  }

  return (
    <PlacesAddressAutocompleteInput
      id={id}
      name={name}
      value={value}
      onChange={onChange}
      onPlaceSelect={onPlaceSelect}
      placeholder={resolvedPlaceholder}
      required={required}
      className={className}
    />
  );
}
