import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { geocodePlace } from '../../utils/nominatim';

/**
 * Headless component that lives inside MapContainer.
 * Watches selection state and flies the map to the right location.
 *
 * Priority: neighborhood > district > province
 */
const MapController = ({
  selectedProvince,
  selectedDistrict,
  selectedNeighborhood,
  provincesGeoJSON,
}) => {
  const map = useMap();
  const lastZoomKey = useRef(null);

  useEffect(() => {
    // Build a unique key for the current "deepest" selection
    let key;
    if (selectedNeighborhood) {
      key = `n-${selectedNeighborhood.id}`;
    } else if (selectedDistrict) {
      key = `d-${selectedDistrict.id}`;
    } else if (selectedProvince) {
      key = `p-${selectedProvince.id}`;
    } else {
      lastZoomKey.current = null;
      return;
    }

    if (lastZoomKey.current === key) return;
    lastZoomKey.current = key;

    // ── Province ──────────────────────────────────────────────
    if (selectedProvince && !selectedDistrict && !selectedNeighborhood) {
      // Try to use our GeoJSON polygon bounds first (more accurate)
      if (provincesGeoJSON?.features) {
        const feat = provincesGeoJSON.features.find(
          (f) =>
            (f.properties?.name || '')
              .toLowerCase()
              .includes(selectedProvince.name.toLowerCase()) ||
            selectedProvince.name
              .toLowerCase()
              .includes((f.properties?.name || '').toLowerCase())
        );
        if (feat) {
          try {
            const bounds = L.geoJSON(feat).getBounds();
            if (bounds.isValid()) {
              map.flyToBounds(bounds, { padding: [60, 60], duration: 1 });
              return;
            }
          } catch {/* ignore */}
        }
      }
      // Fallback: API coordinates
      const { latitude, longitude } = selectedProvince.coordinates || {};
      if (latitude && longitude) {
        map.flyTo([latitude, longitude], 9, { duration: 1 });
      }
      return;
    }

    // ── District ──────────────────────────────────────────────
    if (selectedDistrict && !selectedNeighborhood) {
      geocodePlace({
        district: selectedDistrict.name,
        province: selectedProvince?.name,
      }).then((result) => {
        if (result?.bounds) {
          map.flyToBounds(result.bounds, { padding: [40, 40], duration: 1 });
        } else if (result) {
          map.flyTo([result.lat, result.lng], 12, { duration: 1 });
        } else {
          // Fallback: province center with closer zoom
          const { latitude, longitude } = selectedProvince?.coordinates || {};
          if (latitude && longitude) {
            map.flyTo([latitude, longitude], 11, { duration: 1 });
          }
        }
      });
      return;
    }

    // ── Neighborhood / Village ────────────────────────────────
    if (selectedNeighborhood) {
      geocodePlace({
        neighborhood: selectedNeighborhood.name,
        district: selectedDistrict?.name,
        province: selectedProvince?.name,
      }).then((result) => {
        if (result?.bounds) {
          map.flyToBounds(result.bounds, { padding: [60, 60], duration: 0.8 });
        } else if (result) {
          map.flyTo([result.lat, result.lng], 15, { duration: 0.8 });
        }
        // If Nominatim fails, stay at current district zoom — no jarring movement
      });
    }
  }, [selectedProvince, selectedDistrict, selectedNeighborhood, provincesGeoJSON, map]);

  return null;
};

export default MapController;
