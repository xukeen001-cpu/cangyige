export const INTERPRETATION_SOURCE_PRIORITY = Object.freeze({
  CANGYIGE_FORMAL: 300,
  VERIFIED_SUPPLEMENTARY: 200,
  GENERAL_REFERENCE: 100,
});

export const SUPPLEMENTARY_RULE_FIELDS = Object.freeze([
  "source_id",
  "source_type",
  "source_title",
  "topic",
  "applicable_conditions",
  "structure_conditions",
  "strength_conditions",
  "useful_god_conditions",
  "ten_god_conditions",
  "stem_branch_conditions",
  "interpretation_tags",
  "positive_manifestations",
  "negative_manifestations",
  "conflict_status",
  "verified_status",
  "notes",
]);

function completeSupplementaryRule(rule) {
  return SUPPLEMENTARY_RULE_FIELDS.every((field) => {
    const value = rule?.[field];
    return Array.isArray(value) ? true : value !== undefined && value !== null;
  });
}

/**
 * Supplementary entries are audit material, not a fallback fortune-telling
 * engine. A formal conclusion always wins. If no formal conclusion exists,
 * the scope remains a RULE_GAP until a product owner verifies the rule.
 */
export function resolveInterpretationLayers({ formalEntries = [], supplementaryEntries = [], requiredScopes = [] }) {
  const acceptedFormal = formalEntries.map((entry) => ({ ...entry, sourceType: "CANGYIGE_FORMAL" }));
  const formalByScope = new Map(acceptedFormal.map((entry) => [entry.scope, entry]));
  const appliedSupplementary = [];
  const conflicts = [];
  const rejected = [];

  for (const candidate of supplementaryEntries) {
    if (!completeSupplementaryRule(candidate) || candidate.verified_status !== "verified") {
      rejected.push({ sourceId: candidate?.source_id || "UNKNOWN", reason: "UNVERIFIED_OR_INCOMPLETE" });
      continue;
    }
    const formal = formalByScope.get(candidate.topic);
    if (!formal) {
      rejected.push({ sourceId: candidate.source_id, reason: "FORMAL_RULE_REQUIRED" });
      continue;
    }
    if (candidate.conclusion !== formal.conclusion) {
      conflicts.push({
        id: `RULE_CONFLICT:${candidate.source_id}`,
        scope: candidate.topic,
        formalSourceId: formal.sourceId,
        supplementarySourceId: candidate.source_id,
      });
      continue;
    }
    appliedSupplementary.push({ ...candidate, sourceType: "VERIFIED_SUPPLEMENTARY" });
  }

  const coveredScopes = new Set(acceptedFormal.map((entry) => entry.scope));
  const gaps = requiredScopes
    .filter((scope) => !coveredScopes.has(scope))
    .map((scope) => ({ id: `RULE_GAP:${scope}`, scope, reason: "NO_FORMAL_CONCLUSION" }));

  return {
    selected: [...acceptedFormal, ...appliedSupplementary],
    appliedSupplementary,
    ruleGaps: gaps,
    ruleConflicts: conflicts,
    rejected,
  };
}
