# Kavach (AegisRelief)

**Offline-First Guided Disaster Safety, Safe-Route & Supply Chain Logistics Swarm**  
Prepared for **Google Cloud Run (`asia-south1`)** and **Vercel + Supabase** with Node.js (LTS), Express, `@google/genai`, Zod, Helmet, CORS, Rate Limiting, and Vitest + `axe-core`.

> **Safety First**: Kavach supplements—and never replaces—official `112`, NDMA, IMD, CWC, and local police instructions.

---

## Architecture Diagram

```mermaid
flowchart LR
  PWA["Offline-First Guided PWA (HTML5/CSS3/JS + SW + IndexedDB + i18n)"] -->|"HTTPS / JSON + Idempotent Sync"| API["Express API (Helmet, CORS, Rate Limit, Zod)"]
  API --> Triage["Deterministic Triage Engine (P1-P4)"]
  API --> Router["Dijkstra Safe-Route Engine (Blocked Edge Removal)"]
  API --> Feeds["Official Feed Adapters (Open-Meteo, IMD, CWC, SACHET CAP, NCS/INCOIS)"]
  API --> Store["StateStore (Supabase / Firestore / Single-Instance Demo)"]
  API --> Swarm["4-Agent Gemini Swarm (@google/genai + Circuit Breaker)"]
  Swarm -->|"Fallback when offline/open"| Triage
  Store --> Audit["Immutable Audit Log"]
```

---

## Documented Deterministic Triage Priority Formula

Triage priority is computed deterministically in `backend/services/triage.js`. **Gemini explains and enriches the context, but NEVER overrides the deterministic priority or score.**

$$\text{Score} = \min(100,\; \text{MedicalUrgency} + \text{TrappedStatus} + \text{VulnerableGroupBonus} + \text{IMDSeverityBonus})$$

| Factor | Weights |
| --- | --- |
| **MedicalUrgency** | `none`: 0, `minor`: 10, `moderate`: 25, `critical`: 40 |
| **TrappedStatus** | `false`: 0, `true`: 25 |
| **VulnerableGroupBonus** | `+7` per unique group (`infant`, `elderly`, `pregnant`, `disabled`, `unaccompanied_minor`), capped at `20` |
| **IMDSeverityBonus** | `GREEN`: 0, `YELLOW`: 5, `ORANGE`: 10, `RED`: 15 |

**Priority Tiers:** `P1 (CRITICAL)` `>= 70` | `P2 (HIGH)` `45–69` | `P3 (MODERATE)` `25–44` | `P4 (LOW)` `< 25`.

---

## Safe-Route & Vehicle Dispatch Logic

- **Dijkstra Safe-Route (`backend/services/router.js` + `frontend/offline-router.js`)**: Edge cost = `lengthMeters + riskPenalty` (low elevation under Orange/Red alerts + age-decayed nearby hazard reports). Edges near active `blocked_road`, severe `flood`, or `collapse` reports are removed.
- **Nearest Vehicle by Safe Route (`POST /api/vehicles/assign`)**: Evaluates available vehicles using the computed safe-route distance rather than straight-line distance. Demo vehicles are explicitly labeled `Demo / Simulation`.

---

## Running Locally & Testing

```bash
npm install
npm test
npm start
```

Runs **5 Vitest suites (23 tests)** covering unit logic, E2E flows (mocked Gemini), safe-route/photo/vehicle APIs, authentication/privacy, and `axe-core` accessibility.

---

## Google Cloud Run (`asia-south1`) & Vercel Deployment

1. **Supabase**: Run `supabase/schema.sql` in your Supabase SQL Editor and set `SUPABASE_URL` / `SUPABASE_KEY`.
2. **Cloud Run (`asia-south1`)**:
   ```bash
   gcloud run deploy kavach \
     --source . \
     --region asia-south1 \
     --platform managed \
     --allow-unauthenticated \
     --port 8080 \
     --set-env-vars "DEMO_MODE=false,FIRESTORE_ENABLED=true,GEMINI_MODEL=gemini-2.5-flash,GEMINI_RPM_CAP=30" \
     --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
   ```
3. **Vercel**: Configured via `vercel.json` and `api/index.js`.
