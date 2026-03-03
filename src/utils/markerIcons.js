import L from 'leaflet';
import { CATEGORY_COLORS } from './constants';

const svgIcon = (color, emoji) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 52" width="40" height="52">
  <defs>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="rgba(0,0,0,0.4)"/>
    </filter>
  </defs>
  <path
    d="M20 2C11.163 2 4 9.163 4 18c0 10.664 14.188 27.02 15.158 28.113a1.1 1.1 0 0 0 1.684 0C21.812 45.02 36 28.664 36 18 36 9.163 28.837 2 20 2z"
    fill="${color}"
    filter="url(#shadow)"
    stroke="white"
    stroke-width="2"
  />
  <text x="20" y="23" text-anchor="middle" dominant-baseline="middle" font-size="16">${emoji}</text>
</svg>`;

const iconCache = {};

export const createMarkerIcon = (category, color) => {
  const cacheKey = `${category}_${color}`;
  if (iconCache[cacheKey]) return iconCache[cacheKey];

  const emojiMap = {
    'Kişi': '👤',
    'Metro': '🚇',
    'Okul': '🏫',
    'Özel': '📍',
  };

  const emoji = emojiMap[category] || '📍';
  const svgString = svgIcon(color, emoji);
  const blob = new Blob([svgString], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);

  const icon = L.icon({
    iconUrl: url,
    iconSize: [40, 52],
    iconAnchor: [20, 52],
    popupAnchor: [0, -52],
  });

  iconCache[cacheKey] = icon;
  return icon;
};

export const getIconForCategory = (category) => {
  const color = CATEGORY_COLORS[category] || '#f59e0b';
  return createMarkerIcon(category, color);
};
