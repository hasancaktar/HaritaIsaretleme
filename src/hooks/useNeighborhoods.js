import { useState, useCallback, useRef } from 'react';

const API_BASE = 'https://api.turkiyeapi.dev/v1';
const _cache = {};

export const useNeighborhoods = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const activeId = useRef(null);

  const fetch = useCallback(async (districtId) => {
    if (!districtId) return;

    // Return cached result immediately
    if (_cache[districtId]) {
      setItems(_cache[districtId]);
      return;
    }

    activeId.current = districtId;
    setLoading(true);
    setItems([]);

    try {
      const res = await window.fetch(`${API_BASE}/districts/${districtId}`);
      if (!res.ok) throw new Error(`API ${res.status}`);
      const json = await res.json();
      const d = json.data || {};

      const merged = [
        ...(d.neighborhoods || []).map((n) => ({ ...n, type: 'mahalle' })),
        ...(d.villages || []).map((v) => ({ ...v, type: 'köy' })),
      ].sort((a, b) => a.name.localeCompare(b.name, 'tr'));

      _cache[districtId] = merged;

      if (activeId.current === districtId) {
        setItems(merged);
      }
    } catch {
      if (activeId.current === districtId) setItems([]);
    } finally {
      if (activeId.current === districtId) setLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    activeId.current = null;
    setItems([]);
    setLoading(false);
  }, []);

  return { items, loading, fetchNeighborhoods: fetch, clearNeighborhoods: clear };
};
