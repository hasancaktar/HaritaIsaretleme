import L from 'leaflet';

export const getBoundsFromGeoJSON = (geoJsonData) => {
  try {
    const layer = L.geoJSON(geoJsonData);
    return layer.getBounds();
  } catch {
    return null;
  }
};

export const findFeatureByName = (features, name, nameField = 'name') => {
  if (!features) return null;
  return features.find(
    (f) => f.properties[nameField]?.toLowerCase() === name?.toLowerCase()
  );
};

export const extractProvinces = (geoJsonData) => {
  if (!geoJsonData?.features) return [];
  const names = geoJsonData.features
    .map((f) => f.properties?.name || f.properties?.NAME_1 || f.properties?.il)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'tr'));
  return [...new Set(names)];
};

export const extractDistrictsByProvince = (districtsData, provinceName) => {
  if (!districtsData?.features || !provinceName) return [];
  const names = districtsData.features
    .filter((f) => f.properties?.province?.toLowerCase() === provinceName?.toLowerCase())
    .map((f) => f.properties?.name)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'tr'));
  return [...new Set(names)];
};
