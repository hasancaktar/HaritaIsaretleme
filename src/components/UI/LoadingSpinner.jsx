const LoadingSpinner = ({ message = 'Yükleniyor...' }) => (
  <div className="loading-overlay">
    <div className="loading-card">
      <div className="spinner" />
      <p className="loading-text">{message}</p>
    </div>
  </div>
);

export default LoadingSpinner;
