# AegisRelief

**Offline-First All-Hazards Emergency Response, Place-Intelligence & Supply Chain Logistics Swarm**  
Prepared for **Google Cloud Run (`asia-south1`)** with Node.js (LTS), Express, `@google/genai`, Zod, Helmet, CORS, Rate Limiting, Firestore / Single-Instance Demo Mode, and Vitest + axe-core.

> **Safety First**: AegisRelief supplements—and never replaces—official `112`, NDMA, IMD, CWC, and state disaster management instructions.

---

## Architecture Diagram

```mermaid
flowchart LR
  PWA["Offline-First PWA (HTML5/CSS3/JS + SW + i18n)"] -->|"HTTPS / JSON + Offline Queue"| API["Express API (Helmet, CORS, Rate Limit, Zod)"]
  API --> Triage["Deterministic Triage Engine (P1-P4)"]
  API --> Feeds["Official Feed Adapters (Open-Meteo, IMD, CWC, SACHET CAP, NCS/INCOIS)"]
  API --> Store["StateStore (Firestore Multi-Instance OR Single-Instance Demo Mode)"]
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

**Priority Tiers:**
- **P1 (CRITICAL)**: `score >= 70`
- **P2 (HIGH)**: `45 <= score < 70`
- **P3 (MODERATE)**: `25 <= score < 45`
- **P4 (LOW)**: `score < 25`

---

## Persistence Modes & Cloud Run Statelessness

- **Single-Instance Demo Mode (`DEMO_MODE=true`)**: Uses in-memory state + JSON seed (`backend/store/stateStore.js`). Cloud Run containers are stateless; in-memory state resets on scale-to-zero or across multiple instances.
- **Production Multi-Instance Mode (`DEMO_MODE=false`, `FIRESTORE_ENABLED=true`)**: Persists reports and immutable audit logs in **Google Cloud Firestore**.

---

## Running Locally & Testing

```bash
npm install
npm test
npm start
```

Open `http://localhost:8080` and click **"Hyderabad Flash Flood (60s Demo)"** to run the 60-second end-to-end simulation.

---

## Google Cloud Run Deployment (`asia-south1`)

1. Store your Gemini API key in **Google Secret Manager** (never hardcode keys):
   ```bash
   gcloud secrets create GEMINI_API_KEY --replication-policy="automatic"
   echo -n "YOUR_GEMINI_API_KEY" | gcloud secrets versions add GEMINI_API_KEY --data-file=-
   ```

2. Build and deploy to Cloud Run (`asia-south1`):
   ```bash
   gcloud run deploy aegisrelief \
     --source . \
     --region asia-south1 \
     --platform managed \
     --allow-unauthenticated \
     --port 8080 \
     --set-env-vars "DEMO_MODE=false,FIRESTORE_ENABLED=true,GEMINI_MODEL=gemini-2.5-flash,GEMINI_RPM_CAP=30" \
     --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
   ```
