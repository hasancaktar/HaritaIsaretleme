import { useEffect, useRef } from 'react';
import { useMapEvents } from 'react-leaflet';

/**
 * Headless component that lives inside MapContainer.
 * Fires mouse-position changes to parent via onHoverChange(latlng | null).
 */
const MapHoverInfo = ({ onHoverChange }) => {
  const rafRef = useRef(null);

  useMapEvents({
    mousemove(e) {
      // Throttle via rAF so we don't flood the parent on fast moves
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        onHoverChange({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
    },
    mouseout() {
      cancelAnimationFrame(rafRef.current);
      onHoverChange(null);
    },
  });

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  return null;
};

export default MapHoverInfo;
