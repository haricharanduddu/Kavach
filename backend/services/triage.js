/**
 * Deterministic Triage Priority Formula
 *
 * Score = MedicalUrgency (0–40)
 *       + TrappedStatus (0 or 25)
 *       + VulnerableGroupBonus (0–20: infant/elderly/pregnant/disabled/minor, +7 each, max 20)
 *       + IMDSeverityBonus (GREEN: 0, YELLOW: 5, ORANGE: 10, RED: 15)
 *
 * Total Score range: 0–100.
 * Priority Tiers:
 *   P1 (CRITICAL): score >= 70
 *   P2 (HIGH):     score >= 45
 *   P3 (MODERATE): score >= 25
 *   P4 (LOW):      score < 25
 *
 * Gemini may explain and enrich context, but NEVER overrides this deterministic priority.
 */

export const IMD_SEVERITY_WEIGHTS = {
  GREEN: 0,
  YELLOW: 5,
  ORANGE: 10,
  RED: 15
};

export const MEDICAL_URGENCY_WEIGHTS = {
  none: 0,
  minor: 10,
  moderate: 25,
  critical: 40
};

export function computeDeterministicTriage(input = {}) {
  const medicalKey = String(input.medicalUrgency || 'none').toLowerCase();
  const medicalScore = MEDICAL_URGENCY_WEIGHTS[medicalKey] ?? 0;

  const trappedScore = input.isTrapped ? 25 : 0;

  const groups = Array.isArray(input.vulnerableGroups) ? input.vulnerableGroups : [];
  const validGroups = new Set(['infant', 'elderly', 'pregnant', 'disabled', 'unaccompanied_minor']);
  const matchedCount = new Set(groups.map((g) => String(g).toLowerCase()).filter((g) => validGroups.has(g))).size;
  const vulnerableScore = Math.min(20, matchedCount * 7);

  const imdKey = String(input.imdSeverity || 'GREEN').toUpperCase();
  const imdScore = IMD_SEVERITY_WEIGHTS[imdKey] ?? 0;

  const totalScore = Math.min(100, medicalScore + trappedScore + vulnerableScore + imdScore);

  let priority = 'P4';
  let label = 'LOW';
  if (totalScore >= 70) {
    priority = 'P1';
    label = 'CRITICAL';
  } else if (totalScore >= 45) {
    priority = 'P2';
    label = 'HIGH';
  } else if (totalScore >= 25) {
    priority = 'P3';
    label = 'MODERATE';
  }

  return {
    score: totalScore,
    priority,
    label,
    breakdown: {
      medicalScore,
      trappedScore,
      vulnerableScore,
      imdScore
    },
    formulaVersion: '1.0.0-deterministic'
  };
}
