import { useState, useCallback } from 'react';
import {
  getExportParams,
  exportAreaAsImage,
  fetchNeighborhoodBoundaries,
} from '../../utils/tileExport';

const QUALITY = [
  {
    zoom: 15,
    label: 'Standart',
    sub: '~4 000 px · hızlı',
    color: '#6366f1',
  },
  {
    zoom: 16,
    label: 'Yüksek',
    sub: '~8 000 px · iyi baskı',
    color: '#0ea5e9',
  },
  {
    zoom: 17,
    label: 'Ultra HD',
    sub: '~16 000 px · poster',
    color: '#10b981',
    default: true,
  },
  {
    zoom: 18,
    label: 'Süper HD',
    sub: '~32 000 px · profesyonel',
    color: '#f59e0b',
  },
  {
    zoom: 19,
    label: 'Maksimum',
    sub: '~64 000 px · muhteşem detay',
    color: '#ef4444',
  },
];

const ExportPanel = ({
  selectedProvince,
  selectedDistrict,
  selectedNeighborhood,
  provincesGeoJSON,
  markers = [],
  neighborhoods = [],
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [zoom, setZoom] = useState(17);
  const [progress, setProgress] = useState(null); // null | { phase, value }
  const [error, setError] = useState(null);

  const selectedName =
    selectedNeighborhood?.name ||
    selectedDistrict?.name ||
    selectedProvince?.name;

  // Build readable subtitle (parent hierarchy)
  const subtitle = (() => {
    const parts = [];
    if (selectedNeighborhood) {
      if (selectedDistrict) parts.push(selectedDistrict.name);
      if (selectedProvince)  parts.push(selectedProvince.name);
    } else if (selectedDistrict) {
      if (selectedProvince) parts.push(selectedProvince.name);
    } else if (selectedProvince) {
      parts.push('Türkiye');
    }
    return parts.join(' › ');
  })();

  const exportDate = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric', month: 'long', year: 'numeric',
  });

  const handleExport = useCallback(async () => {
    setProgress({ phase: 'init', value: 0 });
    setError(null);

    try {
      const params = await getExportParams({
        selectedProvince,
        selectedDistrict,
        selectedNeighborhood,
        provincesGeoJSON,
        requestedZoom: zoom,
      });

      if (!params) {
        setError('Bu alan için sınır verisi bulunamadı. İnternet bağlantısını kontrol edin.');
        setProgress(null);
        return;
      }

      // ── Fetch neighbourhood boundaries when a district is selected ──
      let neighborhoodBoundaries = [];
      if (selectedDistrict && neighborhoods.length > 0) {
        try {
          neighborhoodBoundaries = await fetchNeighborhoodBoundaries(
            neighborhoods,
            selectedDistrict.name,
            selectedProvince?.name,
            setProgress,
          );
        } catch { /* silently skip if this step fails */ }
      }

      const actualZoom = params.zoom;
      const canvas = await exportAreaAsImage({
        ...params,
        title: selectedName,
        subtitle,
        exportDate,
        onProgress: setProgress,
        markers,
        neighborhoodBoundaries,
      });

      canvas.toBlob(
        (blob) => {
          if (!blob) { setError('Canvas dışa aktarılamadı.'); setProgress(null); return; }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${selectedName}_zoom${actualZoom}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          setProgress(null);
          setIsOpen(false);
        },
        'image/png',
        1.0
      );
    } catch (err) {
      setError(`Hata: ${err.message}`);
      setProgress(null);
    }
  }, [selectedProvince, selectedDistrict, selectedNeighborhood, provincesGeoJSON, zoom, selectedName, subtitle, exportDate, markers, neighborhoods]);

  if (!selectedName) return null;

  const progressPct =
    progress?.phase === 'tiles'
      ? Math.round(progress.value * 100)
      : progress?.phase === 'done'
      ? 100
      : 5;

  const progressLabel =
    progress?.phase === 'init'
      ? 'Sınır verisi alınıyor…'
      : progress?.phase === 'neighborhoods'
      ? `Mahalle sınırları alınıyor… %${Math.round((progress.value ?? 0) * 100)}`
      : progress?.phase === 'tiles'
      ? `Harita karoları yükleniyor… %${progressPct}`
      : progress?.phase === 'done'
      ? 'Tamamlandı!'
      : '';

  return (
    <>
      <button
        className="export-fab"
        onClick={() => setIsOpen(true)}
        title={`"${selectedName}" alanını dışa aktar`}
      >
        <span className="export-fab__icon">🖨️</span>
        <span className="export-fab__label">Dışa Aktar</span>
      </button>

      {isOpen && (
        <div
          className="export-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !progress) setIsOpen(false);
          }}
        >
          <div className="export-modal" role="dialog" aria-modal="true">
            <div className="export-modal__header">
              <h3 className="export-modal__title">🖨️ Harita Dışa Aktar</h3>
              <button
                className="export-modal__close"
                onClick={() => !progress && setIsOpen(false)}
                disabled={!!progress}
              >
                ✕
              </button>
            </div>

            <div className="export-modal__body">
              <div className="export-area-badge">
                <span>📍 {selectedName}</span>
              </div>

              <p className="export-section-label">Çözünürlük</p>
              <div className="export-quality-grid">
                {QUALITY.map((q) => (
                  <button
                    key={q.zoom}
                    className={`eq-btn ${zoom === q.zoom ? 'eq-btn--active' : ''}`}
                    style={zoom === q.zoom ? { borderColor: q.color, background: `${q.color}18` } : {}}
                    onClick={() => setZoom(q.zoom)}
                    disabled={!!progress}
                  >
                    <span
                      className="eq-btn__dot"
                      style={{ background: q.color }}
                    />
                    <span className="eq-btn__label">{q.label}</span>
                    <small className="eq-btn__sub">{q.sub}</small>
                  </button>
                ))}
              </div>

              <p className="export-hint">
                💡 Görüntü, seçili alana göre <strong>2× yüksek çözünürlükte</strong> üretilir;
                tüm yazılar, sınırlar ve iğneler keskin çıkar.
                İlçe seçiliyse mahalleler otomatik renklenir (~25 sn).
                {selectedDistrict && neighborhoods.length > 25 && (
                  <> <strong>{neighborhoods.length} mahalle</strong> var; ilk 25 tanesi renklenir.</>
                )}
              </p>

              {error && <p className="export-error">{error}</p>}

              {progress && (
                <div className="export-progress">
                  <div className="export-progress__track">
                    <div
                      className="export-progress__fill"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="export-progress__label">{progressLabel}</p>
                </div>
              )}
            </div>

            <div className="export-modal__footer">
              <button
                className="btn btn--secondary"
                onClick={() => setIsOpen(false)}
                disabled={!!progress}
              >
                İptal
              </button>
              <button
                className="btn btn--primary"
                onClick={handleExport}
                disabled={!!progress}
              >
                {progress ? '⏳ İşleniyor…' : '⬇️ PNG İndir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ExportPanel;
