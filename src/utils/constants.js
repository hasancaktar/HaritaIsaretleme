export const TURKEY_CENTER = [39.0, 35.0];
export const TURKEY_DEFAULT_ZOOM = 6;
export const TURKEY_MIN_ZOOM = 5;
export const TURKEY_MAX_ZOOM = 18;

export const LOCALSTORAGE_KEY = 'harita_markers';
export const THEME_KEY = 'harita_theme';

export const CATEGORIES = {
  PERSON: 'Kişi',
  METRO: 'Metro',
  SCHOOL: 'Okul',
  CUSTOM: 'Özel',
};

export const CATEGORY_COLORS = {
  [CATEGORIES.PERSON]: '#3b82f6',
  [CATEGORIES.METRO]: '#8b5cf6',
  [CATEGORIES.SCHOOL]: '#10b981',
  [CATEGORIES.CUSTOM]: '#f59e0b',
};

export const CATEGORY_ICONS = {
  [CATEGORIES.PERSON]: '👤',
  [CATEGORIES.METRO]: '🚇',
  [CATEGORIES.SCHOOL]: '🏫',
  [CATEGORIES.CUSTOM]: '📍',
};

export const BOUNDARY_STYLE = {
  color: '#64748b',
  weight: 1.5,
  opacity: 0.7,
  fillColor: 'transparent',
  fillOpacity: 0,
};

export const HIGHLIGHT_STYLE = {
  color: '#3b82f6',
  weight: 3,
  opacity: 1,
  fillColor: '#3b82f6',
  fillOpacity: 0.08,
};

export const DISTRICT_STYLE = {
  color: '#0ea5e9',
  weight: 1.5,
  opacity: 0.8,
  fillColor: 'transparent',
  fillOpacity: 0,
  dashArray: '4 3',
};

export const DISTRICT_HIGHLIGHT_STYLE = {
  color: '#0ea5e9',
  weight: 3,
  opacity: 1,
  fillColor: '#0ea5e9',
  fillOpacity: 0.1,
  dashArray: null,
};
