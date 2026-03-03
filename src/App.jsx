import { useState, useCallback, useMemo } from 'react';
import MapView from './components/Map/MapView';
import Sidebar from './components/Sidebar/Sidebar';
import MarkerModal from './components/Modal/MarkerModal';
import ConfirmModal from './components/Modal/ConfirmModal';
import Header from './components/UI/Header';
import LoadingSpinner from './components/UI/LoadingSpinner';
import { useMarkers } from './hooks/useMarkers';
import { useGeoJSON } from './hooks/useGeoJSON';
import { useTheme } from './hooks/useTheme';
import { useTurkiyeAPI } from './hooks/useTurkiyeAPI';
import { useNeighborhoods } from './hooks/useNeighborhoods';

const PROVINCES_GEOJSON_URL = '/data/turkey-provinces.json';

const App = () => {
  const { theme, toggleTheme } = useTheme();
  const { markers, addMarker, updateMarker, deleteMarker } = useMarkers();
  const { data: provincesGeoJSON, loading: geoLoading } = useGeoJSON(PROVINCES_GEOJSON_URL);

  // ── TurkiyeAPI ─────────────────────────────────────────────────
  const { provinces, loading: apiLoading } = useTurkiyeAPI();
  const {
    items: neighborhoods,
    loading: nbLoading,
    fetchNeighborhoods,
    clearNeighborhoods,
  } = useNeighborhoods();

  // ── Selection state (full objects, not just names) ──────────────
  // selectedProvince: full API province object { id, name, coordinates, districts, ... }
  // selectedDistrict: { id, name, provinceId }
  // selectedNeighborhood: { id, name, type }
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [selectedNeighborhood, setSelectedNeighborhood] = useState(null);

  // ── Marker modal state ──────────────────────────────────────────
  const [pendingLatLng, setPendingLatLng] = useState(null);
  const [isMarkerModalOpen, setIsMarkerModalOpen] = useState(false);
  const [editingMarker, setEditingMarker] = useState(null);

  // ── Sidebar & delete ───────────────────────────────────────────
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [focusedMarkerId, setFocusedMarkerId] = useState(null);

  // ── Selection handlers ─────────────────────────────────────────
  const handleProvinceChange = useCallback(
    (provinceId) => {
      if (!provinceId) {
        setSelectedProvince(null);
        setSelectedDistrict(null);
        setSelectedNeighborhood(null);
        clearNeighborhoods();
        return;
      }
      const province = provinces.find((p) => p.id === provinceId);
      setSelectedProvince(province || null);
      setSelectedDistrict(null);
      setSelectedNeighborhood(null);
      clearNeighborhoods();
    },
    [provinces, clearNeighborhoods]
  );

  const handleDistrictChange = useCallback(
    (districtId) => {
      if (!districtId) {
        setSelectedDistrict(null);
        setSelectedNeighborhood(null);
        clearNeighborhoods();
        return;
      }
      const district = selectedProvince?.districts?.find((d) => d.id === districtId);
      if (district) {
        setSelectedDistrict({ ...district, provinceId: selectedProvince.id });
        setSelectedNeighborhood(null);
        fetchNeighborhoods(districtId);
      }
    },
    [selectedProvince, fetchNeighborhoods, clearNeighborhoods]
  );

  const handleNeighborhoodChange = useCallback((neighborhood) => {
    setSelectedNeighborhood(neighborhood);
  }, []);

  // ── Marker handlers ────────────────────────────────────────────
  const handleMapClick = useCallback((latlng) => {
    setPendingLatLng(latlng);
    setEditingMarker(null);
    setIsMarkerModalOpen(true);
  }, []);

  const handleMarkerSave = useCallback(
    (data) => {
      if (editingMarker) {
        updateMarker(editingMarker.id, {
          title: data.title,
          category: data.category,
          description: data.description,
        });
      } else {
        addMarker(data);
      }
      setIsMarkerModalOpen(false);
      setPendingLatLng(null);
      setEditingMarker(null);
    },
    [editingMarker, updateMarker, addMarker]
  );

  const handleMarkerEdit = useCallback((marker) => {
    setEditingMarker(marker);
    setPendingLatLng(null);
    setIsMarkerModalOpen(true);
  }, []);

  const handleMarkerDelete = useCallback((id) => setDeleteTargetId(id), []);

  const confirmDelete = useCallback(() => {
    if (deleteTargetId) {
      deleteMarker(deleteTargetId);
      setDeleteTargetId(null);
    }
  }, [deleteTargetId, deleteMarker]);

  const handleMarkerFocus = useCallback((id) => {
    setFocusedMarkerId(id);
    setTimeout(() => setFocusedMarkerId(null), 1200);
  }, []);

  const markerCount = useMemo(() => markers.length, [markers]);

  return (
    <div className={`app app--${theme}`} data-theme={theme}>
      <Header
        theme={theme}
        onThemeToggle={toggleTheme}
        provinces={provinces}
        selectedProvince={selectedProvince}
        selectedDistrict={selectedDistrict}
        selectedNeighborhood={selectedNeighborhood}
        neighborhoods={neighborhoods}
        neighborhoodsLoading={nbLoading}
        apiLoading={apiLoading}
        onProvinceChange={handleProvinceChange}
        onDistrictChange={handleDistrictChange}
        onNeighborhoodChange={handleNeighborhoodChange}
        markerCount={markerCount}
        onSidebarToggle={() => setIsSidebarOpen((v) => !v)}
        isSidebarOpen={isSidebarOpen}
      />

      <div className="app__body">
        <Sidebar
          markers={markers}
          onMarkerFocus={handleMarkerFocus}
          onMarkerEdit={handleMarkerEdit}
          onMarkerDelete={handleMarkerDelete}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main className="app__main">
          {geoLoading && (
            <LoadingSpinner message="Harita sınır verileri yükleniyor…" />
          )}
          <MapView
            theme={theme}
            provincesData={provincesGeoJSON}
            selectedProvince={selectedProvince}
            selectedDistrict={selectedDistrict}
            selectedNeighborhood={selectedNeighborhood}
            neighborhoods={neighborhoods}
            markers={markers}
            onMapClick={handleMapClick}
            onMarkerEdit={handleMarkerEdit}
            onMarkerDelete={handleMarkerDelete}
            focusedMarkerId={focusedMarkerId}
          />
        </main>
      </div>

      <MarkerModal
        isOpen={isMarkerModalOpen}
        onClose={() => {
          setIsMarkerModalOpen(false);
          setPendingLatLng(null);
          setEditingMarker(null);
        }}
        onSave={handleMarkerSave}
        editingMarker={editingMarker}
        pendingLatLng={pendingLatLng}
      />

      <ConfirmModal
        isOpen={!!deleteTargetId}
        message="Bu işareti silmek istediğinizden emin misiniz? Bu işlem geri alınamaz."
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};

export default App;
