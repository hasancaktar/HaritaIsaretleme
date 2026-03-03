# 🗺️ Türkiye Harita İşaretleme Uygulaması

Production-ready interactive Turkey map application built with React + Leaflet.

## Features

- 🗺️ Interactive Turkey map with province boundaries
- 📍 Click anywhere to add markers (Person, Metro, School, Custom)
- 💾 All data persisted in localStorage (no backend needed)
- 🔍 Sidebar with search & category filter
- 🌓 Dark / Light theme toggle
- 📱 Fully responsive (mobile compatible)
- 🔵 Marker clustering when zoomed out
- 🎯 Click province in dropdown to zoom & highlight boundary
- ✏️ Edit & delete markers via popup or sidebar

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`

## Build for Production

```bash
npm run build
npm run preview
```

## Project Structure

```
src/
├── components/
│   ├── Map/            # MapView, BoundaryLayer, MarkerLayer, MapClickHandler
│   ├── Sidebar/        # Sidebar with search & filter
│   ├── Modal/          # MarkerModal (add/edit), ConfirmModal
│   ├── LocationFilter/ # Province dropdown
│   └── UI/             # Header, ThemeToggle, LoadingSpinner
├── hooks/
│   ├── useMarkers.js   # CRUD for markers with localStorage
│   ├── useLocalStorage.js
│   ├── useGeoJSON.js   # Lazy fetch for GeoJSON
│   └── useTheme.js     # Dark/light theme
├── utils/
│   ├── constants.js    # App-wide constants
│   ├── markerIcons.js  # Dynamic SVG Leaflet icons per category
│   └── geoUtils.js     # GeoJSON helpers
├── App.jsx
├── main.jsx
└── index.css
```

## GeoJSON Data

Sample provinces are located at `public/data/turkey-provinces.json` (20 major provinces).

For full Turkey data with all 81 provinces + districts, download from:
- https://github.com/alpers/Turkey-Maps-GeoJSON
- https://github.com/yasirbarlas/Turkey-Maps-GeoJSON

Replace `public/data/turkey-provinces.json` with the full dataset. The app auto-reads
the `name` or `NAME_1` property from each feature for the province selector.

## Tech Stack

| Package | Version | Purpose |
|---|---|---|
| React | 19 | UI framework |
| react-leaflet | 5 | Leaflet React wrapper |
| leaflet | 1.9 | Map rendering |
| leaflet.markercluster | 1.5 | Marker clustering |
| lucide-react | latest | Icons |
| Vite | 7 | Build tool |

## Future Backend Integration

All data operations go through `src/hooks/useMarkers.js`. To switch from localStorage
to a REST API, replace the `useLocalStorage` calls with `fetch`/`axios` calls.
The component interfaces remain unchanged.
