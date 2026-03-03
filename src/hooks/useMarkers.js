import { useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { LOCALSTORAGE_KEY } from '../utils/constants';

export const useMarkers = () => {
  const [markers, setMarkers] = useLocalStorage(LOCALSTORAGE_KEY, []);

  const addMarker = useCallback(
    (markerData) => {
      const newMarker = {
        id: `marker_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        createdAt: new Date().toISOString(),
        ...markerData,
      };
      setMarkers((prev) => [...prev, newMarker]);
      return newMarker;
    },
    [setMarkers]
  );

  const updateMarker = useCallback(
    (id, updates) => {
      setMarkers((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, ...updates, updatedAt: new Date().toISOString() } : m
        )
      );
    },
    [setMarkers]
  );

  const deleteMarker = useCallback(
    (id) => {
      setMarkers((prev) => prev.filter((m) => m.id !== id));
    },
    [setMarkers]
  );

  return { markers, addMarker, updateMarker, deleteMarker };
};
