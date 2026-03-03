import { useEffect, useRef, memo } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.markercluster/dist/leaflet.markercluster.js';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { getIconForCategory } from '../../utils/markerIcons';
import { CATEGORY_COLORS } from '../../utils/constants';

const MarkerLayer = memo(({ markers, onEdit, onDelete, focusedMarkerId }) => {
  const map = useMap();
  const clusterGroupRef = useRef(null);
  const markerRefs = useRef({});

  useEffect(() => {
    if (!clusterGroupRef.current) {
      clusterGroupRef.current = L.markerClusterGroup({
        chunkedLoading: true,
        maxClusterRadius: 60,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        iconCreateFunction: (cluster) => {
          const count = cluster.getChildCount();
          return L.divIcon({
            html: `<div class="cluster-icon"><span>${count}</span></div>`,
            className: 'custom-cluster',
            iconSize: L.point(44, 44),
          });
        },
      });
      map.addLayer(clusterGroupRef.current);
    }

    return () => {
      if (clusterGroupRef.current) {
        map.removeLayer(clusterGroupRef.current);
        clusterGroupRef.current = null;
      }
    };
  }, [map]);

  useEffect(() => {
    if (!clusterGroupRef.current) return;
    clusterGroupRef.current.clearLayers();
    markerRefs.current = {};

    markers.forEach((marker) => {
      const icon = getIconForCategory(marker.category);
      const color = CATEGORY_COLORS[marker.category] || '#f59e0b';

      const leafletMarker = L.marker([marker.lat, marker.lng], { icon });

      const popupContent = document.createElement('div');
      popupContent.className = 'marker-popup';
      popupContent.innerHTML = `
        <div class="popup-header" style="border-left: 4px solid ${color}">
          <h3 class="popup-title">${escapeHtml(marker.title)}</h3>
          <span class="popup-category" style="background:${color}20;color:${color}">${escapeHtml(marker.category)}</span>
        </div>
        ${marker.description ? `<p class="popup-description">${escapeHtml(marker.description)}</p>` : ''}
        <div class="popup-actions">
          <button class="popup-btn popup-btn-edit" data-id="${marker.id}">✏️ Düzenle</button>
          <button class="popup-btn popup-btn-delete" data-id="${marker.id}">🗑️ Sil</button>
        </div>
        <p class="popup-date">${new Date(marker.createdAt).toLocaleDateString('tr-TR')}</p>
      `;

      popupContent.querySelector('.popup-btn-edit').addEventListener('click', () => {
        onEdit(marker);
      });
      popupContent.querySelector('.popup-btn-delete').addEventListener('click', () => {
        onDelete(marker.id);
      });

      leafletMarker.bindPopup(popupContent, {
        maxWidth: 280,
        minWidth: 200,
        className: 'custom-popup',
      });

      clusterGroupRef.current.addLayer(leafletMarker);
      markerRefs.current[marker.id] = leafletMarker;
    });
  }, [markers, onEdit, onDelete]);

  useEffect(() => {
    if (!focusedMarkerId || !markerRefs.current[focusedMarkerId]) return;
    const leafletMarker = markerRefs.current[focusedMarkerId];
    const latlng = leafletMarker.getLatLng();
    map.flyTo(latlng, 15, { duration: 0.8 });
    setTimeout(() => {
      clusterGroupRef.current?.zoomToShowLayer(leafletMarker, () => {
        leafletMarker.openPopup();
      });
    }, 900);
  }, [focusedMarkerId, map]);

  return null;
});

const escapeHtml = (str) => {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

MarkerLayer.displayName = 'MarkerLayer';
export default MarkerLayer;
