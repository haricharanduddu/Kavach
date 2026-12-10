import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { getDossier, listDossierSummaries } from '../data/dossiers.js';
import {
  DISASTER_PLAYBOOKS,
  PRE_OUTAGE_PREP_CHECKLIST,
  SAFETY_CORRECTIONS
} from '../data/playbooks.js';
import { FIRST_AID_GUIDES, FIRST_AID_STOP_RULE } from '../data/firstAid.js';
import {
  SITUATIONAL_MODES,
  VULNERABLE_PROTOCOLS,
  PSYCHOLOGICAL_FIRST_AID,
  RUMOR_CONTROL,
  POST_FLOOD_DISEASE_ALERTS,
  RECOVERY_TOOLS
} from '../data/humanitarian.js';
import { getRegionOfficialFeeds, parseSachetCapAlert } from '../services/officialFeeds.js';
import { reportInputSchema, sanitizeUntrustedText, validateReportConsent } from '../services/security.js';
import { computeSafeRoute, getRegionRoadGraph } from '../services/router.js';
import { registerSchema, loginSchema, verifyAuthToken } from '../services/auth.js';
import { stateStore } from '../store/stateStore.js';
import { geminiSwarm } from '../services/geminiSwarm.js';

export function createApiRouter({ store = stateStore, swarm = geminiSwarm } = {}) {
  const router = express.Router();

  const writeLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many submissions. Please wait 1 minute or Call 112 for urgent help.' }
  });

  router.get('/meta', async (_req, res) => {
    const supabaseStatus = store.supabase?.isConfigured()
      ? { configured: true, url: store.supabase.url }
      : { configured: false };
    res.json({
      app: 'Kavach',
      persistence: store.getPersistenceInfo(),
      supabase: supabaseStatus,
      demoScenarioActive: store.demoScenarioActive,
      emergencyNumber: '112',
      disclaimer:
        'Kavach supplements—and never replaces—official 112, NDMA, IMD, and state disaster instructions.'
    });
  });

  router.get('/supabase/status', async (_req, res) => {
    const status = store.supabase ? await store.supabase.checkHealth() : { configured: false };
    res.json(status);
  });

  router.get('/dossiers', (_req, res) => {
    res.json({ regions: listDossierSummaries() });
  });

  router.get('/dossiers/:regionId', (req, res) => {
    res.json(getDossier(req.params.regionId));
  });

  router.get('/feeds/:regionId', async (req, res) => {
    const dossier = getDossier(req.params.regionId);
    const feeds = await getRegionOfficialFeeds(dossier, {
      demoFloodActive: store.demoScenarioActive
    });
    res.json(feeds);
  });

  router.post('/feeds/sachet-parse', (req, res) => {
    const parsed = parseSachetCapAlert(req.body?.cap ?? req.body);
    res.json(parsed);
  });

  router.get('/playbooks', (_req, res) => {
    res.json({
      preOutageChecklist: PRE_OUTAGE_PREP_CHECKLIST,
      safetyCorrections: SAFETY_CORRECTIONS,
      playbooks: DISASTER_PLAYBOOKS
    });
  });

  router.get('/first-aid', (_req, res) => {
    res.json({
      stopAndGetProfessionalRule: FIRST_AID_STOP_RULE,
      guides: FIRST_AID_GUIDES
    });
  });

  router.get('/humanitarian', (_req, res) => {
    res.json({
      situationalModes: SITUATIONAL_MODES,
      vulnerableProtocols: VULNERABLE_PROTOCOLS,
      psychologicalFirstAid: PSYCHOLOGICAL_FIRST_AID,
      rumorControl: RUMOR_CONTROL,
      postFloodDiseaseAlerts: POST_FLOOD_DISEASE_ALERTS,
      recoveryTools: RECOVERY_TOOLS
    });
  });

  function getOptionalUser(req) {
    const auth = req.header('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const payload = verifyAuthToken(token);
    if (!payload) return null;
    return store.getUserById(payload.sub) || { id: payload.sub, fullName: payload.name || 'Community member' };
  }

  router.post('/auth/register', writeLimiter, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details' });
    }
    const result = await store.registerUser(parsed.data);
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.status(201).json({ user: result.user, token: result.token });
  });

  router.post('/auth/login', writeLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login details' });
    }
    const result = await store.loginUser(parsed.data);
    if (!result.ok) {
      return res.status(result.status || 401).json({ error: result.error });
    }
    return res.json({ user: result.user, token: result.token });
  });

  router.get('/auth/me', (req, res) => {
    const user = getOptionalUser(req);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    return res.json({ user });
  });

  router.get('/reports', async (req, res) => {
    const regionId = req.query.regionId ? String(req.query.regionId) : undefined;
    await store.hydrateReportsFromSupabase(regionId);
    res.json({ reports: store.listReports(regionId) });
  });

  router.post('/reports', writeLimiter, async (req, res) => {
    const parsed = reportInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid report payload', details: parsed.error.issues });
    }

    const consentCheck = validateReportConsent(parsed.data);
    if (!consentCheck.ok) {
      return res.status(400).json({ error: consentCheck.error });
    }

    const imdSeverity = store.demoScenarioActive ? 'RED' : 'ORANGE';
    const actorRole = parsed.data.isProxyReport ? 'volunteer_proxy' : 'citizen';
    const cleanReport = {
      ...parsed.data,
      description: sanitizeUntrustedText(parsed.data.description, 800)
    };
    const result = store.submitReport(cleanReport, { imdSeverity, actorRole });

    return res.status(201).json(result);
  });

  router.post('/sync', writeLimiter, (req, res) => {
    const items = Array.isArray(req.body?.queue) ? req.body.queue.slice(0, 20) : [];
    const results = [];
    for (const item of items) {
      const parsed = reportInputSchema.safeParse(item);
      if (parsed.success && validateReportConsent(parsed.data).ok) {
        results.push(
          store.submitReport(parsed.data, {
            imdSeverity: store.demoScenarioActive ? 'RED' : 'ORANGE',
            actorRole: 'offline_sync'
          })
        );
      }
    }
    res.json({ syncedCount: results.length, results });
  });

  router.get('/inventory/:regionId', (req, res) => {
    const regionId = req.params.regionId;
    res.json(store.inventory[regionId] || store.inventory.hyderabad);
  });

  router.post('/inventory/:regionId', writeLimiter, (req, res) => {
    const schema = z.object({
      waterLitres: z.coerce.number().min(0).optional(),
      foodPackets: z.coerce.number().min(0).optional(),
      medicalKits: z.coerce.number().min(0).optional(),
      powerBanks: z.coerce.number().min(0).optional(),
      rescueGearSets: z.coerce.number().min(0).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid inventory update' });
    const updated = store.updateInventory(req.params.regionId, parsed.data, 'supplier');
    res.json(updated);
  });

  router.post('/supply-requests', writeLimiter, (req, res) => {
    const schema = z.object({
      regionId: z.string().default('hyderabad'),
      items: z.array(z.string()).min(1).max(10),
      householdSize: z.coerce.number().int().min(1).max(50).default(2),
      priority: z.enum(['P1', 'P2', 'P3', 'P4']).default('P2')
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid supply request' });
    const created = store.createSupplyRequest(parsed.data);
    res.status(201).json(created);
  });

  router.get('/supply-requests', (_req, res) => {
    res.json({ supplyRequests: store.supplyRequests });
  });

  router.post('/swarm/orchestrate', writeLimiter, async (req, res) => {
    const regionId = String(req.body?.regionId || 'hyderabad');
    const reportId = req.body?.reportId;
    const report =
      store.reports.find((r) => r.id === reportId) ||
      store.reports[0] || {
        hazardType: 'flood',
        description: 'Regional readiness check',
        isTrapped: false,
        medicalUrgency: 'none'
      };
    const inventory = store.inventory[regionId] || store.inventory.hyderabad;
    const imdLevel = store.demoScenarioActive ? 'RED' : 'ORANGE';

    const result = await swarm.orchestrateSwarm({ regionId, report, inventory, imdLevel });
    store.appendAudit('coordinator', 'SWARM_ORCHESTRATED', {
      regionId,
      engine: result.engine,
      priority: result.agents.triageAnalysis.deterministicPriority
    });
    res.json(result);
  });

  router.post('/dispatches', writeLimiter, (req, res) => {
    const dispatch = store.createDispatch(req.body || {}, 'coordinator');
    res.status(201).json(dispatch);
  });

  router.get('/dispatches', (_req, res) => {
    res.json({ dispatches: store.dispatches });
  });

  router.get('/audit', (_req, res) => {
    res.json({ auditLog: store.auditLog });
  });

  router.post('/companion', writeLimiter, async (req, res) => {
    const message = String(req.body?.message || '').trim();
    if (!message) return res.status(400).json({ error: 'Message is required' });
    const regionId = String(req.body?.regionId || 'hyderabad');
    const reply = await swarm.askCompanion({
      message,
      regionId,
      hazardType: String(req.body?.hazardType || 'flood'),
      step: String(req.body?.step || 'act'),
      nearbyHazards: Array.isArray(req.body?.nearbyHazards) ? req.body.nearbyHazards : [],
      currentRouteSummary: String(req.body?.currentRouteSummary || ''),
      inventory: store.inventory[regionId] || store.inventory.hyderabad
    });
    res.json(reply);
  });

  router.get('/routes', (req, res) => {
    const regionId = String(req.query.regionId || 'hyderabad');
    const fromLat = req.query.fromLat !== undefined ? Number(req.query.fromLat) : undefined;
    const fromLon = req.query.fromLon !== undefined ? Number(req.query.fromLon) : undefined;
    const toId = req.query.toId ? String(req.query.toId) : undefined;
    const imdLevel = store.demoScenarioActive ? 'RED' : 'ORANGE';
    const route = computeSafeRoute({
      regionId,
      fromLat,
      fromLon,
      toId,
      reports: store.reports,
      imdLevel
    });
    res.json({
      ...route,
      roadGraph: getRegionRoadGraph(regionId)
    });
  });

  router.get('/vehicles', (req, res) => {
    const regionId = req.query.regionId ? String(req.query.regionId) : undefined;
    res.json({
      vehicles: store.listVehicles(regionId),
      isSimulation: true,
      label: 'Demo / Simulation'
    });
  });

  router.post('/vehicles/:id/location', writeLimiter, (req, res) => {
    const isDemo = process.env.DEMO_MODE !== 'false';
    const expectedToken = process.env.RESPONDER_TOKEN || (isDemo ? 'aegis-responder-demo' : '');
    if (!expectedToken) {
      return res.status(503).json({ error: 'Responder authentication token is not configured.' });
    }
    const token = req.header('x-responder-token') || '';
    if (token !== expectedToken) {
      return res.status(401).json({ error: 'Responder or driver authentication required.' });
    }
    const schema = z.object({
      lat: z.coerce.number().min(-90).max(90),
      lon: z.coerce.number().min(-180).max(180),
      status: z.enum(['available', 'on_the_way', 'arrived', 'unavailable']).optional(),
      etaMinutes: z.coerce.number().min(0).max(600).nullable().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid vehicle location payload' });

    const updated = store.updateVehicleLocation(req.params.id, parsed.data, 'responder');
    if (!updated) return res.status(404).json({ error: 'Vehicle not found' });
    res.json({ vehicle: updated });
  });

  router.post('/vehicles/assign', writeLimiter, (req, res) => {
    const schema = z.object({
      regionId: z.string().default('hyderabad'),
      requestId: z.string().optional(),
      targetLat: z.coerce.number().optional(),
      targetLon: z.coerce.number().optional(),
      preferredType: z.enum(['rescue', 'ambulance', 'boat', 'supply_truck']).optional()
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Invalid vehicle assignment request' });
    const result = store.assignNearestVehicleByRoute(parsed.data, 'coordinator');
    res.json(result);
  });

  router.post('/reports/photos', writeLimiter, async (req, res) => {
    const photoItemSchema = z.object({
      mimeType: z.enum(['image/jpeg', 'image/png']),
      dataUrl: z
        .string()
        .max(320000)
        .refine(
          (val) => val.startsWith('data:image/jpeg;base64,') || val.startsWith('data:image/png;base64,'),
          'Only image/jpeg or image/png base64 data URLs are allowed'
        )
    });

    const schema = z.object({
      regionId: z.string().min(1).max(40).default('hyderabad'),
      category: z.enum([
        'water_depth',
        'blocked_road',
        'fire_smoke',
        'damage',
        'people_need_help',
        'shelter_crowded'
      ]),
      severity: z.coerce.number().int().min(1).max(4),
      note: z.string().max(400).optional().default(''),
      lat: z.coerce.number().min(-90).max(90),
      lon: z.coerce.number().min(-180).max(180),
      photos: z.array(photoItemSchema).min(1).max(5),
      dpdpConsent: z.boolean(),
      idempotencyKey: z.string().max(80).optional(),
      clientTimestamp: z.string().optional()
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid photo report payload', details: parsed.error.issues });
    }
    if (!parsed.data.dpdpConsent) {
      return res.status(400).json({ error: 'Please tick the privacy consent box before sending photos.' });
    }

    const cleanPayload = {
      ...parsed.data,
      note: sanitizeUntrustedText(parsed.data.note, 400)
    };
    const imdSeverity = store.demoScenarioActive ? 'RED' : 'ORANGE';
    const user = getOptionalUser(req);
    const result = await store.submitPhotoReport(cleanPayload, {
      imdSeverity,
      actorRole: user ? 'account_photo' : 'citizen_photo',
      user
    });
    return res.status(201).json(result);
  });

  router.post('/reports/:id/confirm', writeLimiter, (req, res) => {
    const updated = store.confirmReport(req.params.id, 'citizen');
    if (!updated) return res.status(404).json({ error: 'Report not found' });
    res.json({ report: updated });
  });

  router.post('/reports/:id/flag-old', writeLimiter, (req, res) => {
    const updated = store.flagReportOld(req.params.id, 'citizen');
    if (!updated) return res.status(404).json({ error: 'Report not found' });
    res.json({ report: updated });
  });

  router.get('/family/status', (req, res) => {
    const regionId = req.query.regionId ? String(req.query.regionId) : undefined;
    res.json({ entries: store.listFamilyStatus(regionId) });
  });

  router.post('/family/status', writeLimiter, (req, res) => {
    const schema = z.object({
      regionId: z.string().default('hyderabad'),
      statusType: z.enum(['safe', 'missing']),
      displayName: z.string().min(1).max(60),
      lastSeenLandmark: z.string().max(120).optional().default(''),
      contactPhone: z.string().max(20).optional().default(''),
      dpdpConsent: z.boolean()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !parsed.data.dpdpConsent) {
      return res.status(400).json({ error: 'Valid name and privacy consent are required.' });
    }
    const created = store.recordFamilyStatus({
      ...parsed.data,
      displayName: sanitizeUntrustedText(parsed.data.displayName, 60),
      lastSeenLandmark: sanitizeUntrustedText(parsed.data.lastSeenLandmark, 120)
    });
    res.status(201).json(created);
  });

  router.post('/demo/hyderabad-flood', (_req, res) => {
    const seeded = store.seedHyderabadFloodDemo();
    res.json(seeded);
  });

  return router;
}
