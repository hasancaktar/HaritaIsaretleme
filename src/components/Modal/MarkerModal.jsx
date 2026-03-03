import { useState, useEffect, useCallback } from 'react';
import { CATEGORIES, CATEGORY_COLORS, CATEGORY_ICONS } from '../../utils/constants';

const INITIAL_FORM = {
  title: '',
  category: CATEGORIES.CUSTOM,
  description: '',
};

const MarkerModal = ({ isOpen, onClose, onSave, editingMarker, pendingLatLng }) => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      if (editingMarker) {
        setForm({
          title: editingMarker.title || '',
          category: editingMarker.category || CATEGORIES.CUSTOM,
          description: editingMarker.description || '',
        });
      } else {
        setForm(INITIAL_FORM);
      }
      setErrors({});
    }
  }, [isOpen, editingMarker]);

  const validate = () => {
    const newErrors = {};
    if (!form.title.trim()) newErrors.title = 'Başlık zorunludur.';
    if (form.title.trim().length > 100) newErrors.title = 'Başlık en fazla 100 karakter olabilir.';
    if (form.description.length > 500) newErrors.description = 'Açıklama en fazla 500 karakter olabilir.';
    return newErrors;
  };

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();
      const newErrors = validate();
      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      const data = {
        title: form.title.trim(),
        category: form.category,
        description: form.description.trim(),
      };

      if (editingMarker) {
        onSave({ ...editingMarker, ...data });
      } else if (pendingLatLng) {
        onSave({ ...data, lat: pendingLatLng.lat, lng: pendingLatLng.lng });
      }
    },
    [form, editingMarker, pendingLatLng, onSave]
  );

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal__header">
          <h2 id="modal-title" className="modal__title">
            {editingMarker ? '✏️ İşareti Düzenle' : '📍 Yeni İşaret Ekle'}
          </h2>
          {pendingLatLng && !editingMarker && (
            <p className="modal__coords">
              {pendingLatLng.lat.toFixed(5)}, {pendingLatLng.lng.toFixed(5)}
            </p>
          )}
          <button className="modal__close" onClick={onClose} aria-label="Kapat">✕</button>
        </div>

        <form className="modal__form" onSubmit={handleSubmit}>
          <div className={`form-group ${errors.title ? 'form-group--error' : ''}`}>
            <label className="form-label" htmlFor="marker-title">Başlık *</label>
            <input
              id="marker-title"
              type="text"
              className="form-input"
              placeholder="İşaret başlığı girin..."
              value={form.title}
              onChange={handleChange('title')}
              maxLength={100}
              autoFocus
            />
            {errors.title && <span className="form-error">{errors.title}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">Kategori</label>
            <div className="category-grid">
              {Object.values(CATEGORIES).map((cat) => {
                const color = CATEGORY_COLORS[cat];
                const isSelected = form.category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`category-option ${isSelected ? 'category-option--selected' : ''}`}
                    style={
                      isSelected
                        ? { background: color, borderColor: color, color: '#fff' }
                        : { borderColor: color + '60' }
                    }
                    onClick={() => setForm((prev) => ({ ...prev, category: cat }))}
                  >
                    <span className="category-option__icon">{CATEGORY_ICONS[cat]}</span>
                    <span className="category-option__label">{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`form-group ${errors.description ? 'form-group--error' : ''}`}>
            <label className="form-label" htmlFor="marker-description">Açıklama</label>
            <textarea
              id="marker-description"
              className="form-textarea"
              placeholder="İsteğe bağlı açıklama..."
              value={form.description}
              onChange={handleChange('description')}
              rows={3}
              maxLength={500}
            />
            <span className="char-count">{form.description.length}/500</span>
            {errors.description && <span className="form-error">{errors.description}</span>}
          </div>

          <div className="modal__actions">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              İptal
            </button>
            <button type="submit" className="btn btn--primary">
              {editingMarker ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MarkerModal;
