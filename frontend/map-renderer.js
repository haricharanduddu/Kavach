/**
 * Offline SVG Cartographic Map Renderer
 * Renders Google Maps-inspired light terrain, verified road corridors,
 * hazard zones, Dijkstra safe/alternate routes, vehicles, and citizen reports.
 */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Render the interactive offline SVG safe-route map.
 * @param {object} params
 */
export function renderSafeRouteMap({
  svg,
  rd,
  dossier,
  situation,
  vehicles,
  reports,
  layers,
  mapZoom,
  mapPanX,
  mapPanY
}) {
  if (!svg) return;

  const vbWidth = 800 / mapZoom;
  const vbHeight = 500 / mapZoom;
  const vbX = Math.max(0, Math.min(800 - vbWidth, 400 - vbWidth / 2 + mapPanX));
  const vbY = Math.max(0, Math.min(500 - vbHeight, 250 - vbHeight / 2 + mapPanY));
  svg.setAttribute('viewBox', `${vbX} ${vbY} ${vbWidth} ${vbHeight}`);

  const allPts = [
    { lat: situation.lat, lon: situation.lon },
    ...(dossier?.places || []).map((p) => ({ lat: p.lat, lon: p.lon })),
    ...(rd?.roadGraph?.nodes || []).map((n) => ({ lat: n.lat, lon: n.lon })),
    ...(vehicles || []).map((v) => ({ lat: v.position.lat, lon: v.position.lon }))
  ];
  const lats = allPts.map((p) => p.lat).filter(Number.isFinite);
  const lons = allPts.map((p) => p.lon).filter(Number.isFinite);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const latSpan = Math.max(0.02, maxLat - minLat);
  const lonSpan = Math.max(0.02, maxLon - minLon);

  const padX = 110;
  const padY = 75;
  const project = (lat, lon) => ({
    x: Math.round(padX + ((lon - minLon) / lonSpan) * (800 - padX * 2)),
    y: Math.round(500 - padY - ((lat - minLat) / latSpan) * (500 - padY * 2))
  });

  let html = `
    <defs>
      <pattern id="hazard-hatch" width="12" height="12" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="12" stroke="#dc2626" stroke-width="2" opacity="0.45" />
      </pattern>
      <marker id="arrow-green" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#16a34a" />
      </marker>
      <filter id="pill-shadow" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0f172a" flood-opacity="0.28" />
      </filter>
    </defs>
    <rect x="0" y="0" width="800" height="500" fill="#e8eaed" />
    <g fill="#f1f3f4">
      <rect x="20" y="20" width="160" height="100" rx="4" /><rect x="205" y="20" width="190" height="90" rx="4" />
      <rect x="420" y="25" width="170" height="110" rx="4" /><rect x="615" y="20" width="165" height="105" rx="4" />
      <rect x="25" y="155" width="145" height="120" rx="4" /><rect x="200" y="145" width="185" height="130" rx="4" />
      <rect x="415" y="160" width="175" height="115" rx="4" /><rect x="615" y="150" width="165" height="130" rx="4" />
      <rect x="30" y="305" width="150" height="165" rx="4" /><rect x="205" y="300" width="180" height="170" rx="4" />
      <rect x="415" y="305" width="175" height="165" rx="4" /><rect x="615" y="310" width="165" height="160" rx="4" />
    </g>
    <path d="M 40 50 Q 130 20 190 95 T 110 170 Z" fill="#ceead6" />
    <path d="M 600 320 Q 700 290 760 390 T 620 460 Z" fill="#ceead6" />
    <path d="M 260 380 Q 340 350 400 430 T 280 480 Z" fill="#ceead6" />
    <g stroke="#ffffff" stroke-width="4" stroke-linecap="round">
      <line x1="0" y1="130" x2="800" y2="140" /><line x1="0" y1="285" x2="800" y2="295" />
      <line x1="190" y1="0" x2="195" y2="500" /><line x1="405" y1="0" x2="400" y2="500" />
      <line x1="600" y1="0" x2="605" y2="500" />
    </g>
    <path d="M 20 140 Q 240 165 440 130 T 785 155" fill="none" stroke="#e2b93b" stroke-width="8" />
    <path d="M 20 140 Q 240 165 440 130 T 785 155" fill="none" stroke="#fde293" stroke-width="5.5" />
    <path d="M 190 15 Q 240 210 210 485" fill="none" stroke="#e2b93b" stroke-width="7" />
    <path d="M 190 15 Q 240 210 210 485" fill="none" stroke="#fde293" stroke-width="4.5" />
  `;

  for (const w of dossier?.vectorMap?.waterways || []) {
    if (w.d) {
      html += `<path d="${escapeHtml(w.d)}" fill="none" stroke="#93c5fd" stroke-width="22" stroke-linecap="round" opacity="0.8" />`;
      html += `<path d="${escapeHtml(w.d)}" fill="none" stroke="#60a5fa" stroke-width="10" stroke-linecap="round" opacity="0.7" />`;
    } else if (w.cx) {
      html += `<ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx}" ry="${w.ry}" fill="#93c5fd" stroke="#60a5fa" stroke-width="2" opacity="0.85" />`;
    }
  }

  const graphNodeMap = new Map((rd?.roadGraph?.nodes || []).map((n) => [n.id, n]));
  for (const edge of rd?.roadGraph?.edges || []) {
    const nA = graphNodeMap.get(edge.from);
    const nB = graphNodeMap.get(edge.to);
    if (nA && nB) {
      const pA = project(nA.lat, nA.lon);
      const pB = project(nB.lat, nB.lon);
      html += `<line x1="${pA.x}" y1="${pA.y}" x2="${pB.x}" y2="${pB.y}" stroke="#d6cfc2" stroke-width="7" stroke-linecap="round" />`;
      html += `<line x1="${pA.x}" y1="${pA.y}" x2="${pB.x}" y2="${pB.y}" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" />`;
    }
  }

  if (layers.has('danger') && dossier?.vectorMap?.hazardZones) {
    for (const hz of dossier.vectorMap.hazardZones) {
      if (hz.type === 'polygon') {
        html += `<polygon points="${escapeHtml(hz.points)}" fill="url(#hazard-hatch)" stroke="#dc2626" stroke-width="2" stroke-dasharray="6 4" />`;
      } else {
        html += `<circle cx="${hz.cx}" cy="${hz.cy}" r="${hz.r + 14}" fill="#dc2626" opacity="0.12" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="6 4" />`;
        html += `<circle cx="${hz.cx}" cy="${hz.cy}" r="${hz.r}" fill="url(#hazard-hatch)" stroke="#dc2626" stroke-width="2" />`;
      }
    }
  }

  if (layers.has('routes') && rd && !rd.noSafeRoute) {
    if (rd.alternateRoute?.coordinates?.length > 1) {
      const pts = rd.alternateRoute.coordinates.map((c) => {
        const pt = project(c.lat, c.lon);
        return `${pt.x},${pt.y}`;
      }).join(' ');
      html += `<polyline points="${pts}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="0.8" />`;
      html += `<polyline points="${pts}" fill="none" stroke="#ea580c" stroke-width="4" stroke-dasharray="8 6" stroke-linecap="round" />`;
    }
    if (rd.primaryRoute?.coordinates?.length > 1) {
      const pts = rd.primaryRoute.coordinates.map((c) => {
        const pt = project(c.lat, c.lon);
        return `${pt.x},${pt.y}`;
      }).join(' ');
      html += `<polyline points="${pts}" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />`;
      html += `<polyline points="${pts}" fill="none" stroke="#16a34a" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" marker-mid="url(#arrow-green)" marker-end="url(#arrow-green)" />`;
      rd.primaryRoute.coordinates.forEach((c, idx) => {
        const pt = project(c.lat, c.lon);
        html += `<circle cx="${pt.x}" cy="${pt.y}" r="8" fill="#ffffff" stroke="#16a34a" stroke-width="3" />`;
        html += `<text x="${pt.x}" y="${pt.y + 3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#166534">${idx + 1}</text>`;
      });
    }
  }

  if (layers.has('blocked') && rd?.routesToAvoid?.length) {
    rd.routesToAvoid.forEach((b, idx) => {
      const bx = 220 + (idx % 3) * 170;
      const by = 240 + Math.floor(idx / 3) * 55;
      html += `<line x1="${bx - 35}" y1="${by}" x2="${bx + 35}" y2="${by}" stroke="#dc2626" stroke-width="4" stroke-dasharray="5 4" />`;
      html += `<circle cx="${bx}" cy="${by}" r="12" fill="#dc2626" stroke="#ffffff" stroke-width="2" filter="url(#pill-shadow)" />`;
      html += `<text x="${bx}" y="${by + 4}" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff">✕</text>`;
      html += `<rect x="${bx + 15}" y="${by - 10}" width="62" height="20" rx="4" fill="#991b1b" />`;
      html += `<text x="${bx + 46}" y="${by + 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#ffffff">BLOCKED</text>`;
    });
  }

  if (layers.has('destinations') && dossier?.places) {
    let sIdx = 1;
    let hIdx = 1;
    for (const p of dossier.places) {
      if (p.type !== 'shelter' && p.type !== 'hospital') continue;
      const pt = project(p.lat, p.lon);
      const isHosp = p.type === 'hospital';
      const code = isHosp ? `H${hIdx++}` : `S${sIdx++}`;
      const badgeColor = isHosp ? '#991b1b' : '#0f172a';
      html += `<g filter="url(#pill-shadow)">`;
      html += `<rect x="${pt.x - 16}" y="${pt.y - 16}" width="32" height="32" rx="8" fill="${badgeColor}" stroke="#ffffff" stroke-width="2.5" />`;
      html += `<text x="${pt.x}" y="${pt.y + 5}" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff">${code}</text>`;
      html += `</g>`;
      html += `<text x="${pt.x + 21}" y="${pt.y + 4}" font-size="11.5" font-weight="700" fill="#0f172a" paint-order="stroke" stroke="#ffffff" stroke-width="4">${escapeHtml(p.name.split('(')[0].trim())}</text>`;
    }
  }

  if (layers.has('vehicles')) {
    for (const v of vehicles || []) {
      const pt = project(v.position.lat, v.position.lon);
      html += `<g filter="url(#pill-shadow)">`;
      html += `<rect x="${pt.x - 18}" y="${pt.y - 11}" width="36" height="22" rx="11" fill="#6d28d9" stroke="#ffffff" stroke-width="2" />`;
      html += `<text x="${pt.x}" y="${pt.y + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="#ffffff">${v.type === 'boat' ? 'BOAT' : v.type === 'ambulance' ? 'AMB' : 'TRK'}</text>`;
      html += `</g>`;
      html += `<text x="${pt.x + 22}" y="${pt.y + 4}" font-size="10.5" font-weight="700" fill="#4c1d95" paint-order="stroke" stroke="#ffffff" stroke-width="4">${escapeHtml(v.label)} (Demo)</text>`;
    }
  }

  if (layers.has('reports')) {
    for (const r of reports || []) {
      const pt = project(r.lat, r.lon);
      html += `<circle cx="${pt.x}" cy="${pt.y}" r="18" fill="#b45309" opacity="0.18" />`;
      html += `<circle cx="${pt.x}" cy="${pt.y}" r="9" fill="#d97706" stroke="#ffffff" stroke-width="2.5" filter="url(#pill-shadow)" />`;
      html += `<text x="${pt.x + 13}" y="${pt.y + 4}" font-size="11" font-weight="700" fill="#78350f" paint-order="stroke" stroke="#ffffff" stroke-width="4">${escapeHtml(r.category || r.hazardType)}</text>`;
    }
  }

  if (layers.has('you')) {
    const me = project(situation.lat, situation.lon);
    html += `<circle cx="${me.x}" cy="${me.y}" r="26" fill="#1d4ed8" opacity="0.16" stroke="#1d4ed8" stroke-width="1" stroke-dasharray="3 3" />`;
    html += `<circle cx="${me.x}" cy="${me.y}" r="10" fill="#1d4ed8" stroke="#ffffff" stroke-width="3" filter="url(#pill-shadow)" />`;
    html += `<rect x="${me.x + 13}" y="${me.y - 10}" width="38" height="20" rx="4" fill="#1d4ed8" />`;
    html += `<text x="${me.x + 32}" y="${me.y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">YOU</text>`;
  }

  html += `
    <rect x="12" y="12" width="240" height="30" rx="6" fill="#0f172a" opacity="0.9" />
    <text x="24" y="31" font-size="12" font-weight="700" fill="#ffffff">${escapeHtml(situation.areaName)}</text>
    <rect x="12" y="466" width="84" height="22" rx="4" fill="#ffffff" opacity="0.88" stroke="#cbd5e1" />
    <line x1="20" y1="480" x2="70" y2="480" stroke="#0f172a" stroke-width="2.5" />
    <text x="74" y="482" font-size="10" font-weight="700" fill="#0f172a">~2 km</text>
    <rect x="742" y="12" width="44" height="44" rx="6" fill="#ffffff" opacity="0.92" stroke="#0f172a" stroke-width="1.5" />
    <text x="764" y="30" text-anchor="middle" font-size="14" font-weight="800" fill="#0f172a">↑</text>
    <text x="764" y="46" text-anchor="middle" font-size="11" font-weight="800" fill="#dc2626">N</text>
  `;

  svg.innerHTML = html;
}
