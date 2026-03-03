const ConfirmModal = ({ isOpen, message, onConfirm, onCancel }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal modal--sm" role="dialog" aria-modal="true">
        <div className="modal__header">
          <h2 className="modal__title">⚠️ Onayla</h2>
        </div>
        <div className="modal__body">
          <p>{message || 'Bu işareti silmek istediğinizden emin misiniz?'}</p>
        </div>
        <div className="modal__actions">
          <button className="btn btn--secondary" onClick={onCancel}>
            İptal
          </button>
          <button className="btn btn--danger" onClick={onConfirm}>
            Sil
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
