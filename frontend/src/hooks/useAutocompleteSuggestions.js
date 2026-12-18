import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';

export const GoogleMapsEnabledContext = createContext(false);

export function useGoogleMapsEnabled() {
  return useContext(GoogleMapsEnabledContext);
}

export function isQuotaError(err) {
  if (!err) return false;
  const status = err?.status ?? err?.code;
  const msg = String(err?.message || err || '');
  return (
    status === 429 ||
    status === 'RESOURCE_EXHAUSTED' ||
    status === 'OVER_QUERY_LIMIT' ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError')
  );
}

/**
 * Fetches debounced Places (New) autocomplete suggestions with session-token
 * reuse, request-key deduplication, and no automatic retries on failures.
 */
export function useAutocompleteSuggestions(inputString, enabled = true) {
  const placesLib = useMapsLibrary('places');

  const sessionTokenRef = useRef(null);
  const lastFetchedKeyRef = useRef(null);

  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = typeof inputString === 'string' ? inputString.trim() : '';

  useEffect(() => {
    if (!placesLib || !enabled) {
      setIsLoading(false);
      return undefined;
    }

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return undefined;
    }

    const requestKey = `${trimmed}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return undefined;
    }

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!AutocompleteSuggestion || !AutocompleteSessionToken) {
        setIsLoading(false);
        return;
      }

      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const request = {
        input: trimmed,
        sessionToken: sessionTokenRef.current,
      };

      setIsLoading(true);
      setError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(Array.isArray(res?.suggestions) ? res.suggestions : []);
          setIsLoading(false);
        })
        .catch((err) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setError(err instanceof Error ? err : new Error(String(err)));
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [placesLib, enabled, trimmed, retryCount]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setError(null);
    setSuggestions([]);
    setIsLoading(false);
  }, []);

  return {
    placesLib,
    suggestions,
    isLoading,
    error,
    retry,
    resetSession,
  };
}
