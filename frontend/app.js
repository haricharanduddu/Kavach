import { I18N } from './i18n.js';
import { idbPut, idbGet, idbGetAll, idbDelete } from './idb.js';
import { computeOfflineSafeRoute } from './offline-router.js';
import { compressPhotoFile } from './photo-utils.js';
import {
  toggleSiren,
  toggleFlashlightOverlay,
  triggerMorseSOS,
  initCompass
} from './offline-tools.js';

const STEPS = [
  { id: 'ready', i18nKey: 'stepReady', label: 'Get ready' },
  { id: 'act', i18nKey: 'stepAct', label: 'Act now' },
  { id: 'safety', i18nKey: 'stepSafety', label: 'Go to safety' },
  { id: 'supplies', i18nKey: 'stepSupplies', label: 'Get supplies' },
  { id: 'share', i18nKey: 'stepShare', label: 'Share what you see' },
  { id: 'recover', i18nKey: 'stepRecover', label: 'Recover' }
];

const state = {
  lang: 'en',
  screen: 'start',
  situation: {
    hazard: null,
    regionId: 'hyderabad',
    areaName: 'Hyderabad (Musi Basin)',
    lat: 17.385,
    lon: 78.4867,
    timing: null
  },
  completedSteps: new Set(),
  checklistTicks: {},
  dossier: null,
  playbooks: [],
  preOutageChecklist: [],
  firstAidGuides: [],
  humanitarian: null,
  feeds: null,
  inventory: null,
  routeData: null,
  vehicles: [],
  reports: [],
  pendingPhotos: [],
  chatHistory: [],
  mapZoom: 1,
  mapPanX: 0,
  mapPanY: 0,
  listView: false,
  authToken: null,
  authUser: null
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function t(key) {
  return I18N[state.lang]?.[key] || I18N.en[key] || key;
}

function applyLanguage(lang) {
  state.lang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (I18N[lang]?.[k]) el.textContent = I18N[lang][k];
  });
  renderStepTracker();
  updateContextLine();
}

function updateConnectionBanner() {
  const connEl = document.getElementById('connection-status');
  const sumEl = document.getElementById('situation-summary');
  const online = navigator.onLine;
  connEl.textContent = online
    ? 'Online — Live updates ready'
    : 'Offline Mode — Using saved maps and guides';
  const hazLabel = state.situation.hazard ? state.situation.hazard.toUpperCase() : 'No hazard selected';
  sumEl.textContent = `${hazLabel} • ${state.situation.areaName}`;
  updateContextLine();
}

function updateContextLine() {
  const stepObj = STEPS.find((s) => s.id === state.screen);
  const stepName = stepObj ? t(stepObj.i18nKey) : state.screen;
  const hazLabel = state.situation.hazard || 'general safety';
  document.getElementById('ai-context-line').textContent =
    `Helping with: ${hazLabel}, ${state.situation.areaName}, ${stepName}`;
}

function renderStepTracker() {
  const nav = document.getElementById('step-tracker');
  const list = document.getElementById('step-list');
  nav.hidden = state.screen === 'start';
  list.innerHTML = STEPS.map((s) => {
    const isCurrent = state.screen === s.id;
    const isDone = state.completedSteps.has(s.id);
    const cls = `step-pill ${isCurrent ? 'current' : ''} ${isDone ? 'done' : ''}`;
    const prefix = isDone ? '✓ ' : '';
    return `<li><button type="button" class="${cls}" data-goto="${s.id}" ${isCurrent ? 'aria-current="step"' : ''}>${prefix}${escapeHtml(t(s.i18nKey))}</button></li>`;
  }).join('');
}

function syncStartScreenUi() {
  const areaSel = document.getElementById('area-select');
  if (areaSel) areaSel.value = state.situation.regionId;
  const confirmEl = document.getElementById('area-confirm-text');
  if (confirmEl) confirmEl.textContent = `Selected area: ${state.situation.areaName}`;

  document.querySelectorAll('#q1-choices .choice-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.hazard === state.situation.hazard);
  });
  document.querySelectorAll('#q2-areas .area-card').forEach((b) => {
    b.classList.toggle('selected', b.dataset.region === state.situation.regionId);
  });
  document.querySelectorAll('#q3-choices .choice-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.timing === state.situation.timing);
  });
}

function navigateTo(screenId, pushHash = true) {
  const valid = ['start', 'ready', 'act', 'safety', 'supplies', 'share', 'recover', 'map', 'more', 'account'];
  const target = valid.includes(screenId) ? screenId : 'start';

  // Mark previous journey step as completed when moving forward
  if (STEPS.some((s) => s.id === state.screen) && state.screen !== target) {
    state.completedSteps.add(state.screen);
  }

  state.screen = target;
  if (pushHash && location.hash !== `#${target}`) {
    location.hash = `#${target}`;
  }

  document.querySelectorAll('.journey-screen').forEach((sec) => {
    sec.hidden = sec.id !== `screen-${target}`;
  });

  const isLoggedIn = Boolean(state.authToken && state.authUser);
  document.body.classList.toggle('auth-only-mode', target === 'account' && !isLoggedIn);

  renderStepTracker();
  updateContextLine();

  const heading = document.getElementById(`heading-${target}`);
  if (heading) heading.focus();

  if (target === 'start') {
    state.situation.hazard = null;
    state.situation.timing = null;
    syncStartScreenUi();
    updateConnectionBanner();
  }
  if (target === 'safety' || target === 'map') {
    loadRegionData().then(refreshRouteAndMap);
  }
  if (target === 'supplies') loadSuppliesScreen();
  if (target === 'share') loadShareCommunityFeed();
  if (target === 'recover') loadRecoverScreen();
  if (target === 'more') loadCoordinatorPanel();
  if (target === 'account') renderAccountScreen();
}

async function fetchJsonWithCache(url, cacheKey) {
  const cached = await idbGet('cache', cacheKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    idbPut('cache', { key: cacheKey, data, savedAt: new Date().toISOString() }).catch(() => {});
    return { data, fromCache: false };
  } catch {
    clearTimeout(timer);
    return { data: cached?.data || null, fromCache: true, savedAt: cached?.savedAt };
  }
}

async function loadRegionData() {
  const rId = state.situation.regionId;
  const [dos, feeds, inv, veh, rep] = await Promise.all([
    fetchJsonWithCache(`/api/dossiers/${rId}`, `dossier-${rId}`),
    fetchJsonWithCache(`/api/feeds/${rId}`, `feeds-${rId}`),
    fetchJsonWithCache(`/api/inventory/${rId}`, `inventory-${rId}`),
    fetchJsonWithCache(`/api/vehicles?regionId=${rId}`, `vehicles-${rId}`),
    fetchJsonWithCache(`/api/reports?regionId=${rId}`, `reports-${rId}`)
  ]);
  state.dossier = dos.data;
  state.feeds = feeds.data;
  state.inventory = inv.data;
  state.vehicles = veh.data?.vehicles || [];
  state.reports = rep.data?.reports || [];
}

async function loadStaticKnowledge() {
  const [pb, fa, hum] = await Promise.all([
    fetchJsonWithCache('/api/playbooks', 'playbooks'),
    fetchJsonWithCache('/api/first-aid', 'firstaid'),
    fetchJsonWithCache('/api/humanitarian', 'humanitarian')
  ]);
  state.playbooks = pb.data?.playbooks || [];
  state.preOutageChecklist = pb.data?.preOutageChecklist || [];
  state.firstAidGuides = fa.data?.guides || [];
  state.humanitarian = hum.data || null;

  renderReadyScreen();
  renderActScreen();
  renderFirstAidSelector();
}

function renderReadyScreen() {
  const pb = state.playbooks.find((p) => p.id === state.situation.hazard) || state.playbooks[0];
  const alertBox = document.getElementById('ready-alert-box');
  const level = state.feeds?.imdAlert?.imdLevel || 'YELLOW';
  alertBox.innerHTML = `
    <strong>Alert level: ${escapeHtml(level)}</strong>
    <p>${escapeHtml(state.feeds?.imdAlert?.headline || 'Prepare early before conditions worsen.')}</p>
  `;

  const items = [...state.preOutageChecklist, ...(pb?.before || [])];
  const box = document.getElementById('ready-checklist');
  box.innerHTML = items
    .map((text, idx) => {
      const id = `chk-${state.situation.hazard}-${idx}`;
      const checked = state.checklistTicks[id] ? 'checked' : '';
      return `<label class="checkbox-label"><input type="checkbox" class="ready-chk" data-chk="${escapeHtml(id)}" ${checked} /><span>${escapeHtml(text)}</span></label>`;
    })
    .join('');

  box.querySelectorAll('.ready-chk').forEach((el) => {
    el.addEventListener('change', async () => {
      state.checklistTicks[el.dataset.chk] = el.checked;
      await idbPut('state', { key: 'checklistTicks', value: state.checklistTicks });
    });
  });
}

function renderActScreen() {
  const pb = state.playbooks.find((p) => p.id === state.situation.hazard) || state.playbooks[0];
  if (!pb) return;
  document.getElementById('act-critical-rule').innerHTML = `
    <strong>Most important rule:</strong> ${escapeHtml(pb.criticalRule)}
  `;
  document.getElementById('act-steps-box').innerHTML = `
    <h2>Do this now</h2>
    <ol>${pb.during.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
  `;
  document.getElementById('act-dont-box').innerHTML = `
    <h2>Do not do this</h2>
    <ul>
      <li>Do not walk or drive through moving floodwater.</li>
      <li>Do not touch electrical switches or wires while wet or standing in water.</li>
      <li>Do not use elevators during fire, earthquake, or power loss.</li>
    </ul>
  `;
}

async function refreshRouteAndMap() {
  const rId = state.situation.regionId;
  const { lat, lon } = state.situation;
  const toId = document.getElementById('map-dest-select')?.value || '';
  let routeData = null;

  try {
    const res = await fetch(
      `/api/routes?regionId=${encodeURIComponent(rId)}&fromLat=${lat}&fromLon=${lon}${toId ? `&toId=${encodeURIComponent(toId)}` : ''}`
    );
    if (!res.ok) throw new Error('Route fetch failed');
    routeData = await res.json();
    await idbPut('cache', { key: `route-${rId}`, data: routeData, savedAt: new Date().toISOString() });
    if (routeData.roadGraph) {
      await idbPut('cache', { key: `roadGraph-${rId}`, data: routeData.roadGraph, savedAt: new Date().toISOString() });
    }
  } catch {
    const cachedGraph = await idbGet('cache', `roadGraph-${rId}`);
    const cachedRoute = await idbGet('cache', `route-${rId}`);
    if (cachedGraph?.data) {
      routeData = computeOfflineSafeRoute({
        graph: cachedGraph.data,
        dossier: state.dossier,
        fromLat: lat,
        fromLon: lon,
        reports: state.reports
      });
      const hhmm = new Date(cachedRoute?.savedAt || Date.now()).toTimeString().slice(0, 5);
      routeData.offlineBanner = `Saved route from ${hhmm}, may be out of date.`;
    } else if (cachedRoute?.data) {
      routeData = cachedRoute.data;
      const hhmm = new Date(cachedRoute.savedAt).toTimeString().slice(0, 5);
      routeData.offlineBanner = `Saved route from ${hhmm}, may be out of date.`;
    }
  }

  state.routeData = routeData;
  renderSafetyScreen();
  renderMapScreen();
}

function renderSafetyScreen() {
  const sumEl = document.getElementById('safety-route-summary');
  const placesEl = document.getElementById('safety-places-list');
  const rd = state.routeData;

  if (!rd || rd.noSafeRoute) {
    sumEl.innerHTML = `
      <strong>Stay where you are and stay safe</strong>
      <p>${escapeHtml(rd?.guidance || 'Not available. Call 112 or the local control room.')}</p>
    `;
  } else {
    const p = rd.primaryRoute;
    sumEl.innerHTML = `
      <strong>Safest route to ${escapeHtml(p.destinationName)}</strong>
      <p>Distance: ~${escapeHtml(p.distanceMeters)} m • Estimated time: ~${escapeHtml(p.estimatedMinutes)} min • Risk: ${escapeHtml(p.riskLevel)}</p>
      <p>${escapeHtml(p.reasons.join(', ') || 'Cleared route')}</p>
      ${rd.offlineBanner ? `<p><strong>${escapeHtml(rd.offlineBanner)}</strong></p>` : ''}
    `;
  }

  const places = state.dossier?.places || [];
  placesEl.innerHTML = `
    <h2>Nearest shelters &amp; hospitals</h2>
    ${places.length === 0 ? '<p>Not available. Call 112 or the local control room.</p>' : ''}
    <ul>
      ${places
        .map(
          (p) => `<li><strong>${escapeHtml(p.name)}</strong> (${escapeHtml(p.type)}) — Tel: <a href="tel:${escapeHtml(p.phone)}">${escapeHtml(p.phone)}</a> • Verified: ${escapeHtml(p.lastVerified)}</li>`
        )
        .join('')}
    </ul>
  `;
}

function renderMapScreen() {
  const rd = state.routeData;
  const banner = document.getElementById('route-update-banner');
  const destSel = document.getElementById('map-dest-select');

  if (destSel && state.dossier?.places) {
    const prevVal = destSel.value;
    const targets = state.dossier.places.filter((p) => p.type === 'shelter' || p.type === 'hospital');
    destSel.innerHTML =
      `<option value="">Nearest safe shelter or hospital (Auto)</option>` +
      targets.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.type)})</option>`).join('');
    if (prevVal && targets.some((t) => t.id === prevVal)) destSel.value = prevVal;
  }

  if (!rd) {
    banner.textContent = 'Not available. Call 112 or the local control room.';
    return;
  }

  if (rd.noSafeRoute) {
    banner.innerHTML = `<strong>No safe route clear right now</strong><p>${escapeHtml(rd.guidance)}</p>`;
  } else {
    const p = rd.primaryRoute;
    const destCoord = p.coordinates?.[p.coordinates.length - 1];
    const gmapsEl = document.getElementById('open-gmaps-link');
    if (gmapsEl && destCoord) {
      gmapsEl.href = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(state.situation.lat)},${encodeURIComponent(state.situation.lon)}&destination=${encodeURIComponent(destCoord.lat)},${encodeURIComponent(destCoord.lon)}&travelmode=driving`;
    }
    banner.innerHTML = `
      <strong>Safest Route → ${escapeHtml(p.destinationName)}</strong>
      <p>Distance: <strong>~${escapeHtml(p.distanceMeters)} m</strong> • Estimated time: <strong>~${escapeHtml(p.estimatedMinutes)} min</strong> • Risk: <strong>${escapeHtml(p.riskLevel.toUpperCase())}</strong></p>
      <p>${escapeHtml(p.reasons.join(' • ') || 'Clear corridor')} ${rd.offlineBanner ? `• <strong>${escapeHtml(rd.offlineBanner)}</strong>` : ''}</p>
    `;
  }

  const layers = new Set([...document.querySelectorAll('.map-layer-cb:checked')].map((c) => c.value));
  const svg = document.getElementById('safe-route-svg');
  const dossier = state.dossier;
  const vbWidth = 800 / state.mapZoom;
  const vbHeight = 500 / state.mapZoom;
  const vbX = Math.max(0, Math.min(800 - vbWidth, 400 - vbWidth / 2 + state.mapPanX));
  const vbY = Math.max(0, Math.min(500 - vbHeight, 250 - vbHeight / 2 + state.mapPanY));
  svg.setAttribute('viewBox', `${vbX} ${vbY} ${vbWidth} ${vbHeight}`);

  // Auto-fit bounding box around all places, vehicles, reports, and user location
  const allPts = [
    { lat: state.situation.lat, lon: state.situation.lon },
    ...(dossier?.places || []).map((p) => ({ lat: p.lat, lon: p.lon })),
    ...(rd?.roadGraph?.nodes || []).map((n) => ({ lat: n.lat, lon: n.lon })),
    ...(state.vehicles || []).map((v) => ({ lat: v.position.lat, lon: v.position.lon }))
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
    <!-- Google Maps style crisp land, city blocks, parks, and highways -->
    <rect x="0" y="0" width="800" height="500" fill="#e8eaed" />
    <g fill="#f1f3f4">
      <rect x="20" y="20" width="160" height="100" rx="4" /><rect x="205" y="20" width="190" height="90" rx="4" />
      <rect x="420" y="25" width="170" height="110" rx="4" /><rect x="615" y="20" width="165" height="105" rx="4" />
      <rect x="25" y="155" width="145" height="120" rx="4" /><rect x="200" y="145" width="185" height="130" rx="4" />
      <rect x="415" y="160" width="175" height="115" rx="4" /><rect x="615" y="150" width="165" height="130" rx="4" />
      <rect x="30" y="305" width="150" height="165" rx="4" /><rect x="205" y="300" width="180" height="170" rx="4" />
      <rect x="415" y="305" width="175" height="165" rx="4" /><rect x="615" y="310" width="165" height="160" rx="4" />
    </g>
    <!-- Green parks -->
    <path d="M 40 50 Q 130 20 190 95 T 110 170 Z" fill="#ceead6" />
    <path d="M 600 320 Q 700 290 760 390 T 620 460 Z" fill="#ceead6" />
    <path d="M 260 380 Q 340 350 400 430 T 280 480 Z" fill="#ceead6" />
    <!-- Local streets & Google Maps yellow-gold highways -->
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

  // Draw waterways context from dossier
  for (const w of dossier?.vectorMap?.waterways || []) {
    if (w.d) {
      html += `<path d="${escapeHtml(w.d)}" fill="none" stroke="#93c5fd" stroke-width="22" stroke-linecap="round" opacity="0.8" />`;
      html += `<path d="${escapeHtml(w.d)}" fill="none" stroke="#60a5fa" stroke-width="10" stroke-linecap="round" opacity="0.7" />`;
    } else if (w.cx) {
      html += `<ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx}" ry="${w.ry}" fill="#93c5fd" stroke="#60a5fa" stroke-width="2" opacity="0.85" />`;
    }
  }

  // Draw verified road corridors as white-cased arterial roads (O(1) node lookup)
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
      // White casing + thick green route with directional arrows & waypoint nodes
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
    for (const v of state.vehicles) {
      const pt = project(v.position.lat, v.position.lon);
      html += `<g filter="url(#pill-shadow)">`;
      html += `<rect x="${pt.x - 18}" y="${pt.y - 11}" width="36" height="22" rx="11" fill="#6d28d9" stroke="#ffffff" stroke-width="2" />`;
      html += `<text x="${pt.x}" y="${pt.y + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="#ffffff">${v.type === 'boat' ? 'BOAT' : v.type === 'ambulance' ? 'AMB' : 'TRK'}</text>`;
      html += `</g>`;
      html += `<text x="${pt.x + 22}" y="${pt.y + 4}" font-size="10.5" font-weight="700" fill="#4c1d95" paint-order="stroke" stroke="#ffffff" stroke-width="4">${escapeHtml(v.label)} (Demo)</text>`;
    }
  }

  if (layers.has('reports')) {
    for (const r of state.reports) {
      const pt = project(r.lat, r.lon);
      html += `<circle cx="${pt.x}" cy="${pt.y}" r="18" fill="#b45309" opacity="0.18" />`;
      html += `<circle cx="${pt.x}" cy="${pt.y}" r="9" fill="#d97706" stroke="#ffffff" stroke-width="2.5" filter="url(#pill-shadow)" />`;
      html += `<text x="${pt.x + 13}" y="${pt.y + 4}" font-size="11" font-weight="700" fill="#78350f" paint-order="stroke" stroke="#ffffff" stroke-width="4">${escapeHtml(r.category || r.hazardType)}</text>`;
    }
  }

  if (layers.has('you')) {
    const me = project(state.situation.lat, state.situation.lon);
    html += `<circle cx="${me.x}" cy="${me.y}" r="26" fill="#1d4ed8" opacity="0.16" stroke="#1d4ed8" stroke-width="1" stroke-dasharray="3 3" />`;
    html += `<circle cx="${me.x}" cy="${me.y}" r="10" fill="#1d4ed8" stroke="#ffffff" stroke-width="3" filter="url(#pill-shadow)" />`;
    html += `<rect x="${me.x + 13}" y="${me.y - 10}" width="38" height="20" rx="4" fill="#1d4ed8" />`;
    html += `<text x="${me.x + 32}" y="${me.y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">YOU</text>`;
  }

  // Tactical Map HUD: Region Pill + Scale Bar + Compass
  html += `
    <rect x="12" y="12" width="240" height="30" rx="6" fill="#0f172a" opacity="0.9" />
    <text x="24" y="31" font-size="12" font-weight="700" fill="#ffffff">${escapeHtml(state.situation.areaName)}</text>
    <rect x="12" y="466" width="84" height="22" rx="4" fill="#ffffff" opacity="0.88" stroke="#cbd5e1" />
    <line x1="20" y1="480" x2="70" y2="480" stroke="#0f172a" stroke-width="2.5" />
    <text x="74" y="482" font-size="10" font-weight="700" fill="#0f172a">~2 km</text>
    <rect x="742" y="12" width="44" height="44" rx="6" fill="#ffffff" opacity="0.92" stroke="#0f172a" stroke-width="1.5" />
    <text x="764" y="30" text-anchor="middle" font-size="14" font-weight="800" fill="#0f172a">↑</text>
    <text x="764" y="46" text-anchor="middle" font-size="11" font-weight="800" fill="#dc2626">N</text>
  `;

  svg.innerHTML = html;

  // List view & step-by-step directions
  const listEl = document.getElementById('map-list-view');
  if (rd?.primaryRoute?.steps?.length) {
    listEl.innerHTML = `
      <h2>Step-by-step safe directions</h2>
      <ol>${rd.primaryRoute.steps.map((s) => `<li>${escapeHtml(s.instruction)} (${escapeHtml(s.distanceMeters)} m)</li>`).join('')}</ol>
    `;
  } else {
    listEl.innerHTML = `<p>${escapeHtml(rd?.guidance || 'No route available. Call 112.')}</p>`;
  }

  document.getElementById('map-avoid-box').innerHTML = `
    <h2>Routes to avoid</h2>
    ${rd?.routesToAvoid?.length
      ? `<ul>${rd.routesToAvoid.map((b) => `<li>${escapeHtml(b.name)} — ${escapeHtml(b.reason)}</li>`).join('')}</ul>`
      : '<p>No blocked corridors reported right now.</p>'}
  `;

  document.getElementById('map-vehicles-box').innerHTML = `
    <h2>Rescue &amp; supply vehicles (Demo / Simulation)</h2>
    <ul>
      ${state.vehicles
        .map(
          (v) => `<li><strong>${escapeHtml(v.label)}</strong> (${escapeHtml(v.type)}) — Status: ${escapeHtml(v.status)}${v.etaMinutes ? ` • ETA ~${escapeHtml(v.etaMinutes)} min` : ''} • <em>Demo / Simulation</em></li>`
        )
        .join('')}
    </ul>
  `;

  const repBox = document.getElementById('map-reports-box');
  repBox.innerHTML = `
    <h2>Nearby citizen reports (Reported by a citizen, not verified)</h2>
    ${state.reports.length === 0 ? '<p>No citizen reports yet.</p>' : ''}
    ${state.reports
      .map(
        (r) => `
      <div class="info-card">
        <p><strong>${escapeHtml(r.category || r.hazardType)}</strong> — ${escapeHtml(r.description)}</p>
        <p>Posted by: <strong>${escapeHtml(r.postedByName || 'Community member')}</strong> • Confirmations: ${escapeHtml(r.confirmations || r.corroborations || 1)} • <em>Reported by a citizen, not verified</em></p>
        ${r.photos?.length ? `<div class="photo-grid">${r.photos.map((p) => `<img src="${escapeHtml(p.dataUrl)}" alt="Citizen hazard photo" class="photo-thumb" />`).join('')}</div>` : ''}
        <p class="photo-location">📍 Location: ${escapeHtml(r.regionId || state.situation.areaName)} (${escapeHtml(r.lat)}, ${escapeHtml(r.lon)})</p>
        <div class="inline-actions">
          <button type="button" class="btn-small confirm-rep-btn" data-id="${escapeHtml(r.id)}">I see this too</button>
          <button type="button" class="btn-small old-rep-btn" data-id="${escapeHtml(r.id)}">This is old</button>
        </div>
      </div>`
      )
      .join('')}
  `;

  repBox.querySelectorAll('.confirm-rep-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await fetch(`/api/reports/${encodeURIComponent(btn.dataset.id)}/confirm`, { method: 'POST' });
      await loadRegionData();
      await refreshRouteAndMap();
    });
  });

  repBox.querySelectorAll('.old-rep-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await fetch(`/api/reports/${encodeURIComponent(btn.dataset.id)}/flag-old`, { method: 'POST' });
      await loadRegionData();
      await refreshRouteAndMap();
    });
  });
}

async function loadSuppliesScreen() {
  await loadRegionData();
  const inv = state.inventory;
  const box = document.getElementById('supplies-inventory-box');
  if (!inv) {
    box.textContent = 'Not available. Call 112 or the local control room.';
    return;
  }
  box.innerHTML = `
    <h2>Available supplies near ${escapeHtml(state.situation.areaName)}</h2>
    <ul>
      <li>Drinking water: <strong>${escapeHtml(inv.waterLitres)} Litres</strong></li>
      <li>Food packets: <strong>${escapeHtml(inv.foodPackets)}</strong></li>
      <li>Medical &amp; ORS kits: <strong>${escapeHtml(inv.medicalKits)}</strong></li>
      <li>Power banks: <strong>${escapeHtml(inv.powerBanks)}</strong></li>
      <li>Rescue gear sets: <strong>${escapeHtml(inv.rescueGearSets)}</strong></li>
    </ul>
    <p>Last updated: ${escapeHtml(inv.updatedAt?.slice(0, 19).replace('T', ' ') || 'Unknown')}</p>
  `;
}

async function loadRecoverScreen() {
  if (!state.humanitarian) return;
  document.getElementById('recover-hazards-box').innerHTML = `
    <h2>Stay safe after the disaster</h2>
    <ul>
      ${state.humanitarian.postFloodDiseaseAlerts
        .map((d) => `<li><strong>${escapeHtml(d.disease)}:</strong> ${escapeHtml(d.prevention)}</li>`)
        .join('')}
      ${state.humanitarian.recoveryTools.damageDocumentation
        .map((x) => `<li>${escapeHtml(x)}</li>`)
        .join('')}
    </ul>
  `;
  document.getElementById('recover-rumor-box').innerHTML = `
    <h2>Check rumours before sharing</h2>
    <ul>${state.humanitarian.rumorControl.map((r) => `<li><strong>${escapeHtml(r.claim)}</strong> — ${escapeHtml(r.fact)}</li>`).join('')}</ul>
  `;
  try {
    const res = await fetch(`/api/family/status?regionId=${encodeURIComponent(state.situation.regionId)}`);
    const data = await res.json();
    document.getElementById('family-status-list').innerHTML = data.entries.length
      ? `<ul>${data.entries.map((e) => `<li><strong>[${escapeHtml(e.statusType.toUpperCase())}]</strong> ${escapeHtml(e.displayName)} — ${escapeHtml(e.lastSeenLandmark)}</li>`).join('')}</ul>`
      : 'No family updates posted yet.';
  } catch {}
}

function renderFirstAidSelector() {
  const sel = document.getElementById('firstaid-select');
  sel.innerHTML = state.firstAidGuides.map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.title)}</option>`).join('');
  const renderOne = (id) => {
    const g = state.firstAidGuides.find((x) => x.id === id);
    if (!g) return;
    document.getElementById('firstaid-detail').innerHTML = `
      <p class="danger-card">${escapeHtml(g.stopAndGetProfessional)}</p>
      <ol>${g.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
    `;
  };
  if (state.firstAidGuides[0]) renderOne(state.firstAidGuides[0].id);
  sel.addEventListener('change', (e) => renderOne(e.target.value));
}

async function loadCoordinatorPanel() {
  await loadRegionData();
  if (state.inventory) {
    document.getElementById('sup-water').value = state.inventory.waterLitres;
    document.getElementById('sup-food').value = state.inventory.foodPackets;
    document.getElementById('sup-meds').value = state.inventory.medicalKits;
    document.getElementById('sup-power').value = state.inventory.powerBanks;
  }
  document.getElementById('coord-vehicles-list').innerHTML = `
    <h3>Vehicles (Demo / Simulation)</h3>
    <ul>${state.vehicles.map((v) => `<li>${escapeHtml(v.label)} — ${escapeHtml(v.status)}</li>`).join('')}</ul>
  `;
  try {
    const res = await fetch('/api/audit');
    const data = await res.json();
    document.getElementById('coord-audit-list').innerHTML = `
      <h3>Recent Audit Log</h3>
      <ul>${data.auditLog.slice(0, 10).map((a) => `<li>${escapeHtml(a.timestamp.slice(11, 19))} [${escapeHtml(a.actorRole)}] ${escapeHtml(a.action)}</li>`).join('')}</ul>
    `;
  } catch {}
}

async function sendAiQuestion(question) {
  const routeSum = state.routeData?.primaryRoute
    ? `Route to ${state.routeData.primaryRoute.destinationName} (${state.routeData.primaryRoute.distanceMeters}m, ~${state.routeData.primaryRoute.estimatedMinutes}m)`
    : 'No active route';
  state.chatHistory.push({ who: 'You', text: question, isUser: true });
  state.chatHistory.push({ who: 'AI Helper', text: 'Checking your safety guide...', pending: true });
  renderChat();

  try {
    const res = await fetch('/api/companion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: question,
        regionId: state.situation.regionId,
        hazardType: state.situation.hazard,
        step: state.screen,
        nearbyHazards: state.reports.slice(0, 3).map((r) => r.category || r.hazardType),
        currentRouteSummary: routeSum
      })
    });
    const data = await res.json();
    state.chatHistory = state.chatHistory.filter((m) => !m.pending);
    if (!res.ok) {
      state.chatHistory.push({
        who: 'AI Helper',
        text: data.error || 'Could not reach AI Helper right now. Call 112 if in danger.'
      });
    } else {
      const label = data.offlineLabel ? `${data.offlineLabel}: ` : '';
      const replyText = data.reply || (Array.isArray(data.steps) ? data.steps.join(' ') : 'Call 112 if in danger.');
      state.chatHistory.push({
        who: 'AI Helper',
        text: `${label}${replyText}`,
        steps: Array.isArray(data.steps) ? data.steps : null
      });
    }
  } catch {
    state.chatHistory = state.chatHistory.filter((m) => !m.pending);
    state.chatHistory.push({
      who: 'AI Helper',
      text: `${t('aiOfflineLabel')}: Call 112 if in danger. Move to higher ground and avoid floodwater.`
    });
  }
  await idbPut('state', { key: 'chatHistory', value: state.chatHistory.slice(-20) });
  renderChat();
}

function renderChat() {
  const box = document.getElementById('ai-messages');
  if (!state.chatHistory.length) {
    box.innerHTML = `<div class="ai-msg"><strong>AI Helper:</strong> Tap a quick question above or type your own. I already know your area and step.</div>`;
    return;
  }
  box.innerHTML = state.chatHistory
    .map((m) => {
      const cls = m.isUser ? 'ai-msg ai-msg-user' : 'ai-msg';
      const stepsHtml =
        m.steps && m.steps.length > 1
          ? `<ol>${m.steps.map((s) => `<li>${escapeHtml(s.replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ol>`
          : escapeHtml(m.text);
      return `<div class="${cls}"><strong>${escapeHtml(m.who)}:</strong> ${stepsHtml}</div>`;
    })
    .join('');
  box.scrollTop = box.scrollHeight;
}

function renderAccountScreen() {
  const labelEl = document.getElementById('nav-account-label');
  const signedInBox = document.getElementById('account-signed-in');
  const formsBox = document.getElementById('account-forms');
  const infoEl = document.getElementById('account-profile-info');

  if (state.authUser) {
    if (labelEl) labelEl.textContent = state.authUser.fullName.split(' ')[0];
    if (signedInBox) signedInBox.hidden = false;
    if (formsBox) formsBox.hidden = true;
    if (infoEl) {
      infoEl.textContent = `${state.authUser.fullName} • Email: ${state.authUser.emailMasked} • Phone: ${state.authUser.phoneMasked}`;
    }
  } else {
    if (labelEl) labelEl.textContent = 'Account';
    if (signedInBox) signedInBox.hidden = true;
    if (formsBox) formsBox.hidden = false;
  }
}

async function loadShareCommunityFeed() {
  await loadRegionData();
  const listEl = document.getElementById('share-community-list');
  if (!listEl) return;
  if (!state.reports.length) {
    listEl.textContent = 'No photos shared yet in this area.';
    return;
  }
  listEl.innerHTML = state.reports
    .map(
      (r) => `
    <div class="open-block">
      <p><strong>${escapeHtml(r.category || r.hazardType)}</strong> — ${escapeHtml(r.description)}</p>
      <p>Shared by <strong>${escapeHtml(r.postedByName || 'Community member')}</strong> • Confirmations: ${escapeHtml(r.confirmations || r.corroborations || 1)} • <em>Reported by a citizen, not verified</em></p>
      ${r.photos?.length ? `<div class="photo-grid">${r.photos.map((p) => `<img src="${escapeHtml(p.dataUrl)}" alt="Shared surroundings photo" class="photo-thumb" />`).join('')}</div>` : ''}
      <p class="photo-location">📍 Location: ${escapeHtml(r.regionId || state.situation.areaName)} (${escapeHtml(r.lat)}, ${escapeHtml(r.lon)})</p>
    </div>`
    )
    .join('');
}

async function syncOfflineQueues() {
  if (!navigator.onLine) return;
  const photoQueue = await idbGetAll('photoQueue');
  for (const item of photoQueue) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (state.authToken) headers.Authorization = `Bearer ${state.authToken}`;
      const res = await fetch('/api/reports/photos', {
        method: 'POST',
        headers,
        body: JSON.stringify(item)
      });
      if (res.ok) await idbDelete('photoQueue', item.idempotencyKey);
    } catch {}
  }

  const sosQueue = await idbGetAll('sosQueue');
  if (sosQueue.length) {
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queue: sosQueue })
      });
      if (res.ok) {
        for (const s of sosQueue) await idbDelete('sosQueue', s.idempotencyKey);
      }
    } catch {}
  }
}

function setupEvents() {
  // Global navigation buttons
  document.addEventListener('click', (e) => {
    const gotoBtn = e.target.closest('[data-goto]');
    if (gotoBtn) navigateTo(gotoBtn.dataset.goto);
  });

  window.addEventListener('hashchange', () => {
    const h = location.hash.replace('#', '') || 'start';
    if (h !== state.screen) navigateTo(h, false);
  });

  // Preferences
  document.getElementById('lang-select').addEventListener('change', (e) => applyLanguage(e.target.value));
  document.getElementById('bigger-text-btn').addEventListener('click', (e) => {
    const on = document.body.classList.toggle('bigger-text');
    e.currentTarget.setAttribute('aria-pressed', String(on));
  });
  document.getElementById('dark-saver-btn').addEventListener('click', (e) => {
    const on = document.body.classList.toggle('dark-saver');
    e.currentTarget.setAttribute('aria-pressed', String(on));
  });

  // 3 Start Questions
  document.getElementById('q1-choices').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-hazard]');
    if (!btn) return;
    document.querySelectorAll('#q1-choices .choice-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.situation.hazard = btn.dataset.hazard;
    idbPut('state', { key: 'situation', value: state.situation }).catch(() => {});
    updateConnectionBanner();
    renderReadyScreen();
    renderActScreen();
  });

  document.getElementById('q3-choices').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-timing]');
    if (!btn) return;
    document.querySelectorAll('#q3-choices .choice-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.situation.timing = btn.dataset.timing;
    idbPut('state', { key: 'situation', value: state.situation }).catch(() => {});
  });

  document.getElementById('q2-areas')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-region]');
    if (!btn) return;
    const regionId = btn.dataset.region;
    const areaName = btn.dataset.name;
    document.querySelectorAll('#q2-areas .area-card').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    const areaSel = document.getElementById('area-select');
    if (areaSel) areaSel.value = regionId;

    state.situation.regionId = regionId;
    state.situation.areaName = areaName;
    const coords = {
      hyderabad: [17.385, 78.4867],
      visakhapatnam: [17.6868, 83.2185],
      vijayawada: [16.5062, 80.648]
    }[regionId];
    state.situation.lat = coords[0];
    state.situation.lon = coords[1];
    document.getElementById('area-confirm-text').textContent = `Selected area: ${state.situation.areaName}`;
    updateConnectionBanner();
    idbPut('state', { key: 'situation', value: state.situation }).catch(() => {});
    await loadRegionData();
    renderReadyScreen();
    renderActScreen();
    if (state.screen === 'map' || state.screen === 'safety') {
      await refreshRouteAndMap();
    }
  });

  document.getElementById('area-select').addEventListener('change', async (e) => {
    state.situation.regionId = e.target.value;
    state.situation.areaName = e.target.options[e.target.selectedIndex].text;
    const coords = {
      hyderabad: [17.385, 78.4867],
      visakhapatnam: [17.6868, 83.2185],
      vijayawada: [16.5062, 80.648]
    }[state.situation.regionId];
    state.situation.lat = coords[0];
    state.situation.lon = coords[1];
    document.getElementById('area-confirm-text').textContent = `Selected area: ${state.situation.areaName}`;
    updateConnectionBanner();
    idbPut('state', { key: 'situation', value: state.situation }).catch(() => {});
    await loadRegionData();
    renderReadyScreen();
    renderActScreen();
    if (state.screen === 'map' || state.screen === 'safety') {
      await refreshRouteAndMap();
    }
  });

  document.getElementById('use-gps-btn').addEventListener('click', () => {
    if (!navigator.geolocation) {
      document.getElementById('area-confirm-text').textContent = 'GPS not available on this device. Please choose an area.';
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        state.situation.lat = pos.coords.latitude;
        state.situation.lon = pos.coords.longitude;
        document.getElementById('area-confirm-text').textContent =
          `GPS location locked (${state.situation.lat.toFixed(3)}, ${state.situation.lon.toFixed(3)}) in ${state.situation.areaName}`;
        updateConnectionBanner();
        idbPut('state', { key: 'situation', value: state.situation }).catch(() => {});
        if (state.screen === 'map' || state.screen === 'safety') {
          await refreshRouteAndMap();
        }
      },
      () => {
        document.getElementById('area-confirm-text').textContent = `Using selected area: ${state.situation.areaName}`;
      }
    );
  });

  document.getElementById('start-journey-btn').addEventListener('click', () => {
    const errEl = document.getElementById('start-validation-msg');
    if (!state.situation.hazard || !state.situation.timing) {
      if (errEl) {
        errEl.textContent = !state.situation.hazard
          ? 'Please choose what is happening near you (Question 1).'
          : 'Please choose how close the danger is (Question 3).';
      }
      return;
    }
    if (errEl) errEl.textContent = '';
    idbPut('state', { key: 'situation', value: state.situation }).catch(() => {});
    renderReadyScreen();
    renderActScreen();
    updateConnectionBanner();
    const firstStep = state.situation.timing === 'soon' ? 'ready' : state.situation.timing === 'over' ? 'recover' : 'act';
    navigateTo(firstStep);
    loadRegionData().then(() => {
      renderReadyScreen();
      renderActScreen();
    });
  });

  // Save everything offline
  document.getElementById('save-offline-btn').addEventListener('click', async () => {
    await loadRegionData();
    await refreshRouteAndMap();
    document.getElementById('save-offline-status').textContent =
      'Saved guides, shelters, road map, and current safe route for offline use.';
  });

  // Decision helper
  document.getElementById('decision-helper-btn').addEventListener('click', () => {
    const water = document.getElementById('dec-water').value;
    const floor = document.getElementById('dec-floor').value;
    const hurt = document.getElementById('dec-hurt').checked;
    const out = document.getElementById('decision-helper-result');
    if (hurt) {
      out.textContent = 'Call 112 right now for medical rescue. Do not move an injured person unless fire or rising water forces you to.';
    } else if (water === 'waist' || floor === 'ground') {
      out.textContent = 'Move to higher ground or an upper concrete floor now. Follow the Safe route map if leaving.';
    } else {
      out.textContent = 'Stay where you are on an upper floor, keep your phone charged, and watch official updates.';
    }
  });

  document.getElementById('open-full-map-btn').addEventListener('click', () => navigateTo('map'));

  // Map controls
  document.getElementById('map-dest-select')?.addEventListener('change', () => refreshRouteAndMap());
  document.getElementById('zoom-in-btn').addEventListener('click', () => { state.mapZoom = Math.min(3, state.mapZoom + 0.5); renderMapScreen(); });
  document.getElementById('zoom-out-btn').addEventListener('click', () => { state.mapZoom = Math.max(1, state.mapZoom - 0.5); renderMapScreen(); });
  document.getElementById('center-me-btn').addEventListener('click', () => { state.mapPanX = 0; state.mapPanY = 0; state.mapZoom = 1; renderMapScreen(); });
  document.getElementById('safe-route-svg').addEventListener('keydown', (e) => {
    const step = 40;
    if (e.key === 'ArrowLeft') { e.preventDefault(); state.mapPanX -= step; renderMapScreen(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); state.mapPanX += step; renderMapScreen(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); state.mapPanY -= step; renderMapScreen(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); state.mapPanY += step; renderMapScreen(); }
  });
  document.getElementById('toggle-list-view-btn').addEventListener('click', () => {
    state.listView = !state.listView;
    document.getElementById('map-list-view').hidden = !state.listView;
  });
  document.getElementById('read-route-btn').addEventListener('click', () => {
    const txt = document.getElementById('map-list-view').textContent;
    if ('speechSynthesis' in window && txt) window.speechSynthesis.speak(new SpeechSynthesisUtterance(txt));
  });
  document.querySelectorAll('.map-layer-cb').forEach((cb) => cb.addEventListener('change', renderMapScreen));

  // Supplies
  document.getElementById('request-supplies-btn').addEventListener('click', async () => {
    const size = Number(document.getElementById('supply-size-input').value || 2);
    const res = await fetch('/api/supply-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ regionId: state.situation.regionId, items: ['water', 'food', 'medical_kit'], householdSize: size })
    });
    const data = await res.json();
    document.getElementById('supply-status-tracker').textContent = res.ok
      ? `Status: Request received (${data.id}) > Waiting for assignment`
      : data.error;
  });

  document.getElementById('map-request-supplies-btn').addEventListener('click', () => navigateTo('supplies'));
  document.getElementById('map-request-rescue-btn').addEventListener('click', async () => {
    const payload = {
      regionId: state.situation.regionId,
      hazardType: state.situation.hazard,
      description: 'Citizen requested rescue from Safe route map.',
      lat: state.situation.lat,
      lon: state.situation.lon,
      medicalUrgency: 'moderate',
      isTrapped: true,
      containsSensitiveData: true,
      dpdpConsent: true,
      idempotencyKey: `sos-${Date.now()}`
    };
    if (!navigator.onLine) {
      await idbPut('sosQueue', payload);
      document.getElementById('map-action-status').textContent = 'Saved on your phone, will send when signal returns. Call 112 if urgent.';
      return;
    }
    await fetch('/api/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    document.getElementById('map-action-status').textContent = 'Rescue request sent (Reported by a citizen, not verified). Call 112 in immediate danger.';
  });

  function renderPendingPhotos() {
    const previewEl = document.getElementById('photo-preview-list');
    const addMoreBtn = document.getElementById('add-more-photo-btn');
    if (addMoreBtn) addMoreBtn.hidden = state.pendingPhotos.length === 0 || state.pendingPhotos.length >= 5;
    previewEl.innerHTML = state.pendingPhotos
      .map(
        (p, idx) => `
      <div class="photo-thumb-wrap">
        <img src="${escapeHtml(p.dataUrl)}" alt="Compressed preview (${escapeHtml(p.approxKb)} KB)" class="photo-thumb" />
        <button type="button" class="photo-remove-btn" data-idx="${idx}" aria-label="Remove photo">✕</button>
      </div>`
      )
      .join('');
    previewEl.querySelectorAll('.photo-remove-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.pendingPhotos.splice(Number(btn.dataset.idx), 1);
        renderPendingPhotos();
      });
    });
  }

  document.getElementById('add-more-photo-btn')?.addEventListener('click', () => {
    document.getElementById('photo-file-input').click();
  });

  // Photo compression & reporting
  document.getElementById('photo-file-input').addEventListener('change', async (e) => {
    const remaining = Math.max(0, 5 - state.pendingPhotos.length);
    const files = [...e.target.files].slice(0, remaining);
    for (const f of files) {
      try {
        const compressed = await compressPhotoFile(f);
        state.pendingPhotos.push(compressed);
      } catch {}
    }
    e.target.value = '';
    renderPendingPhotos();
  });

  document.getElementById('photo-voice-btn').addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.onresult = (ev) => { document.getElementById('photo-note').value += ' ' + ev.results[0][0].transcript; };
    rec.start();
  });

  document.getElementById('photo-report-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('photo-status');
    const toastEl = document.getElementById('upload-toast');
    if (toastEl) toastEl.hidden = true;
    if (!state.pendingPhotos.length) {
      statusEl.textContent = 'Please take or choose at least 1 photo first.';
      return;
    }
    const payload = {
      regionId: state.situation.regionId,
      category: document.getElementById('photo-category').value,
      severity: Number(document.getElementById('photo-severity').value),
      note: document.getElementById('photo-note').value,
      lat: state.situation.lat,
      lon: state.situation.lon,
      photos: state.pendingPhotos.map(({ mimeType, dataUrl }) => ({ mimeType, dataUrl })),
      dpdpConsent: document.getElementById('photo-consent').checked,
      idempotencyKey: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clientTimestamp: new Date().toISOString()
    };

    if (!payload.dpdpConsent) {
      statusEl.textContent = 'Please tick the privacy consent box before sending.';
      return;
    }

    if (!navigator.onLine) {
      await idbPut('photoQueue', payload);
      statusEl.textContent = 'Saved on your phone, will send when signal returns.';
      return;
    }

    const headers = { 'Content-Type': 'application/json' };
    if (state.authToken) headers.Authorization = `Bearer ${state.authToken}`;
    const res = await fetch('/api/reports/photos', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      statusEl.textContent = data.error || 'Could not send photo report.';
      return;
    }
    if (toastEl) {
      toastEl.textContent = `✓ Uploaded ${payload.photos.length} photo(s)! Shared with nearby users and server.`;
      toastEl.hidden = false;
    }
    statusEl.textContent = '';
    state.pendingPhotos = [];
    document.getElementById('photo-note').value = '';
    document.getElementById('photo-file-input').value = '';
    renderPendingPhotos();
    await loadShareCommunityFeed();
    await refreshRouteAndMap();
  });

  // Recover family status
  const submitFamily = async (statusType) => {
    const res = await fetch('/api/family/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        regionId: state.situation.regionId,
        statusType,
        displayName: document.getElementById('family-name-input').value,
        lastSeenLandmark: document.getElementById('family-landmark-input').value,
        dpdpConsent: document.getElementById('family-consent').checked
      })
    });
    if (res.ok) loadRecoverScreen();
  };
  document.getElementById('mark-safe-btn').addEventListener('click', () => submitFamily('safe'));
  document.getElementById('report-missing-btn').addEventListener('click', () => submitFamily('missing'));

  // Floating AI chat
  const fab = document.getElementById('ask-ai-fab');
  const panel = document.getElementById('ai-chat-panel');
  fab.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
  });
  document.getElementById('close-ai-btn').addEventListener('click', () => {
    panel.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
  });
  document.getElementById('ai-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip-btn');
    if (btn) sendAiQuestion(btn.textContent);
  });
  document.getElementById('ai-chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('ai-input');
    const q = inp.value.trim();
    if (q) {
      inp.value = '';
      sendAiQuestion(q);
    }
  });
  document.getElementById('ai-read-btn').addEventListener('click', () => {
    const last = state.chatHistory[state.chatHistory.length - 1];
    if (last && 'speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(last.text));
  });
  document.getElementById('ai-speak-btn').addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.onresult = (ev) => { document.getElementById('ai-input').value = ev.results[0][0].transcript; };
    rec.start();
  });

  // Coordinator & Tools
  document.getElementById('coord-assign-btn').addEventListener('click', async () => {
    const res = await fetch('/api/vehicles/assign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ regionId: state.situation.regionId })
    });
    const data = await res.json();
    document.getElementById('coord-status').textContent = data.assigned
      ? `${data.reason} (Demo / Simulation)`
      : data.reason;
    loadCoordinatorPanel();
  });
  document.getElementById('coord-refresh-btn').addEventListener('click', loadCoordinatorPanel);
  document.getElementById('supplier-stock-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch(`/api/inventory/${state.situation.regionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        waterLitres: Number(document.getElementById('sup-water').value),
        foodPackets: Number(document.getElementById('sup-food').value),
        medicalKits: Number(document.getElementById('sup-meds').value),
        powerBanks: Number(document.getElementById('sup-power').value)
      })
    });
    document.getElementById('supplier-status').textContent = res.ok ? 'Stock updated.' : 'Could not update stock.';
  });

  // Demo button
  document.getElementById('demo-flood-btn').addEventListener('click', async () => {
    state.situation = {
      hazard: 'flood',
      regionId: 'hyderabad',
      areaName: 'Hyderabad (Musi Basin)',
      lat: 17.385,
      lon: 78.4867,
      timing: 'now'
    };
    await fetch('/api/demo/hyderabad-flood', { method: 'POST' });
    await loadRegionData();
    renderReadyScreen();
    renderActScreen();
    updateConnectionBanner();
    navigateTo('map');
  });

  // Offline survival tools
  const flashOverlay = document.getElementById('flashlight-overlay');
  document.getElementById('siren-btn').addEventListener('click', (e) => toggleSiren(e.currentTarget));
  document.getElementById('flashlight-btn').addEventListener('click', () => toggleFlashlightOverlay(flashOverlay));
  document.getElementById('close-flashlight-btn').addEventListener('click', () => toggleFlashlightOverlay(flashOverlay));
  document.getElementById('morse-btn').addEventListener('click', () =>
    triggerMorseSOS(document.getElementById('morse-status'), flashOverlay)
  );

  // Account registration, login & logout
  document.getElementById('show-register-btn')?.addEventListener('click', () => {
    document.getElementById('login-form').hidden = true;
    document.getElementById('register-form').hidden = false;
  });

  document.getElementById('show-login-btn')?.addEventListener('click', () => {
    document.getElementById('register-form').hidden = true;
    document.getElementById('login-form').hidden = false;
  });

  document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('reg-status');
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: document.getElementById('reg-name').value,
        phone: document.getElementById('reg-phone').value,
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value,
        dpdpConsent: document.getElementById('reg-consent').checked
      })
    });
    const data = await res.json();
    if (!res.ok) {
      statusEl.textContent = data.error || 'Could not create account.';
      return;
    }
    state.authToken = data.token;
    state.authUser = data.user;
    await idbPut('state', { key: 'auth', value: { token: data.token, user: data.user } });
    statusEl.textContent = 'Account created and signed in.';
    renderAccountScreen();
    navigateTo('start');
  });

  document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('login-status');
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: document.getElementById('login-identifier').value,
        password: document.getElementById('login-password').value
      })
    });
    const data = await res.json();
    if (!res.ok) {
      statusEl.textContent = data.error || 'Could not log in.';
      return;
    }
    state.authToken = data.token;
    state.authUser = data.user;
    await idbPut('state', { key: 'auth', value: { token: data.token, user: data.user } });
    statusEl.textContent = 'Logged in successfully.';
    renderAccountScreen();
    navigateTo('start');
  });

  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    state.authToken = null;
    state.authUser = null;
    await idbDelete('state', 'auth');
    renderAccountScreen();
    navigateTo('account');
  });

  window.addEventListener('online', () => {
    updateConnectionBanner();
    syncOfflineQueues();
  });
  window.addEventListener('offline', updateConnectionBanner);
}

async function boot() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  const initialHash = location.hash.replace('#', '') || 'start';
  if (initialHash !== 'start') {
    const savedSit = await idbGet('state', 'situation');
    if (savedSit?.value) state.situation = savedSit.value;
  }
  const savedTicks = await idbGet('state', 'checklistTicks');
  if (savedTicks?.value) state.checklistTicks = savedTicks.value;
  const savedChat = await idbGet('state', 'chatHistory');
  if (savedChat?.value) {
    state.chatHistory = savedChat.value;
  }
  renderChat();

  const savedAuth = await idbGet('state', 'auth');
  if (savedAuth?.value?.token && savedAuth?.value?.user) {
    state.authToken = savedAuth.value.token;
    state.authUser = savedAuth.value.user;
  }
  renderAccountScreen();

  initCompass(document.getElementById('compass-output'));
  setupEvents();
  syncStartScreenUi();
  updateConnectionBanner();
  await Promise.all([loadRegionData(), loadStaticKnowledge()]);

  const isLoggedIn = Boolean(state.authToken && state.authUser);
  if (!isLoggedIn) {
    navigateTo('account', false);
  } else {
    navigateTo(initialHash === 'account' ? 'start' : initialHash, false);
  }
}

boot();
