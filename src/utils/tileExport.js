/**
 * Tile-based high-resolution map export utility.
 *
 * Strategy:
 *  1. Determine the tile range (x,y) at the requested zoom for the bounding box
 *  2. Fetch every tile via fetch() + blob URL (avoids canvas CORS taint)
 *  3. Composite tiles onto an <canvas>
 *  4. Draw the GeoJSON boundary polygon on top
 *  5. Add title + OSM attribution
 *  6. Return the finished <canvas>
 */

// ── Slippy Map tile math ───────────────────────────────────────────────────

export const latlngToTile = (lat, lng, zoom) => {
  const n = 2 ** zoom;
  const x = Math.floor((n * (lng + 180)) / 360);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    (n *
      (1 -
        Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI)) /
      2
  );
  return { x: Math.max(0, Math.min(x, n - 1)), y: Math.max(0, Math.min(y, n - 1)) };
};

export const latlngToCanvasPixel = (lat, lng, zoom, tileMinX, tileMinY) => {
  const n = 2 ** zoom;
  const px = ((n * (lng + 180)) / 360 - tileMinX) * 256;
  const latRad = (lat * Math.PI) / 180;
  const py =
    ((n *
      (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI)) /
      2 -
      tileMinY) *
    256;
  return { x: px, y: py };
};

const boundsToTileRange = (minLat, maxLat, minLng, maxLng, zoom) => {
  const tl = latlngToTile(maxLat, minLng, zoom);
  const br = latlngToTile(minLat, maxLng, zoom);
  return { minX: tl.x, maxX: br.x, minY: tl.y, maxY: br.y };
};

// ── Tile fetching ──────────────────────────────────────────────────────────

const loadImage = (blobUrl) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload  = () => { URL.revokeObjectURL(blobUrl); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(null); };
    img.src = blobUrl;
  });

const fetchOneTile = async (x, y, zoom, attempt = 0) => {
  // Rotate between three OSM subdomains
  const s = ['a', 'b', 'c'][(x + attempt) % 3];
  const url = `https://${s}.tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
  try {
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    return await loadImage(URL.createObjectURL(blob));
  } catch {
    // One retry on a different subdomain
    if (attempt === 0) {
      await new Promise(r => setTimeout(r, 400));
      return fetchOneTile(x, y, zoom, 1);
    }
    return null;
  }
};

const fetchTilesBatched = async (tiles, batchSize = 16, onProgress) => {
  const results = new Array(tiles.length).fill(null);
  for (let i = 0; i < tiles.length; i += batchSize) {
    const batch = tiles.slice(i, i + batchSize);
    const settled = await Promise.all(
      batch.map((t, j) =>
        fetchOneTile(t.x, t.y, t.zoom).then(img => { results[i + j] = img; })
      )
    );
    void settled;
    onProgress?.((i + batch.length) / tiles.length);
  }
  return results;
};

// ── Category colours (must match constants.js) ────────────────────────────

const CAT_COLOR = {
  'Kişi':  '#3b82f6',
  'Metro': '#8b5cf6',
  'Okul':  '#10b981',
  'Özel':  '#f59e0b',
};

const CAT_LABEL = {
  'Kişi':  'Kişi',
  'Metro': 'Metro',
  'Okul':  'Okul',
  'Özel':  'Özel',
};

const markerColor = (cat) => CAT_COLOR[cat] || '#ef4444';

// ── Neighbourhood colour palette ──────────────────────────────────────────

const HOOD_PALETTE = [
  '#ef4444','#f97316','#eab308','#22c55e','#14b8a6',
  '#3b82f6','#8b5cf6','#ec4899','#06b6d4','#84cc16',
  '#f59e0b','#6366f1','#10b981','#f43f5e','#a855f7',
  '#0ea5e9','#d946ef','#0d9488','#b45309','#64748b',
];

// ── Polygon centroid (simple mean of outer ring) ──────────────────────────

const polygonCentroid = (ring) => {
  let lng = 0, lat = 0;
  ring.forEach(([x, y]) => { lng += x; lat += y; });
  return [lng / ring.length, lat / ring.length]; // [lng, lat]
};

// ── Draw neighbourhood fills + labels ────────────────────────────────────

const drawNeighborhoodFills = (ctx, hoods, zoom, startX, startY, cw) => {
  const fs  = Math.max(11, Math.round(cw / 280));
  const lw  = Math.max(1.5, Math.round(zoom - 13));

  hoods.forEach(({ name, geojson }, idx) => {
    if (!geojson) return;
    const color = HOOD_PALETTE[idx % HOOD_PALETTE.length];

    // Collect rings and best centroid ring
    let allRings = [];
    let centroidRing = null;

    if (geojson.type === 'Polygon') {
      allRings = geojson.coordinates;
      centroidRing = geojson.coordinates[0];
    } else if (geojson.type === 'MultiPolygon') {
      geojson.coordinates.forEach(poly => allRings.push(...poly));
      centroidRing = geojson.coordinates.reduce((a, b) =>
        a[0].length > b[0].length ? a : b
      )[0];
    }
    if (!allRings.length) return;

    // Build canvas path from all rings
    const buildPath = () => {
      ctx.beginPath();
      allRings.forEach((ring) => {
        ring.forEach(([lng, lat], i) => {
          const { x, y } = latlngToCanvasPixel(lat, lng, zoom, startX, startY);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        });
        ctx.closePath();
      });
    };

    // Semi-transparent fill
    ctx.save();
    buildPath();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.22;
    ctx.fill('evenodd');
    ctx.restore();

    // Border
    ctx.save();
    buildPath();
    ctx.strokeStyle = color;
    ctx.lineWidth   = lw;
    ctx.lineJoin    = 'round';
    ctx.globalAlpha = 0.80;
    ctx.stroke();
    ctx.restore();

    // Name label at centroid
    if (name && centroidRing) {
      const [cLng, cLat] = polygonCentroid(centroidRing);
      const { x, y } = latlngToCanvasPixel(cLat, cLng, zoom, startX, startY);

      ctx.save();
      ctx.font         = `600 ${fs}px -apple-system,sans-serif`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';

      const tw  = ctx.measureText(name).width;
      const ph  = fs * 0.35;
      const pw  = ph * 1.6;

      // White pill behind text
      ctx.fillStyle    = 'rgba(255,255,255,0.88)';
      ctx.shadowColor  = 'rgba(0,0,0,0.18)';
      ctx.shadowBlur   = fs * 0.6;
      ctx.beginPath();
      ctx.roundRect(x - tw / 2 - pw, y - fs / 2 - ph, tw + pw * 2, fs + ph * 2, (fs + ph * 2) / 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur  = 0;

      // Coloured dot left of text
      ctx.beginPath();
      ctx.arc(x - tw / 2 - pw * 0.2, y, fs * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      // Text
      ctx.fillStyle = '#1a202c';
      ctx.fillText(name, x + pw * 0.15, y);
      ctx.restore();
    }
  });
};

// ── Fetch neighbourhood boundaries (Nominatim, rate-limited) ─────────────

export const fetchNeighborhoodBoundaries = async (
  neighborhoods,
  districtName,
  provinceName,
  onProgress,
) => {
  const MAX   = 25;                     // cap to keep export time reasonable
  const list  = neighborhoods.slice(0, MAX);
  const DELAY = 1150;                   // ms between sequential requests (≈ 1/s)
  const results = [];

  for (let i = 0; i < list.length; i++) {
    onProgress?.({ phase: 'neighborhoods', value: i / list.length });
    try {
      const r = await fetchBoundaryFromNominatim({
        neighborhood: list[i].name,
        district:     districtName,
        province:     provinceName,
      });
      if (r?.geojson) results.push({ name: list[i].name, geojson: r.geojson });
    } catch { /* skip */ }

    if (i < list.length - 1) await new Promise(res => setTimeout(res, DELAY));
  }

  onProgress?.({ phase: 'neighborhoods', value: 1 });
  return results;
};

// ── Marker pin (teardrop) on canvas ──────────────────────────────────────

const drawMarkerPin = (ctx, cx, cy, num, color, size) => {
  ctx.save();

  const r    = size * 0.5;
  const stemH = r * 0.78;
  const headY = cy - stemH; // circle centre sits above the tip point

  // Drop shadow (cast from pin tip)
  ctx.shadowColor   = 'rgba(0,0,0,0.38)';
  ctx.shadowBlur    = r * 0.9;
  ctx.shadowOffsetY = r * 0.28;
  ctx.shadowOffsetX = r * 0.08;

  // White halo circle
  ctx.beginPath();
  ctx.arc(cx, headY, r + r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();

  ctx.shadowColor   = 'transparent';
  ctx.shadowBlur    = 0;
  ctx.shadowOffsetY = 0;
  ctx.shadowOffsetX = 0;

  // Coloured head
  ctx.beginPath();
  ctx.arc(cx, headY, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  // Triangular stem
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.33, headY + r * 0.8);
  ctx.lineTo(cx + r * 0.33, headY + r * 0.8);
  ctx.lineTo(cx, cy + r * 0.08);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  // Outer stem edges — white outline for visibility
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth   = r * 0.14;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.33, headY + r * 0.8);
  ctx.lineTo(cx, cy + r * 0.08);
  ctx.lineTo(cx + r * 0.33, headY + r * 0.8);
  ctx.stroke();
  ctx.restore();

  // Glossy highlight on head
  const gls = ctx.createRadialGradient(cx - r * 0.18, headY - r * 0.26, r * 0.04,
                                        cx - r * 0.18, headY - r * 0.26, r * 0.7);
  gls.addColorStop(0, 'rgba(255,255,255,0.38)');
  gls.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  ctx.arc(cx, headY, r, 0, Math.PI * 2);
  ctx.fillStyle = gls;
  ctx.fill();

  // Number
  ctx.fillStyle    = '#ffffff';
  ctx.font         = `bold ${Math.round(r * 1.08)}px -apple-system,sans-serif`;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor  = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur   = r * 0.2;
  ctx.fillText(String(num), cx, headY + r * 0.05);

  ctx.restore();
};

// ── Legend panel ──────────────────────────────────────────────────────────

const MAX_LEGEND_ITEMS = 30;

// Sizes that depend on canvas width — centralised so header/legend agree
const getScales = (cw) => ({
  headerH : Math.max(92,  Math.round(cw * 0.088)),
  footerH : Math.max(32,  Math.round(cw * 0.026)),
  fs      : Math.max(16,  Math.round(cw / 230)),
});

const drawLegend = (ctx, markers, cw, ch) => {
  if (!markers.length) return;

  const shown  = markers.slice(0, MAX_LEGEND_ITEMS);
  const more   = markers.length - shown.length;
  const sc     = getScales(cw);

  const fs     = sc.fs;
  const lh     = fs * 2.5;
  const pad    = fs * 1.15;
  const bR     = fs * 0.78;
  const legW   = Math.min(cw * 0.26, Math.max(290, fs * 20));

  const hdrH   = fs * 3.2;
  const ftrH   = more ? lh * 0.9 : 0;
  const legH   = hdrH + shown.length * lh + ftrH + pad * 0.4;

  // Vertical centre between header band and footer strip
  const topSafe = sc.headerH + pad;
  const botSafe = ch - sc.footerH - pad;
  const legY    = Math.max(topSafe, Math.min(botSafe - legH, (topSafe + botSafe - legH) / 2));
  const legX    = cw - legW - Math.max(18, cw * 0.014);

  ctx.save();

  // Panel shadow
  ctx.shadowColor   = 'rgba(0,0,0,0.20)';
  ctx.shadowBlur    = fs * 1.6;
  ctx.shadowOffsetX = -fs * 0.12;
  ctx.shadowOffsetY = fs * 0.12;
  ctx.fillStyle     = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(legX, legY, legW, legH, fs * 0.9);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur  = 0;

  // Blue left accent bar
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.roundRect(legX, legY, fs * 0.38, legH, [fs * 0.9, 0, 0, fs * 0.9]);
  ctx.fill();

  // Header background tint
  ctx.fillStyle = '#eff6ff';
  ctx.beginPath();
  ctx.roundRect(legX + fs * 0.38, legY, legW - fs * 0.38, hdrH, [0, fs * 0.9, 0, 0]);
  ctx.fill();

  // Header divider
  ctx.strokeStyle = '#dbeafe';
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(legX + fs * 0.38, legY + hdrH);
  ctx.lineTo(legX + legW, legY + hdrH);
  ctx.stroke();

  // Header title text
  ctx.fillStyle    = '#1e3a8a';
  ctx.font         = `700 ${Math.round(fs * 1.02)}px -apple-system,sans-serif`;
  ctx.textAlign    = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('İŞARETLER', legX + pad, legY + hdrH * 0.5);

  // Count pill
  const cntStr  = String(markers.length);
  ctx.font      = `700 ${Math.round(fs * 0.88)}px sans-serif`;
  const cntW    = ctx.measureText(cntStr).width + fs * 1.1;
  const cntH    = fs * 1.55;
  const cntX    = legX + legW - cntW - pad * 0.6;
  const cntY    = legY + (hdrH - cntH) / 2;
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.roundRect(cntX, cntY, cntW, cntH, cntH / 2);
  ctx.fill();
  ctx.fillStyle    = '#ffffff';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cntStr, cntX + cntW / 2, cntY + cntH / 2);

  // ── Rows ──
  shown.forEach((m, i) => {
    const rowY  = legY + hdrH + i * lh;
    const midY  = rowY + lh * 0.5;
    const color = markerColor(m.category);

    // Zebra stripe
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(239,246,255,0.55)';
      ctx.fillRect(legX + fs * 0.38, rowY, legW - fs * 0.38, lh);
    }

    // Badge
    ctx.beginPath();
    ctx.arc(legX + pad + bR, midY, bR + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(legX + pad + bR, midY, bR, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    ctx.fillStyle    = '#ffffff';
    ctx.font         = `700 ${Math.round(bR * 1.25)}px sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), legX + pad + bR, midY);

    // Title
    const textX   = legX + pad + bR * 2 + pad * 0.75;
    const maxTW   = legW - (textX - legX) - pad * 0.5;
    ctx.font      = `600 ${Math.round(fs * 0.90)}px -apple-system,sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1a202c';

    let title = m.title;
    while (ctx.measureText(title).width > maxTW && title.length > 3) title = title.slice(0, -1);
    if (title !== m.title) title += '…';
    ctx.fillText(title, textX, midY - fs * 0.25);

    // Category label
    ctx.font      = `400 ${Math.round(fs * 0.73)}px sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(CAT_LABEL[m.category] || m.category || '–', textX, midY + fs * 0.72);

    // Row separator
    if (i < shown.length - 1) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth   = 1;
      ctx.beginPath();
      ctx.moveTo(legX + pad * 0.5, rowY + lh);
      ctx.lineTo(legX + legW, rowY + lh);
      ctx.stroke();
    }
  });

  // "… ve X daha" footer line
  if (more) {
    const fy = legY + hdrH + shown.length * lh + ftrH * 0.52;
    ctx.font      = `italic ${Math.round(fs * 0.78)}px sans-serif`;
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(`+ ${more} işaret daha`, legX + legW / 2, fy);
  }

  ctx.restore();
};

// ── Canvas drawing helpers ─────────────────────────────────────────────────

const drawGeometry = (ctx, geometry, zoom, tileMinX, tileMinY) => {
  const drawRing = (ring) => {
    ring.forEach(([lng, lat], i) => {
      const { x, y } = latlngToCanvasPixel(lat, lng, zoom, tileMinX, tileMinY);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  };

  ctx.beginPath();
  if (geometry.type === 'Polygon') {
    geometry.coordinates.forEach(drawRing);
  } else if (geometry.type === 'MultiPolygon') {
    geometry.coordinates.forEach((poly) => poly.forEach(drawRing));
  }

  // Very subtle fill
  ctx.fillStyle = 'rgba(37, 99, 235, 0.05)';
  ctx.fill('evenodd');

  // Bold, clearly visible outline
  const lw = Math.max(4, Math.round(zoom - 11));
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // White halo under the line for contrast on dark tiles
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = lw + 4;
  ctx.stroke();

  // Re-draw main line on top
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = lw;
  ctx.stroke();
};

// ── Vignette overlay ──────────────────────────────────────────────────────

const addVignette = (ctx, cw, ch) => {
  const r = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.32,
                                      cw / 2, ch / 2, Math.max(cw, ch) * 0.82);
  r.addColorStop(0, 'transparent');
  r.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, cw, ch);
};

// ── North arrow ───────────────────────────────────────────────────────────

const addNorthArrow = (ctx, cw, ch) => {
  const sc  = getScales(cw);
  const sz  = Math.max(34, Math.round(cw / 78));
  // Place at top-right, just below header band
  const cx  = cw - sz * 1.8 - Math.max(14, cw * 0.013);
  const cy  = sc.headerH + sz * 1.8;

  ctx.save();

  // Background disc
  ctx.shadowColor   = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur    = sz * 0.6;
  ctx.beginPath();
  ctx.arc(cx, cy, sz, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,23,42,0.78)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur  = 0;

  // Disc border
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth   = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, sz, 0, Math.PI * 2);
  ctx.stroke();

  // North (red) half-arrow
  ctx.beginPath();
  ctx.moveTo(cx, cy - sz * 0.72);
  ctx.lineTo(cx + sz * 0.26, cy + sz * 0.18);
  ctx.lineTo(cx, cy + sz * 0.1);
  ctx.closePath();
  ctx.fillStyle = '#f87171'; // red-400
  ctx.fill();

  // South (white) half-arrow
  ctx.beginPath();
  ctx.moveTo(cx, cy - sz * 0.72);
  ctx.lineTo(cx - sz * 0.26, cy + sz * 0.18);
  ctx.lineTo(cx, cy + sz * 0.1);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();

  // South half (light grey)
  ctx.beginPath();
  ctx.moveTo(cx, cy + sz * 0.1);
  ctx.lineTo(cx + sz * 0.26, cy + sz * 0.18);
  ctx.lineTo(cx, cy + sz * 0.72);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy + sz * 0.1);
  ctx.lineTo(cx - sz * 0.26, cy + sz * 0.18);
  ctx.lineTo(cx, cy + sz * 0.72);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fill();

  // "N" label at the bottom of the disc
  ctx.fillStyle    = '#ffffff';
  ctx.font         = `700 ${Math.round(sz * 0.46)}px -apple-system,sans-serif`;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K', cx, cy + sz * 0.54); // 'K' = Kuzey (North in Turkish)

  ctx.restore();
};

// ── Header gradient band ──────────────────────────────────────────────────

const addTitleHeader = (ctx, title, subtitle, dateStr, cw) => {
  const sc     = getScales(cw);
  const hdrH   = sc.headerH;
  const pad    = Math.max(20, cw * 0.018);
  const fs     = sc.fs;

  // Dark gradient fade
  const grad = ctx.createLinearGradient(0, 0, 0, hdrH);
  grad.addColorStop(0,   'rgba(10,20,46,0.94)');
  grad.addColorStop(0.68,'rgba(10,20,46,0.80)');
  grad.addColorStop(1,   'rgba(10,20,46,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cw, hdrH);

  const iconR  = Math.max(12, fs * 0.88);
  const iconCX = pad + iconR;
  const iconCY = hdrH * 0.4;

  // Pin icon — circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(iconCX, iconCY, iconR, 0, Math.PI * 2);
  ctx.fillStyle = '#60a5fa';
  ctx.fill();
  // Pin stem
  ctx.beginPath();
  ctx.moveTo(iconCX - iconR * 0.35, iconCY + iconR * 0.75);
  ctx.lineTo(iconCX + iconR * 0.35, iconCY + iconR * 0.75);
  ctx.lineTo(iconCX, iconCY + iconR * 1.85);
  ctx.closePath();
  ctx.fillStyle = '#60a5fa';
  ctx.fill();
  ctx.restore();

  const textX  = pad + iconR * 2 + pad * 0.6;
  const titleFS = Math.max(26, Math.round(cw / 27));

  // Main title
  ctx.save();
  ctx.shadowColor   = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur    = titleFS * 0.4;
  ctx.fillStyle     = '#ffffff';
  ctx.font          = `700 ${titleFS}px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif`;
  ctx.textAlign     = 'left';
  ctx.textBaseline  = 'alphabetic';
  ctx.fillText(title.toUpperCase(), textX, hdrH * 0.52);
  ctx.restore();

  // Subtitle
  if (subtitle) {
    const subFS = Math.max(14, Math.round(cw / 52));
    ctx.save();
    ctx.shadowColor  = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur   = subFS * 0.4;
    ctx.fillStyle    = 'rgba(186,210,250,0.92)';
    ctx.font         = `400 ${subFS}px -apple-system,sans-serif`;
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(subtitle, textX, hdrH * 0.52 + titleFS * 1.18);
    ctx.restore();
  }

  // Date badge — top right
  if (dateStr) {
    const dFS    = Math.max(12, Math.round(cw / 68));
    ctx.font     = `400 ${dFS}px -apple-system,sans-serif`;
    const dW     = ctx.measureText(dateStr).width + dFS * 1.4;
    const dH     = dFS * 1.8;
    const dX     = cw - dW - pad;
    const dY     = (hdrH * 0.38 - dH) / 2 + dH * 0.05;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(dX, dY, dW, dH, dH / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.roundRect(dX, dY, dW, dH, dH / 2);
    ctx.stroke();
    ctx.fillStyle    = 'rgba(200,220,255,0.88)';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dateStr, dX + dW / 2, dY + dH / 2);
    ctx.restore();
  }
};

// ── Footer attribution strip ──────────────────────────────────────────────

const addFooterStrip = (ctx, cw, ch) => {
  const sc  = getScales(cw);
  const h   = sc.footerH;
  const y0  = ch - h;
  const pad = Math.max(12, cw * 0.012);
  const fs  = Math.max(11, Math.round(h * 0.42));

  // Dark bar
  ctx.fillStyle = 'rgba(10,20,46,0.88)';
  ctx.fillRect(0, y0, cw, h);

  // Top border line
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  ctx.lineTo(cw, y0);
  ctx.stroke();

  ctx.font         = `400 ${fs}px -apple-system,sans-serif`;
  ctx.textBaseline = 'middle';
  const midY       = y0 + h / 2;

  ctx.fillStyle = 'rgba(160,190,240,0.80)';
  ctx.textAlign = 'left';
  ctx.fillText('© OpenStreetMap contributors', pad, midY);

  ctx.fillStyle = 'rgba(120,155,210,0.65)';
  ctx.textAlign = 'right';
  ctx.fillText('Harita İşaretleme · turkiyeapi.dev', cw - pad, midY);
};

// ── Nominatim boundary fetch ───────────────────────────────────────────────

export const fetchBoundaryFromNominatim = async ({ neighborhood, district, province }) => {
  const parts = [neighborhood, district, province, 'Türkiye'].filter(Boolean);
  const q = parts.join(', ');
  const url =
    `https://nominatim.openstreetmap.org/search` +
    `?format=json&q=${encodeURIComponent(q)}` +
    `&polygon_geojson=1&limit=3&accept-language=tr`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();

    // Prefer results with actual polygon geometry
    const item = data.find(
      (d) =>
        d.geojson &&
        (d.geojson.type === 'Polygon' || d.geojson.type === 'MultiPolygon')
    ) || data[0];

    if (!item?.geojson) return null;

    const bb = item.boundingbox; // [minLat, maxLat, minLng, maxLng]
    return {
      geojson: item.geojson,
      bounds: {
        minLat: parseFloat(bb[0]),
        maxLat: parseFloat(bb[1]),
        minLng: parseFloat(bb[2]),
        maxLng: parseFloat(bb[3]),
      },
    };
  } catch {
    return null;
  }
};

// ── Bounds helpers ─────────────────────────────────────────────────────────

export const computeBoundsFromGeoJSON = (feature) => {
  const coords = [];
  const extract = (geom) => {
    if (geom.type === 'Polygon') {
      geom.coordinates[0].forEach((c) => coords.push(c));
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach((poly) => poly[0].forEach((c) => coords.push(c)));
    }
  };
  extract(feature.geometry);
  if (!coords.length) return null;
  return {
    minLat: Math.min(...coords.map((c) => c[1])),
    maxLat: Math.max(...coords.map((c) => c[1])),
    minLng: Math.min(...coords.map((c) => c[0])),
    maxLng: Math.max(...coords.map((c) => c[0])),
  };
};

// Auto-reduce zoom if tile count would exceed limit
const MAX_TILES = 1200;
const clampZoom = (bounds, zoom) => {
  const { minX, maxX, minY, maxY } = boundsToTileRange(
    bounds.minLat, bounds.maxLat, bounds.minLng, bounds.maxLng, zoom
  );
  const count = (maxX - minX + 3) * (maxY - minY + 3); // +2 padding
  if (count > MAX_TILES && zoom > 12) return clampZoom(bounds, zoom - 1);
  return zoom;
};

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * Resolve geographic data for the selected location.
 * Returns { geojsonFeature, bounds, zoom } or null.
 */
export const getExportParams = async ({
  selectedProvince,
  selectedDistrict,
  selectedNeighborhood,
  provincesGeoJSON,
  requestedZoom,
}) => {
  let geojsonFeature = null;
  let bounds = null;

  if (selectedNeighborhood) {
    const result = await fetchBoundaryFromNominatim({
      neighborhood: selectedNeighborhood.name,
      district: selectedDistrict?.name,
      province: selectedProvince?.name,
    });
    if (!result) return null;
    geojsonFeature = { geometry: result.geojson };
    bounds = result.bounds;
  } else if (selectedDistrict) {
    const result = await fetchBoundaryFromNominatim({
      district: selectedDistrict.name,
      province: selectedProvince?.name,
    });
    if (!result) return null;
    geojsonFeature = { geometry: result.geojson };
    bounds = result.bounds;
  } else if (selectedProvince) {
    // Try local GeoJSON first (faster)
    if (provincesGeoJSON?.features) {
      const feat = provincesGeoJSON.features.find(
        (f) =>
          (f.properties?.name || '').toLowerCase() ===
          selectedProvince.name.toLowerCase()
      );
      if (feat) {
        geojsonFeature = feat;
        bounds = computeBoundsFromGeoJSON(feat);
      }
    }
    // Fallback: Nominatim (handles all 81 provinces)
    if (!bounds) {
      const result = await fetchBoundaryFromNominatim({
        province: selectedProvince.name,
      });
      if (!result) return null;
      geojsonFeature = { geometry: result.geojson };
      bounds = result.bounds;
    }
  }

  if (!bounds) return null;

  const zoom = clampZoom(bounds, requestedZoom);
  return { geojsonFeature, bounds, zoom };
};

/**
 * Compose and return a high-resolution <canvas> of the area.
 */
export const exportAreaAsImage = async ({
  bounds,
  geojsonFeature,
  title,
  subtitle,
  exportDate,
  zoom,
  padding = 1,
  onProgress,
  markers = [],
  neighborhoodBoundaries = [],
}) => {
  const { minLat, maxLat, minLng, maxLng } = bounds;
  const range = boundsToTileRange(minLat, maxLat, minLng, maxLng, zoom);

  const startX = range.minX - padding;
  const endX   = range.maxX + padding;
  const startY = range.minY - padding;
  const endY   = range.maxY + padding;

  const tilesX = endX - startX + 1;
  const tilesY = endY - startY + 1;
  const TILE   = 256;

  // Build tile list
  const tiles = [];
  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      tiles.push({ x, y, zoom });
    }
  }

  onProgress?.({ phase: 'tiles', value: 0 });
  const images = await fetchTilesBatched(tiles, 16, (v) =>
    onProgress?.({ phase: 'tiles', value: v })
  );

  // ── Determine pixel scale ────────────────────────────────────────────────
  // Use 2× for smaller exports (keeps RAM safe) → vector overlays render
  // at double the native resolution = sharper text, smoother curves.
  // For large tile counts the canvas would blow RAM; fall back to 1×.
  const tileCount   = tilesX * tilesY;
  const pixelScale  = tileCount <= 400 ? 2 : 1;

  // Logical dimensions (used for all coordinate calculations)
  const lw = tilesX * TILE;
  const lh = tilesY * TILE;

  // Physical canvas dimensions
  const cw = lw * pixelScale;
  const ch = lh * pixelScale;

  const canvas = document.createElement('canvas');
  canvas.width  = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { alpha: false });

  // High-quality bicubic upscaling for tiles (only matters when pixelScale > 1)
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Apply 2× transform — all subsequent drawing uses logical pixel coordinates
  if (pixelScale > 1) ctx.scale(pixelScale, pixelScale);

  // ── 1. Base tiles ──
  ctx.fillStyle = '#f5f5f0';
  ctx.fillRect(0, 0, lw, lh);
  tiles.forEach((tile, i) => {
    const img = images[i];
    if (!img) return;
    ctx.drawImage(img, (tile.x - startX) * TILE, (tile.y - startY) * TILE, TILE, TILE);
  });

  // ── 2. Neighbourhood fills (below district boundary) ──
  if (neighborhoodBoundaries.length) {
    drawNeighborhoodFills(ctx, neighborhoodBoundaries, zoom, startX, startY, lw);
  }

  // ── 3. District / area boundary ──
  if (geojsonFeature?.geometry) {
    drawGeometry(ctx, geojsonFeature.geometry, zoom, startX, startY);
  }

  // ── 4. Vignette ──
  addVignette(ctx, lw, lh);

  // ── 5. Marker pins ──
  const canvasMarkers = markers.filter((m) => {
    if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return false;
    const { x, y } = latlngToCanvasPixel(m.lat, m.lng, zoom, startX, startY);
    return x >= 0 && x <= lw && y >= 0 && y <= lh;
  });

  const pinSize = Math.max(28, Math.round(lw / 110));
  canvasMarkers.forEach((m, i) => {
    const { x, y } = latlngToCanvasPixel(m.lat, m.lng, zoom, startX, startY);
    drawMarkerPin(ctx, x, y, i + 1, markerColor(m.category), pinSize);
  });

  // ── 6. Header ──
  if (title) addTitleHeader(ctx, title, subtitle || '', exportDate || '', lw);

  // ── 7. Legend ──
  drawLegend(ctx, canvasMarkers, lw, lh);

  // ── 8. North arrow ──
  addNorthArrow(ctx, lw, lh);

  // ── 9. Footer ──
  addFooterStrip(ctx, lw, lh);

  onProgress?.({ phase: 'done', value: 1 });
  return canvas;
};
