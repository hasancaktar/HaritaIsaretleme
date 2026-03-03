import { useState, useEffect } from 'react';

const API_BASE = 'https://api.turkiyeapi.dev/v1';

// Module-level cache so data is never re-fetched during the session
let _cache = null;

export const useTurkiyeAPI = () => {
  const [provinces, setProvinces] = useState(_cache || []);
  const [loading, setLoading] = useState(!_cache);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (_cache) return;

    let cancelled = false;
    const fetch81Provinces = async () => {
      setLoading(true);
      try {
        // The API returns max 100 records per request; Turkey has 81 provinces
        const res = await fetch(`${API_BASE}/provinces?limit=100`);
        if (!res.ok) throw new Error(`API ${res.status}`);
        const json = await res.json();
        const data = (json.data || []).sort((a, b) =>
          a.name.localeCompare(b.name, 'tr')
        );
        _cache = data;
        if (!cancelled) setProvinces(data);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetch81Provinces();
    return () => { cancelled = true; };
  }, []);

  return { provinces, loading, error };
};
