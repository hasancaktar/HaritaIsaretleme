import { memo } from 'react';
import ThemeToggle from './ThemeToggle';
import LocationFilter from '../LocationFilter/LocationFilter';

const Header = memo(({
  theme,
  onThemeToggle,
  // API data
  provinces,
  selectedProvince,
  selectedDistrict,
  selectedNeighborhood,
  neighborhoods,
  neighborhoodsLoading,
  apiLoading,
  // Handlers
  onProvinceChange,
  onDistrictChange,
  onNeighborhoodChange,
  // Other
  markerCount,
  onSidebarToggle,
  isSidebarOpen,
}) => {
  return (
    <header className="header">
      <div className="header__left">
        <button
          className={`sidebar-toggle ${isSidebarOpen ? 'sidebar-toggle--active' : ''}`}
          onClick={onSidebarToggle}
          aria-label="Kenar çubuğunu aç/kapat"
        >
          <span />
          <span />
          <span />
        </button>
        <div className="header__brand">
          <span className="header__logo">🗺️</span>
          <div>
            <h1 className="header__title">Türkiye Harita</h1>
            <p className="header__subtitle">İşaretleme Uygulaması</p>
          </div>
        </div>
      </div>

      <div className="header__center">
        <LocationFilter
          provinces={provinces}
          selectedProvince={selectedProvince}
          selectedDistrict={selectedDistrict}
          selectedNeighborhood={selectedNeighborhood}
          neighborhoods={neighborhoods}
          neighborhoodsLoading={neighborhoodsLoading}
          apiLoading={apiLoading}
          onProvinceChange={onProvinceChange}
          onDistrictChange={onDistrictChange}
          onNeighborhoodChange={onNeighborhoodChange}
        />
      </div>

      <div className="header__right">
        <div className="header__stats">
          <span className="header__stat">
            📍 <strong>{markerCount}</strong> işaret
          </span>
        </div>
        <ThemeToggle theme={theme} onToggle={onThemeToggle} />
      </div>
    </header>
  );
});

Header.displayName = 'Header';
export default Header;
