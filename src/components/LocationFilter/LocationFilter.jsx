import { memo } from 'react';

const LocationFilter = memo(({
  provinces,
  selectedProvince,
  selectedDistrict,
  selectedNeighborhood,
  neighborhoods,
  neighborhoodsLoading,
  onProvinceChange,
  onDistrictChange,
  onNeighborhoodChange,
  apiLoading,
}) => {
  const districts = selectedProvince?.districts || [];

  const handleReset = () => {
    onProvinceChange(null);
    onDistrictChange(null);
    onNeighborhoodChange(null);
  };

  return (
    <div className="location-filter">
      {/* ── İl ─────────────────────────────────── */}
      <div className="location-filter__group">
        <label className="location-filter__label" htmlFor="province-select">
          🗺️ İl
        </label>
        <select
          id="province-select"
          className="location-filter__select"
          value={selectedProvince?.id || ''}
          onChange={(e) => onProvinceChange(e.target.value ? parseInt(e.target.value) : null)}
          disabled={apiLoading}
        >
          <option value="">{apiLoading ? 'Yükleniyor…' : 'Tüm İller'}</option>
          {provinces.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {/* ── İlçe ────────────────────────────────── */}
      {selectedProvince && (
        <div className="location-filter__group">
          <label className="location-filter__label" htmlFor="district-select">
            🏘️ İlçe
          </label>
          <select
            id="district-select"
            className="location-filter__select"
            value={selectedDistrict?.id || ''}
            onChange={(e) =>
              onDistrictChange(e.target.value ? parseInt(e.target.value) : null)
            }
          >
            <option value="">Tüm İlçeler</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* ── Mahalle / Köy ───────────────────────── */}
      {selectedDistrict && (
        <div className="location-filter__group">
          <label className="location-filter__label" htmlFor="neighborhood-select">
            🏠 Mahalle / Köy
          </label>
          <select
            id="neighborhood-select"
            className="location-filter__select"
            value={selectedNeighborhood?.id || ''}
            onChange={(e) => {
              if (!e.target.value) {
                onNeighborhoodChange(null);
                return;
              }
              const found = neighborhoods.find(
                (n) => n.id === parseInt(e.target.value)
              );
              if (found) onNeighborhoodChange(found);
            }}
            disabled={neighborhoodsLoading}
          >
            <option value="">
              {neighborhoodsLoading
                ? 'Yükleniyor…'
                : `Tüm Mahalle / Köyler (${neighborhoods.length})`}
            </option>
            {!neighborhoodsLoading &&
              neighborhoods.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                  {n.type === 'köy' ? ' 🌿' : ''}
                </option>
              ))}
          </select>
        </div>
      )}

      {/* ── Temizle ─────────────────────────────── */}
      {(selectedProvince || selectedDistrict || selectedNeighborhood) && (
        <button
          className="location-filter__reset"
          onClick={handleReset}
          title="Tüm seçimleri temizle"
        >
          ✕ Temizle
        </button>
      )}
    </div>
  );
});

LocationFilter.displayName = 'LocationFilter';
export default LocationFilter;
