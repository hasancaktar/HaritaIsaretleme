/**
 * Geocode a Turkish administrative place using Nominatim (OSM).
 * Returns { lat, lng, bounds } or null.
 * Nominatim requires max 1 req/s; since this is user-triggered it's fine.
 */
export const geocodePlace = async ({ neighborhood, district, province }) => {
  const parts = [neighborhood, district, province, 'Türkiye'].filter(Boolean);
  const q = parts.join(', ');

  try {
    const url =
      `https://nominatim.openstreetmap.org/search` +
      `?format=json&q=${encodeURIComponent(q)}&limit=1&accept-language=tr` +
      `&addressdetails=0`;

    const res = await fetch(url, {
      headers: { 'User-Agent': 'HaritaIsaretleme/1.0' },
    });
    if (!res.ok) return null;

    const data = await res.json();
    if (!data.length) return null;

    const item = data[0];
    const bb = item.boundingbox; // [minLat, maxLat, minLng, maxLng]
    return {
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      bounds: bb
        ? [
            [parseFloat(bb[0]), parseFloat(bb[2])],
            [parseFloat(bb[1]), parseFloat(bb[3])],
          ]
        : null,
    };
  } catch {
    return null;
  }
};
