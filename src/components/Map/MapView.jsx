import { useState, useEffect, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, ZoomControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import MarkerLayer from './MarkerLayer';
import MapClickHandler from './MapClickHandler';
import MapController from './MapController';
import MapHoverInfo from './MapHoverInfo';
import ExportPanel from './ExportPanel';
import {
  TURKEY_CENTER,
  TURKEY_DEFAULT_ZOOM,
  TURKEY_MIN_ZOOM,
  TURKEY_MAX_ZOOM,
} from '../../utils/constants';

// Always use OSM standard tiles — only the UI (not the map) changes with dark/light theme
const OSM_TILE = {
  url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
};

// Parse Nominatim reverse geocode result into a readable string
const parseAddress = (data) => {
  if (!data) return null;
  const a = data.address || {};
  const parts = [];

  // POI / building name
  if (data.name) parts.push(data.name);

  // Street
  const road = a.road || a.pedestrian || a.footway || a.path || a.track;
  if (road && road !== data.name) parts.push(road);

  // Neighbourhood / quarter
  const area = a.neighbourhood || a.quarter || a.suburb;
  if (area) parts.push(area);

  // District
  if (a.district) parts.push(a.district);

  // Province / state
  const prov = a.province || a.state;
  if (prov) parts.push(prov);

  return parts.length ? parts.join(' › ') : data.display_name?.split(',').slice(0, 3).join(',');
};

const MapView = ({
  theme,
  provincesData,
  selectedProvince,
  selectedDistrict,
  selectedNeighborhood,
  neighborhoods,
  markers,
  onMapClick,
  onMarkerEdit,
  onMarkerDelete,
  focusedMarkerId,
}) => {
  // theme is kept as a prop for potential future use but doesn't affect tile
  const tileLayer = OSM_TILE;

  // ── Hover info state ────────────────────────────────────────
  const [hoverLatLng, setHoverLatLng] = useState(null);
  const [hoverAddress, setHoverAddress] = useState(null);
  const debounceRef = useRef(null);

  const handleHoverChange = useCallback((latlng) => {
    setHoverLatLng(latlng);
    if (!latlng) setHoverAddress(null);
  }, []);

  // Debounced reverse geocode — fires 800 ms after the mouse stops moving
  useEffect(() => {
    if (!hoverLatLng) {
      clearTimeout(debounceRef.current);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const { lat, lng } = hoverLatLng;
        const url =
          `https://nominatim.openstreetmap.org/reverse` +
          `?format=json&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}` +
          `&zoom=18&addressdetails=1&accept-language=tr`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'HaritaIsaretleme/1.0' },
        });
        if (!res.ok) return;
        const data = await res.json();
        setHoverAddress(parseAddress(data));
      } catch {
        /* silently ignore network errors */
      }
    }, 800);

    return () => clearTimeout(debounceRef.current);
  }, [hoverLatLng]);

  return (
    <div className="map-wrapper">
      <MapContainer
        center={TURKEY_CENTER}
        zoom={TURKEY_DEFAULT_ZOOM}
        minZoom={TURKEY_MIN_ZOOM}
        maxZoom={TURKEY_MAX_ZOOM}
        zoomControl={false}
        className="leaflet-map"
      >
        <TileLayer
          key={tileLayer.url}
          url={tileLayer.url}
          attribution={tileLayer.attribution}
          maxZoom={tileLayer.maxZoom}
        />
        <ZoomControl position="bottomright" />

        {/* Headless controllers */}
        <MapClickHandler onMapClick={onMapClick} />
        <MapController
          selectedProvince={selectedProvince}
          selectedDistrict={selectedDistrict}
          selectedNeighborhood={selectedNeighborhood}
          provincesGeoJSON={provincesData}
        />
        <MapHoverInfo onHoverChange={handleHoverChange} />

        {/* Visual layers */}
        <MarkerLayer
          markers={markers}
          onEdit={onMarkerEdit}
          onDelete={onMarkerDelete}
          focusedMarkerId={focusedMarkerId}
        />
      </MapContainer>

      {/* Hover info panel */}
      {hoverLatLng && (
        <div className="map-hover-panel">
          <span className="map-hover-panel__coords">
            {hoverLatLng.lat.toFixed(5)}°&nbsp;{hoverLatLng.lng.toFixed(5)}°
          </span>
          {hoverAddress && (
            <span className="map-hover-panel__address">{hoverAddress}</span>
          )}
        </div>
      )}

      {/* Export panel — only visible when something is selected */}
      <ExportPanel
        selectedProvince={selectedProvince}
        selectedDistrict={selectedDistrict}
        selectedNeighborhood={selectedNeighborhood}
        provincesGeoJSON={provincesData}
        markers={markers}
        neighborhoods={neighborhoods}
      />
    </div>
  );
};

export default MapView;
