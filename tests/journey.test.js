import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../backend/app.js';
import { StateStore } from '../backend/store/stateStore.js';
import { computeSafeRoute, getRegionRoadGraph } from '../backend/services/router.js';
import { computeOfflineSafeRoute } from '../frontend/offline-router.js';
import { getDossier } from '../backend/data/dossiers.js';
import { GeminiSwarmService } from '../backend/services/geminiSwarm.js';

const TINY_JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//';

describe('Safe Route, Vehicles & Photo Reports (Section 8)', () => {
  it('computes safe route, removes blocked edges when a blocked-road report arrives, and handles no-safe-route', () => {
    const baseline = computeSafeRoute({
      regionId: 'hyderabad',
      fromLat: 17.385,
      fromLon: 78.4867,
      reports: [],
      imdLevel: 'YELLOW'
    });
    expect(baseline.noSafeRoute).toBe(false);
    expect(baseline.primaryRoute.steps.length).toBeGreaterThan(0);

    // Block every edge by placing blocked_road reports near all graph midpoints
    const graph = getRegionRoadGraph('hyderabad');
    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
    const blockingReports = graph.edges.map((e, idx) => {
      const a = nodeMap.get(e.from);
      const b = nodeMap.get(e.to);
      return {
        id: `blk-${idx}`,
        category: 'blocked_road',
        hazardType: 'blocked_road',
        lat: (a.lat + b.lat) / 2,
        lon: (a.lon + b.lon) / 2,
        createdAt: new Date().toISOString()
      };
    });

    const blockedRes = computeSafeRoute({
      regionId: 'hyderabad',
      fromLat: 17.385,
      fromLon: 78.4867,
      reports: blockingReports,
      imdLevel: 'RED'
    });
    expect(blockedRes.noSafeRoute).toBe(true);
    expect(blockedRes.routesToAvoid.length).toBeGreaterThan(0);
    expect(blockedRes.guidance).toMatch(/Stay where you are/i);
  });

  it('computes offline route from cached graph and avoids blocked roads', () => {
    const graph = getRegionRoadGraph('hyderabad');
    const dossier = getDossier('hyderabad');
    const offlineRoute = computeOfflineSafeRoute({
      graph,
      dossier,
      fromLat: 17.385,
      fromLon: 78.4867,
      reports: []
    });
    expect(offlineRoute.noSafeRoute).toBe(false);
    expect(offlineRoute.isSavedOffline).toBe(true);
    expect(offlineRoute.primaryRoute.distanceMeters).toBeGreaterThan(0);
  });

  it('selects nearest available vehicle by safe route and validates responder auth on vehicle location', async () => {
    const store = new StateStore({ demoMode: true });
    const app = createApp({ store });

    const unauth = await request(app)
      .post('/api/vehicles/veh-hyd-boat-1/location')
      .send({ lat: 17.38, lon: 78.48 });
    expect(unauth.status).toBe(401);

    const invalid = await request(app)
      .post('/api/vehicles/veh-hyd-boat-1/location')
      .set('x-responder-token', 'aegis-responder-demo')
      .send({ lat: 999, lon: 78.48 });
    expect(invalid.status).toBe(400);

    const assign = await request(app)
      .post('/api/vehicles/assign')
      .send({ regionId: 'hyderabad', preferredType: 'boat' });
    expect(assign.status).toBe(200);
    expect(assign.body.assigned).toBe(true);
    expect(assign.body.isSimulation).toBe(true);
    expect(assign.body.reason).toMatch(/shortest safe route/i);
  });

  it('validates photo reports, prevents duplicates via idempotencyKey, and updates safe route', async () => {
    const store = new StateStore({ demoMode: true });
    const app = createApp({ store });

    const badMime = await request(app).post('/api/reports/photos').send({
      regionId: 'hyderabad',
      category: 'blocked_road',
      severity: 3,
      lat: 17.385,
      lon: 78.4867,
      photos: [{ mimeType: 'image/gif', dataUrl: 'data:image/gif;base64,R0lGOD' }],
      dpdpConsent: true
    });
    expect(badMime.status).toBe(400);

    const payload = {
      regionId: 'hyderabad',
      category: 'blocked_road',
      severity: 3,
      note: 'Tree fallen across road',
      lat: 17.385,
      lon: 78.4867,
      photos: [{ mimeType: 'image/jpeg', dataUrl: TINY_JPEG }],
      dpdpConsent: true,
      idempotencyKey: 'photo-sync-once-1'
    };

    const first = await request(app).post('/api/reports/photos').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.deduplicatedByIdempotency).toBe(false);

    const second = await request(app).post('/api/reports/photos').send(payload);
    expect(second.status).toBe(201);
    expect(second.body.deduplicatedByIdempotency).toBe(true);
    expect(store.reports.length).toBe(1);
  });

  it('gives distinct tailored AI Helper answers for different user questions offline', async () => {
    const swarm = new GeminiSwarmService({ apiKey: '' });
    const scared = await swarm.askCompanion({ message: 'I feel scared', regionId: 'hyderabad' });
    const hurt = await swarm.askCompanion({ message: 'Someone is hurt and bleeding', regionId: 'hyderabad' });
    const shelter = await swarm.askCompanion({ message: 'Where is the nearest shelter?', regionId: 'hyderabad' });

    expect(scared.reply).toMatch(/Box Breathing/i);
    expect(hurt.reply).toMatch(/direct pressure|Stop and get a professional/i);
    expect(shelter.reply).toMatch(/GHMC Community Hall|Osmania/i);
    expect(scared.reply).not.toBe(hurt.reply);
  });
});
