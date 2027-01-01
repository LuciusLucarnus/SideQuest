import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

type HistoryState = { sqLayer?: string } | null;

let seq = 0;

// Ties a screen layer (detail, form, sheet) to the browser back gesture and the Android back button.
// One layer holds one history entry. The layer above it pushes a new entry on top, so only the
// topmost active layer handles a back event. Returns a requestBack function for the header back
// button, so gesture, system button and header all close the same layer.
export function useBackLayer(active: boolean, onBack: () => void): () => void {
  const idRef = useRef('');
  const cbRef = useRef(onBack);

  useEffect(() => {
    cbRef.current = onBack;
  }, [onBack]);

  useEffect(() => {
    if (!active) return;
    if (!idRef.current) idRef.current = `sq-${++seq}`;
    const marker = idRef.current;
    const web = typeof window !== 'undefined' && !!window.history?.pushState;
    if (web && (window.history.state as HistoryState)?.sqLayer !== marker) {
      window.history.pushState({ ...(window.history.state ?? {}), sqLayer: marker }, '');
    }
    const onPop = () => {
      // A pop back to this layer's own entry means the layer above it closed.
      if (web && (window.history.state as HistoryState)?.sqLayer === marker) return;
      cbRef.current();
    };
    if (web) window.addEventListener('popstate', onPop);
    const sub =
      Platform.OS === 'android'
        ? BackHandler.addEventListener('hardwareBackPress', () => {
            cbRef.current();
            return true;
          })
        : null;
    return () => {
      if (web) window.removeEventListener('popstate', onPop);
      sub?.remove();
    };
  }, [active]);

  return useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      idRef.current &&
      (window.history.state as HistoryState)?.sqLayer === idRef.current
    ) {
      window.history.back();
    } else {
      cbRef.current();
    }
  }, []);
}
