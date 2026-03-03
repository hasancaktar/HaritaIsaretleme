import { memo } from 'react';
import { GeoJSON } from 'react-leaflet';
import { HIGHLIGHT_STYLE } from '../../utils/constants';

/**
 * Only renders the boundary of the SELECTED province.
 * When nothing is selected, nothing is drawn — no floating oval outlines.
 */
const BoundaryLayer = memo(({ provincesData, selectedProvinceName }) => {
  if (!provincesData?.features || !selectedProvinceName) return null;

  const feature = provincesData.features.find(
    (f) =>
      (f.properties?.name || '')
        .toLowerCase() === selectedProvinceName.toLowerCase()
  );

  if (!feature) return null;

  return (
    <GeoJSON
      key={selectedProvinceName}
      data={{ type: 'FeatureCollection', features: [feature] }}
      style={HIGHLIGHT_STYLE}
      onEachFeature={(_, layer) => {
        layer.bindTooltip(selectedProvinceName, {
          permanent: false,
          direction: 'center',
          className: 'boundary-tooltip',
        });
      }}
    />
  );
});

BoundaryLayer.displayName = 'BoundaryLayer';
export default BoundaryLayer;
