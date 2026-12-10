import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../backend/app.js';
import { StateStore } from '../backend/store/stateStore.js';
import { GeminiSwarmService } from '../backend/services/geminiSwarm.js';

describe('E2E Emergency Response Flow (Mocked Gemini)', () => {
  it('processes Citizen report + supply request -> Deterministic Triage -> Swarm Dispatch -> Audit Log', async () => {
    const mockClient = {
      models: {
        generateContent: vi.fn().mockResolvedValue({
          text: JSON.stringify({
            placeIntelligence: {
              summary: 'Hyderabad Musi basin active flood zone.',
              verifiedSheltersUsed: ['GHMC Community Hall — Amberpet (High Ground)'],
              outageLikelihoodNote: 'Outage Likelihood Estimate elevated.'
            },
            triageAnalysis: {
              deterministicPriority: 'P4', // Attempted override should be ignored!
              deterministicScore: 1,
              explanation: 'Trapped critical case near Musi river.'
            },
            inventoryPlan: {
              recommendedItems: ['Potable Water', 'Medical Kit'],
              stockSufficiency: 'Sufficient in Hyderabad hub.'
            },
            dispatchPlan: {
              recommendedCorridor: 'NH65 High-Ground Corridor',
              vehicleType: 'Rescue Boat',
              safetyInstruction: 'Call 112 first; avoid energized floodwater.'
            }
          })
        })
      }
    };

    const store = new StateStore({ demoMode: true });
    const swarm = new GeminiSwarmService({ apiKey: 'mock-key', client: mockClient });
    const app = createApp({ store, swarm });

    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    // 1. Citizen submits trapped critical report with DPDP consent
    const repRes = await request(app).post('/api/reports').send({
      regionId: 'hyderabad',
      hazardType: 'flood',
      description: 'Family trapped on 1st floor near Musi bank with elderly person.',
      lat: 17.375,
      lon: 78.481,
      medicalUrgency: 'critical',
      isTrapped: true,
      vulnerableGroups: ['elderly'],
      containsSensitiveData: true,
      dpdpConsent: true,
      idempotencyKey: 'e2e-key-1'
    });
    expect(repRes.status).toBe(201);
    expect(repRes.body.report.triage.priority).toBe('P1');

    // 2. Citizen submits supply request
    const supRes = await request(app).post('/api/supply-requests').send({
      regionId: 'hyderabad',
      items: ['clean_water', 'medical_kit'],
      householdSize: 4,
      priority: 'P1'
    });
    expect(supRes.status).toBe(201);

    // 3. Coordinator runs 4-agent swarm; Gemini cannot override P1 priority
    const swarmRes = await request(app).post('/api/swarm/orchestrate').send({
      regionId: 'hyderabad',
      reportId: repRes.body.report.id
    });
    expect(swarmRes.status).toBe(200);
    expect(swarmRes.body.engine).toBe('GEMINI_SWARM');
    expect(swarmRes.body.agents.triageAnalysis.deterministicPriority).toBe('P1');

    // 4. Audit log contains events
    const auditRes = await request(app).get('/api/audit');
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.auditLog.some((a) => a.action === 'SWARM_ORCHESTRATED')).toBe(true);
  });

  it('activates Hyderabad 60s Demo scenario', async () => {
    const store = new StateStore({ demoMode: true });
    const app = createApp({ store });

    const demoRes = await request(app).post('/api/demo/hyderabad-flood');
    expect(demoRes.status).toBe(200);
    expect(demoRes.body.isSimulation).toBe(true);
    expect(demoRes.body.reports).toHaveLength(2);
  });
});
