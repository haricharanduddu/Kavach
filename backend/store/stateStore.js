import crypto from 'crypto';
import { computeDeterministicTriage } from '../services/triage.js';
import { maskReportForPublic } from '../services/security.js';
import { computeSafeRoute } from '../services/router.js';
import { SupabaseRestClient } from '../services/supabaseClient.js';
import { hashPassword, verifyPassword, signAuthToken, toPublicUser } from '../services/auth.js';
import { logger } from '../utils/logger.js';

function roundCoord100m(val) {
  return Math.round(Number(val) * 1000) / 1000;
}

const DEFAULT_VEHICLES = [
  {
    id: 'veh-hyd-boat-1',
    regionId: 'hyderabad',
    type: 'boat',
    label: 'Demo Rescue Boat RB-01',
    status: 'available',
    position: { lat: 17.376, lon: 78.478 },
    lastUpdate: new Date().toISOString(),
    assignedRequestId: null,
    etaMinutes: null,
    capacity: 8,
    isSimulation: true,
    source: 'Demo / Simulation'
  },
  {
    id: 'veh-hyd-amb-1',
    regionId: 'hyderabad',
    type: 'ambulance',
    label: 'Demo Ambulance A-108',
    status: 'available',
    position: { lat: 17.4216, lon: 78.4526 },
    lastUpdate: new Date().toISOString(),
    assignedRequestId: null,
    etaMinutes: null,
    capacity: 2,
    isSimulation: true,
    source: 'Demo / Simulation'
  },
  {
    id: 'veh-hyd-truck-1',
    regionId: 'hyderabad',
    type: 'supply_truck',
    label: 'Demo Supply Truck ST-04',
    status: 'available',
    position: { lat: 17.3921, lon: 78.5162 },
    lastUpdate: new Date().toISOString(),
    assignedRequestId: null,
    etaMinutes: null,
    capacity: 400,
    isSimulation: true,
    source: 'Demo / Simulation'
  },
  {
    id: 'veh-vskp-res-1',
    regionId: 'visakhapatnam',
    type: 'rescue',
    label: 'Demo Rescue Unit V-02',
    status: 'available',
    position: { lat: 17.7412, lon: 83.3345 },
    lastUpdate: new Date().toISOString(),
    assignedRequestId: null,
    etaMinutes: null,
    capacity: 6,
    isSimulation: true,
    source: 'Demo / Simulation'
  },
  {
    id: 'veh-vja-boat-1',
    regionId: 'vijayawada',
    type: 'boat',
    label: 'Demo Boat Squad K-03',
    status: 'available',
    position: { lat: 16.5048, lon: 80.6352 },
    lastUpdate: new Date().toISOString(),
    assignedRequestId: null,
    etaMinutes: null,
    capacity: 8,
    isSimulation: true,
    source: 'Demo / Simulation'
  }
];

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const DEFAULT_INVENTORY = {
  hyderabad: {
    regionId: 'hyderabad',
    waterLitres: 4200,
    foodPackets: 1850,
    medicalKits: 240,
    powerBanks: 110,
    rescueGearSets: 38,
    updatedAt: new Date().toISOString()
  },
  visakhapatnam: {
    regionId: 'visakhapatnam',
    waterLitres: 3600,
    foodPackets: 1500,
    medicalKits: 200,
    powerBanks: 95,
    rescueGearSets: 42,
    updatedAt: new Date().toISOString()
  },
  vijayawada: {
    regionId: 'vijayawada',
    waterLitres: 3900,
    foodPackets: 1600,
    medicalKits: 210,
    powerBanks: 80,
    rescueGearSets: 45,
    updatedAt: new Date().toISOString()
  }
};

export class StateStore {
  constructor(options = {}) {
    this.demoMode = options.demoMode ?? true;
    this.firestoreEnabled = options.firestoreEnabled ?? false;
    this.firestore = null;
    this.supabase = new SupabaseRestClient({
      url: options.supabaseUrl ?? process.env.SUPABASE_URL,
      key: options.supabaseKey ?? process.env.SUPABASE_KEY
    });
    this.ttlMs = options.ttlMs ?? 6 * 60 * 60 * 1000; // 6 hours default TTL

    this.reports = [];
    this.users = [];
    this.supplyRequests = [];
    this.dispatches = [];
    this.auditLog = [];
    this.vehicles = structuredClone(DEFAULT_VEHICLES);
    this.familyStatus = [];
    this.inventory = structuredClone(DEFAULT_INVENTORY);
    this.idempotencyCache = new Map();
    this.demoScenarioActive = false;

    if (!this.demoMode && this.firestoreEnabled) {
      this._initFirestore();
    }
  }

  async _initFirestore() {
    try {
      const { Firestore } = await import('@google-cloud/firestore');
      this.firestore = new Firestore();
      logger.info('Firestore persistence initialized');
    } catch (err) {
      logger.warn('Firestore unavailable, falling back to Single-Instance Demo Mode', {
        error: err.message
      });
      this.firestore = null;
    }
  }

  getPersistenceInfo() {
    if (this.firestore) {
      return {
        mode: 'FIRESTORE_MULTI_INSTANCE',
        label: 'Cloud Firestore Multi-Instance Persistence',
        statelessNote: 'State is persisted across Cloud Run instances via Firestore.'
      };
    }
    if (this.supabase?.isConfigured()) {
      return {
        mode: 'SUPABASE_CONNECTED',
        label: 'Supabase PostgreSQL Persistence (with In-Memory Cache)',
        statelessNote: `Connected to ${this.supabase.url}; falls back to local memory if offline.`
      };
    }
    return {
      mode: 'SINGLE_INSTANCE_DEMO',
      label: 'Single-Instance Demo Mode (In-Memory + Seed)',
      statelessNote:
        'Cloud Run containers are stateless; in-memory state resets on scale-to-zero or multi-instance scaling. Enable FIRESTORE_ENABLED=true & DEMO_MODE=false for production persistence.'
    };
  }

  appendAudit(actorRole, action, details = {}) {
    const entry = {
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      actorRole,
      action,
      details
    };
    this.auditLog.unshift(entry);
    if (this.auditLog.length > 500) this.auditLog.length = 500;
    if (this.firestore) {
      this.firestore.collection('audit_log').doc(entry.id).set(entry).catch(() => {});
    }
    if (this.supabase?.isConfigured()) {
      this.supabase.upsert('audit_log', {
        id: entry.id,
        timestamp: entry.timestamp,
        actor_role: entry.actorRole,
        action: entry.action,
        details: entry.details
      });
    }
    return entry;
  }

  pruneExpiredReports(now = Date.now()) {
    const before = this.reports.length;
    this.reports = this.reports.filter((r) => new Date(r.ttlExpiresAt).getTime() > now);
    return before - this.reports.length;
  }

  submitReport(input, { imdSeverity = 'YELLOW', actorRole = 'citizen' } = {}) {
    this.pruneExpiredReports();

    if (input.idempotencyKey && this.idempotencyCache.has(input.idempotencyKey)) {
      return {
        deduplicatedByIdempotency: true,
        merged: false,
        report: maskReportForPublic(this.idempotencyCache.get(input.idempotencyKey))
      };
    }

    const nowMs = Date.now();
    const clientMs = input.clientTimestamp ? new Date(input.clientTimestamp).getTime() : nowMs;
    const resolvedTimestamp = new Date(Math.min(nowMs, Number.isFinite(clientMs) ? clientMs : nowMs)).toISOString();

    // Check duplicate merge by proximity (< 0.5 km) + same hazardType
    const existing = this.reports.find(
      (r) =>
        r.regionId === input.regionId &&
        r.hazardType === input.hazardType &&
        haversineKm(r.lat, r.lon, input.lat, input.lon) <= 0.5
    );

    if (existing) {
      existing.corroborations += 1;
      existing.confidenceScore = Math.min(0.99, Number((existing.confidenceScore + 0.12).toFixed(2)));
      existing.ttlExpiresAt = new Date(nowMs + this.ttlMs).toISOString();
      if (input.isTrapped) existing.isTrapped = true;
      // Recompute deterministic triage (never downgraded)
      const nextTriage = computeDeterministicTriage({
        medicalUrgency: input.medicalUrgency,
        isTrapped: existing.isTrapped,
        vulnerableGroups: [...new Set([...existing.vulnerableGroups, ...(input.vulnerableGroups || [])])],
        imdSeverity
      });
      if (nextTriage.score > existing.triage.score) {
        existing.triage = nextTriage;
      }
      if (input.idempotencyKey) this.idempotencyCache.set(input.idempotencyKey, existing);
      this.appendAudit(actorRole, 'REPORT_MERGED', { reportId: existing.id, corroborations: existing.corroborations });
      return {
        deduplicatedByIdempotency: false,
        merged: true,
        report: maskReportForPublic(existing)
      };
    }

    const triage = computeDeterministicTriage({
      medicalUrgency: input.medicalUrgency,
      isTrapped: input.isTrapped,
      vulnerableGroups: input.vulnerableGroups,
      imdSeverity
    });

    const baseConfidence = input.isProxyReport ? 0.72 : 0.58;
    const detailBonus = input.description.length > 40 ? 0.1 : 0;

    const report = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      ...input,
      triage,
      corroborations: 1,
      confidenceScore: Number(Math.min(0.95, baseConfidence + detailBonus).toFixed(2)),
      status: 'OPEN',
      isSimulation: Boolean(input.isSimulation),
      createdAt: resolvedTimestamp,
      ttlExpiresAt: new Date(nowMs + this.ttlMs).toISOString()
    };

    this.reports.unshift(report);
    if (input.idempotencyKey) this.idempotencyCache.set(input.idempotencyKey, report);
    this.appendAudit(actorRole, 'REPORT_CREATED', {
      reportId: report.id,
      priority: report.triage.priority,
      score: report.triage.score
    });

    if (this.firestore) {
      this.firestore.collection('reports').doc(report.id).set(report).catch(() => {});
    }
    if (this.supabase?.isConfigured()) {
      this.supabase.upsert('reports', {
        id: report.id,
        region_id: report.regionId,
        hazard_type: report.hazardType,
        category: report.category || report.hazardType,
        severity: report.severity || null,
        description: report.description,
        lat: report.lat,
        lon: report.lon,
        triage_priority: report.triage.priority,
        triage_score: report.triage.score,
        corroborations: report.corroborations,
        confidence_score: report.confidenceScore,
        is_simulation: report.isSimulation,
        created_at: report.createdAt,
        ttl_expires_at: report.ttlExpiresAt
      });
    }

    return {
      deduplicatedByIdempotency: false,
      merged: false,
      report: maskReportForPublic(report)
    };
  }

  listReports(regionId) {
    this.pruneExpiredReports();
    const list = regionId ? this.reports.filter((r) => r.regionId === regionId) : this.reports;
    return [...list]
      .sort((a, b) => b.triage.score - a.triage.score)
      .map((r) => ({
        ...maskReportForPublic(r),
        lat: roundCoord100m(r.lat),
        lon: roundCoord100m(r.lon),
        unverifiedLabel: r.unverifiedLabel || 'Reported by a citizen, not verified'
      }));
  }

  async registerUser({ fullName, phone, email, password, dpdpConsent }) {
    const normEmail = email.trim().toLowerCase();
    const normPhone = phone.replace(/[\s\-]/g, '');

    if (this.supabase?.isConfigured() && !this.users.length) {
      const { ok, rows } = await this.supabase.select('users', 'select=*&limit=200');
      if (ok) {
        for (const row of rows) {
          if (!this.users.some((u) => u.id === row.id)) {
            this.users.push({
              id: row.id,
              fullName: row.full_name,
              email: row.email,
              phone: row.phone,
              passwordHash: row.password_hash,
              dpdpConsent: row.dpdp_consent,
              createdAt: row.created_at
            });
          }
        }
      }
    }

    const exists = this.users.find(
      (u) => u.email === normEmail || u.phone === normPhone
    );
    if (exists) {
      return { ok: false, status: 409, error: 'An account with this email or phone number already exists.' };
    }

    const user = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      fullName: fullName.trim(),
      email: normEmail,
      phone: normPhone,
      passwordHash: hashPassword(password),
      dpdpConsent: Boolean(dpdpConsent),
      createdAt: new Date().toISOString()
    };
    this.users.push(user);

    if (this.supabase?.isConfigured()) {
      this.supabase.upsert('users', {
        id: user.id,
        full_name: user.fullName,
        email: user.email,
        phone: user.phone,
        password_hash: user.passwordHash,
        dpdp_consent: user.dpdpConsent,
        created_at: user.createdAt
      });
    }

    this.appendAudit('account', 'USER_REGISTERED', { userId: user.id });
    return { ok: true, user: toPublicUser(user), token: signAuthToken(user) };
  }

  async loginUser({ identifier, password }) {
    const norm = identifier.trim().toLowerCase().replace(/[\s\-]/g, '');

    if (this.supabase?.isConfigured()) {
      const { ok, rows } = await this.supabase.select('users', 'select=*&limit=200');
      if (ok) {
        for (const row of rows) {
          if (!this.users.some((u) => u.id === row.id)) {
            this.users.push({
              id: row.id,
              fullName: row.full_name,
              email: row.email,
              phone: row.phone,
              passwordHash: row.password_hash,
              dpdpConsent: row.dpdp_consent,
              createdAt: row.created_at
            });
          }
        }
      }
    }

    const user = this.users.find(
      (u) => u.email === identifier.trim().toLowerCase() || u.phone === norm
    );
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return { ok: false, status: 401, error: 'Incorrect email/phone or password.' };
    }

    this.appendAudit('account', 'USER_LOGGED_IN', { userId: user.id });
    return { ok: true, user: toPublicUser(user), token: signAuthToken(user) };
  }

  getUserById(userId) {
    const u = this.users.find((x) => x.id === userId);
    return u ? toPublicUser(u) : null;
  }

  async hydrateReportsFromSupabase(regionId) {
    if (!this.supabase?.isConfigured()) return;
    const query = regionId
      ? `select=*&region_id=eq.${encodeURIComponent(regionId)}&order=created_at.desc&limit=50`
      : 'select=*&order=created_at.desc&limit=50';
    const { ok, rows } = await this.supabase.select('reports', query);
    if (!ok) return;
    for (const row of rows) {
      if (this.reports.some((r) => r.id === row.id)) continue;
      this.reports.push({
        id: row.id,
        regionId: row.region_id,
        hazardType: row.hazard_type,
        category: row.category || row.hazard_type,
        severity: row.severity || 2,
        description: row.description || '',
        lat: row.lat,
        lon: row.lon,
        photos: Array.isArray(row.photos) ? row.photos : [],
        postedByName: row.posted_by_name || 'Community member',
        triage: { priority: row.triage_priority || 'P3', score: row.triage_score || 30, label: 'MODERATE' },
        corroborations: row.corroborations || 1,
        confirmations: row.corroborations || 1,
        oldFlags: 0,
        confidenceScore: row.confidence_score || 0.6,
        isSimulation: Boolean(row.is_simulation),
        unverifiedLabel: 'Reported by a citizen, not verified',
        createdAt: row.created_at,
        ttlExpiresAt: row.ttl_expires_at || new Date(Date.now() + this.ttlMs).toISOString()
      });
    }
  }

  async submitPhotoReport(input, { imdSeverity = 'ORANGE', actorRole = 'citizen', user = null } = {}) {
    this.pruneExpiredReports();
    if (input.idempotencyKey && this.idempotencyCache.has(input.idempotencyKey)) {
      return {
        deduplicatedByIdempotency: true,
        report: maskReportForPublic(this.idempotencyCache.get(input.idempotencyKey))
      };
    }

    const urgencyMap = { 1: 'none', 2: 'minor', 3: 'moderate', 4: 'critical' };
    const medicalUrgency = urgencyMap[input.severity] || 'minor';
    const triage = computeDeterministicTriage({
      medicalUrgency,
      isTrapped: input.category === 'people_need_help' && input.severity >= 3,
      vulnerableGroups: [],
      imdSeverity
    });

    const nowMs = Date.now();
    const report = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      regionId: input.regionId,
      hazardType: input.category === 'blocked_road' ? 'blocked_road' : input.category,
      category: input.category,
      severity: input.severity,
      description: input.note || `Citizen photo report: ${input.category}`,
      lat: input.lat,
      lon: input.lon,
      photos: input.photos,
      postedByName: user ? user.fullName.split(' ')[0] : 'Community member',
      triage,
      corroborations: 1,
      confirmations: 1,
      oldFlags: 0,
      confidenceScore: 0.65,
      status: 'OPEN',
      isSimulation: false,
      unverifiedLabel: 'Reported by a citizen, not verified',
      dpdpConsent: input.dpdpConsent,
      createdAt: input.clientTimestamp || new Date(nowMs).toISOString(),
      ttlExpiresAt: new Date(nowMs + this.ttlMs).toISOString()
    };

    this.reports.unshift(report);
    if (input.idempotencyKey) this.idempotencyCache.set(input.idempotencyKey, report);
    this.appendAudit(actorRole, 'PHOTO_REPORT_CREATED', {
      reportId: report.id,
      category: report.category,
      photoCount: report.photos.length
    });
    if (this.firestore) {
      this.firestore.collection('reports').doc(report.id).set(report).catch(() => {});
    }
    if (this.supabase?.isConfigured()) {
      await this.supabase.upsert('reports', {
        id: report.id,
        region_id: report.regionId,
        hazard_type: report.hazardType,
        category: report.category,
        severity: report.severity,
        description: report.description,
        lat: report.lat,
        lon: report.lon,
        photos: report.photos,
        posted_by_name: report.postedByName,
        triage_priority: report.triage.priority,
        triage_score: report.triage.score,
        corroborations: report.corroborations,
        confidence_score: report.confidenceScore,
        is_simulation: false,
        created_at: report.createdAt,
        ttl_expires_at: report.ttlExpiresAt
      });
    }
    if (this.supabase?.isConfigured()) {
      this.supabase.upsert('reports', {
        id: report.id,
        region_id: report.regionId,
        hazard_type: report.hazardType,
        category: report.category || report.hazardType,
        severity: report.severity || null,
        description: report.description,
        lat: report.lat,
        lon: report.lon,
        triage_priority: report.triage.priority,
        triage_score: report.triage.score,
        corroborations: report.corroborations,
        confidence_score: report.confidenceScore,
        is_simulation: report.isSimulation,
        created_at: report.createdAt,
        ttl_expires_at: report.ttlExpiresAt
      });
    }
    return {
      deduplicatedByIdempotency: false,
      report: {
        ...maskReportForPublic(report),
        lat: roundCoord100m(report.lat),
        lon: roundCoord100m(report.lon)
      }
    };
  }

  confirmReport(reportId, actorRole = 'citizen') {
    const r = this.reports.find((x) => x.id === reportId);
    if (!r) return null;
    r.confirmations = (r.confirmations || 1) + 1;
    r.corroborations = (r.corroborations || 1) + 1;
    r.confidenceScore = Math.min(0.99, Number((r.confidenceScore + 0.1).toFixed(2)));
    this.appendAudit(actorRole, 'REPORT_CONFIRMED', { reportId, confirmations: r.confirmations });
    return maskReportForPublic(r);
  }

  flagReportOld(reportId, actorRole = 'citizen') {
    const r = this.reports.find((x) => x.id === reportId);
    if (!r) return null;
    r.oldFlags = (r.oldFlags || 0) + 1;
    r.confidenceScore = Math.max(0.1, Number((r.confidenceScore - 0.15).toFixed(2)));
    this.appendAudit(actorRole, 'REPORT_FLAGGED_OLD', { reportId, oldFlags: r.oldFlags });
    return maskReportForPublic(r);
  }

  listVehicles(regionId) {
    const list = regionId ? this.vehicles.filter((v) => v.regionId === regionId) : this.vehicles;
    return list.map((v) => ({ ...v }));
  }

  updateVehicleLocation(vehicleId, updates, actorRole = 'responder') {
    const v = this.vehicles.find((x) => x.id === vehicleId);
    if (!v) return null;
    if (Number.isFinite(updates.lat) && Number.isFinite(updates.lon)) {
      v.position = { lat: updates.lat, lon: updates.lon };
    }
    if (updates.status) v.status = updates.status;
    if (updates.etaMinutes !== undefined) v.etaMinutes = updates.etaMinutes;
    v.lastUpdate = new Date().toISOString();
    this.appendAudit(actorRole, 'VEHICLE_LOCATION_UPDATED', { vehicleId, status: v.status });
    return { ...v };
  }

  assignNearestVehicleByRoute({ regionId, requestId, targetLat, targetLon, preferredType }, actorRole = 'coordinator') {
    const candidates = this.vehicles.filter(
      (v) =>
        v.regionId === regionId &&
        v.status === 'available' &&
        (!preferredType || v.type === preferredType)
    );
    const pool = candidates.length
      ? candidates
      : this.vehicles.filter((v) => v.regionId === regionId && v.status === 'available');

    if (!pool.length) return { assigned: false, reason: 'No available vehicles in this region.' };

    let best = null;
    for (const v of pool) {
      const route = computeSafeRoute({
        regionId,
        fromLat: v.position.lat,
        fromLon: v.position.lon,
        reports: this.reports,
        imdLevel: this.demoScenarioActive ? 'RED' : 'ORANGE'
      });
      if (route.noSafeRoute) continue;
      const dist = route.primaryRoute.distanceMeters;
      if (!best || dist < best.route.primaryRoute.distanceMeters) {
        best = { vehicle: v, route };
      }
    }

    if (!best) {
      return { assigned: false, reason: 'No safe route available for any vehicle right now.' };
    }

    best.vehicle.status = 'on_the_way';
    best.vehicle.assignedRequestId = requestId || null;
    best.vehicle.etaMinutes = best.route.primaryRoute.estimatedMinutes;
    best.vehicle.lastUpdate = new Date().toISOString();

    const reason = `Selected ${best.vehicle.label} because it has the shortest safe route (${best.route.primaryRoute.distanceMeters}m, ~${best.vehicle.etaMinutes} min).`;
    this.appendAudit(actorRole, 'VEHICLE_ASSIGNED_BY_ROUTE', {
      vehicleId: best.vehicle.id,
      requestId,
      etaMinutes: best.vehicle.etaMinutes
    });

    return {
      assigned: true,
      vehicle: { ...best.vehicle },
      route: best.route,
      reason,
      isSimulation: best.vehicle.isSimulation
    };
  }

  recordFamilyStatus(entry, actorRole = 'citizen') {
    const item = {
      id: `fam-${crypto.randomUUID().slice(0, 8)}`,
      regionId: entry.regionId || 'hyderabad',
      statusType: entry.statusType, // 'safe' | 'missing'
      displayName: entry.displayName,
      lastSeenLandmark: entry.lastSeenLandmark || '',
      contactMasked: entry.contactPhone ? `******${entry.contactPhone.slice(-4)}` : null,
      createdAt: new Date().toISOString(),
      ttlExpiresAt: new Date(Date.now() + this.ttlMs).toISOString()
    };
    this.familyStatus.unshift(item);
    this.appendAudit(actorRole, 'FAMILY_STATUS_RECORDED', { statusType: item.statusType, id: item.id });
    return item;
  }

  listFamilyStatus(regionId) {
    const now = Date.now();
    this.familyStatus = this.familyStatus.filter((f) => new Date(f.ttlExpiresAt).getTime() > now);
    return regionId ? this.familyStatus.filter((f) => f.regionId === regionId) : this.familyStatus;
  }

  createSupplyRequest(req) {
    const item = {
      id: `sup-${crypto.randomUUID().slice(0, 8)}`,
      regionId: req.regionId || 'hyderabad',
      items: req.items || ['water', 'medical_kit'],
      householdSize: Number(req.householdSize || 2),
      priority: req.priority || 'P2',
      status: 'QUEUED',
      createdAt: new Date().toISOString(),
      isSimulation: Boolean(req.isSimulation)
    };
    this.supplyRequests.unshift(item);
    this.appendAudit('citizen', 'SUPPLY_REQUEST_CREATED', { requestId: item.id, regionId: item.regionId });
    return item;
  }

  updateInventory(regionId, updates, actorRole = 'supplier') {
    const current = this.inventory[regionId] || { ...DEFAULT_INVENTORY.hyderabad, regionId };
    const next = {
      ...current,
      waterLitres: Math.max(0, Number(updates.waterLitres ?? current.waterLitres)),
      foodPackets: Math.max(0, Number(updates.foodPackets ?? current.foodPackets)),
      medicalKits: Math.max(0, Number(updates.medicalKits ?? current.medicalKits)),
      powerBanks: Math.max(0, Number(updates.powerBanks ?? current.powerBanks)),
      rescueGearSets: Math.max(0, Number(updates.rescueGearSets ?? current.rescueGearSets)),
      updatedAt: new Date().toISOString()
    };
    this.inventory[regionId] = next;
    this.appendAudit(actorRole, 'INVENTORY_UPDATED', { regionId });
    return next;
  }

  createDispatch(dispatch, actorRole = 'coordinator') {
    const entry = {
      id: `dsp-${crypto.randomUUID().slice(0, 8)}`,
      regionId: dispatch.regionId || 'hyderabad',
      vehicleLabel: dispatch.vehicleLabel || 'Demo Relief Van RV-04',
      targetReportId: dispatch.targetReportId || null,
      corridor: dispatch.corridor || 'NH65 High-Ground Corridor',
      status: 'EN_ROUTE',
      isSimulation: true,
      createdAt: new Date().toISOString()
    };
    this.dispatches.unshift(entry);
    this.appendAudit(actorRole, 'VEHICLE_DISPATCHED', {
      dispatchId: entry.id,
      vehicleLabel: entry.vehicleLabel
    });
    return entry;
  }

  seedHyderabadFloodDemo() {
    this.demoScenarioActive = true;
    this.reports = [];
    this.dispatches = [];
    this.supplyRequests = [];
    this.vehicles = structuredClone(DEFAULT_VEHICLES);

    const r1 = this.submitReport(
      {
        regionId: 'hyderabad',
        hazardType: 'flood',
        description: 'Demo / Simulation: Knee-to-waist water entering ground floor near Musi bank; elderly resident and infant on 1st floor.',
        lat: 17.375,
        lon: 78.481,
        medicalUrgency: 'critical',
        isTrapped: true,
        vulnerableGroups: ['elderly', 'infant'],
        isProxyReport: false,
        containsSensitiveData: true,
        dpdpConsent: true,
        reporterPhone: '9000012345',
        minorOrMissingName: '',
        isSimulation: true
      },
      { imdSeverity: 'RED', actorRole: 'demo_seed' }
    );

    const r2 = this.submitReport(
      {
        regionId: 'hyderabad',
        hazardType: 'flood',
        description: 'Demo / Simulation: Nallakunta main road submerged; 2 cars stalled near underpass, passengers moved to elevated shopfront.',
        lat: 17.398,
        lon: 78.504,
        medicalUrgency: 'minor',
        isTrapped: false,
        vulnerableGroups: [],
        isProxyReport: true,
        containsSensitiveData: false,
        dpdpConsent: true,
        reporterPhone: '',
        minorOrMissingName: '',
        isSimulation: true
      },
      { imdSeverity: 'RED', actorRole: 'volunteer' }
    );

    const sup = this.createSupplyRequest({
      regionId: 'hyderabad',
      items: ['clean_water', 'ors_packets', 'insulin_coldpack'],
      householdSize: 5,
      priority: 'P1',
      isSimulation: true
    });

    const dsp = this.createDispatch(
      {
        regionId: 'hyderabad',
        vehicleLabel: 'Demo Rescue Boat RB-01',
        targetReportId: r1.report.id,
        corridor: 'NH65 High-Ground Corridor -> Musi Bank Sector'
      },
      'coordinator'
    );

    const vehAssign = this.assignNearestVehicleByRoute(
      { regionId: 'hyderabad', requestId: r1.report.id, preferredType: 'boat' },
      'demo_seed'
    );

    this.appendAudit('system', 'HYDERABAD_60S_DEMO_ACTIVATED', {
      seededReports: 2,
      dispatchId: dsp.id
    });

    return {
      scenario: 'Hyderabad Flash Flood (60s Demo)',
      isSimulation: true,
      reports: [r1.report, r2.report],
      supplyRequest: sup,
      dispatch: dsp,
      vehicleAssignment: vehAssign
    };
  }
}

export const stateStore = new StateStore({
  demoMode: process.env.DEMO_MODE !== 'false',
  firestoreEnabled: process.env.FIRESTORE_ENABLED === 'true'
});
