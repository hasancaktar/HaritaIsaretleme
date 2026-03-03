import { useState, useMemo, memo } from 'react';
import { CATEGORIES, CATEGORY_COLORS, CATEGORY_ICONS } from '../../utils/constants';

const Sidebar = memo(({ markers, onMarkerFocus, onMarkerEdit, onMarkerDelete, isOpen, onClose }) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const filtered = useMemo(() => {
    return markers.filter((m) => {
      const matchSearch = m.title.toLowerCase().includes(search.toLowerCase());
      const matchCat = !categoryFilter || m.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [markers, search, categoryFilter]);

  const categoryOptions = Object.values(CATEGORIES);

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
      <div className="sidebar__header">
        <h2 className="sidebar__title">
          <span>📌</span> İşaretler
          <span className="sidebar__count">{markers.length}</span>
        </h2>
        <button className="sidebar__close" onClick={onClose} aria-label="Kapat">
          ✕
        </button>
      </div>

      <div className="sidebar__filters">
        <div className="search-box">
          <span className="search-box__icon">🔍</span>
          <input
            type="text"
            className="search-box__input"
            placeholder="Başlık ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              className="search-box__clear"
              onClick={() => setSearch('')}
              aria-label="Temizle"
            >
              ✕
            </button>
          )}
        </div>

        <div className="category-filter">
          <button
            className={`category-btn ${!categoryFilter ? 'category-btn--active' : ''}`}
            onClick={() => setCategoryFilter('')}
          >
            Tümü
          </button>
          {categoryOptions.map((cat) => (
            <button
              key={cat}
              className={`category-btn ${categoryFilter === cat ? 'category-btn--active' : ''}`}
              onClick={() => setCategoryFilter(cat === categoryFilter ? '' : cat)}
              style={
                categoryFilter === cat
                  ? { background: CATEGORY_COLORS[cat], color: '#fff', borderColor: CATEGORY_COLORS[cat] }
                  : {}
              }
            >
              {CATEGORY_ICONS[cat]} {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="sidebar__list">
        {filtered.length === 0 ? (
          <div className="sidebar__empty">
            <span>📭</span>
            <p>{markers.length === 0 ? 'Henüz işaret yok.' : 'Eşleşen işaret bulunamadı.'}</p>
          </div>
        ) : (
          filtered.map((marker) => (
            <MarkerCard
              key={marker.id}
              marker={marker}
              onFocus={onMarkerFocus}
              onEdit={onMarkerEdit}
              onDelete={onMarkerDelete}
            />
          ))
        )}
      </div>
    </aside>
  );
});

const MarkerCard = memo(({ marker, onFocus, onEdit, onDelete }) => {
  const color = CATEGORY_COLORS[marker.category] || '#f59e0b';
  const icon = CATEGORY_ICONS[marker.category] || '📍';

  return (
    <div
      className="marker-card"
      style={{ borderLeftColor: color }}
      onClick={() => onFocus(marker.id)}
    >
      <div className="marker-card__header">
        <span className="marker-card__icon">{icon}</span>
        <div className="marker-card__info">
          <h4 className="marker-card__title">{marker.title}</h4>
          <span className="marker-card__category" style={{ color }}>
            {marker.category}
          </span>
        </div>
      </div>
      {marker.description && (
        <p className="marker-card__description">{marker.description}</p>
      )}
      <div className="marker-card__footer">
        <span className="marker-card__date">
          {new Date(marker.createdAt).toLocaleDateString('tr-TR')}
        </span>
        <div className="marker-card__actions">
          <button
            className="icon-btn icon-btn--edit"
            onClick={(e) => { e.stopPropagation(); onEdit(marker); }}
            title="Düzenle"
          >
            ✏️
          </button>
          <button
            className="icon-btn icon-btn--delete"
            onClick={(e) => { e.stopPropagation(); onDelete(marker.id); }}
            title="Sil"
          >
            🗑️
          </button>
        </div>
      </div>
    </div>
  );
});

MarkerCard.displayName = 'MarkerCard';
Sidebar.displayName = 'Sidebar';

export default Sidebar;
