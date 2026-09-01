// @ts-expect-error server-private JavaScript module
import { resolveInterpretationLayers } from "./supplementary-interpretation.mjs";

describe("補充解讀層優先級", () => {
  const formal = [{ sourceId: "FORMAL:CORE:001", scope: "core", conclusion: "日元偏強" }];
  const candidate = {
    source_id: "SUPPLEMENT:EXAMPLE:001",
    source_type: "ZIPING",
    source_title: "結構化測試來源",
    topic: "core",
    applicable_conditions: ["same-chart"],
    structure_conditions: [],
    strength_conditions: [],
    useful_god_conditions: [],
    ten_god_conditions: [],
    stem_branch_conditions: [],
    interpretation_tags: ["language-support"],
    positive_manifestations: [],
    negative_manifestations: [],
    conflict_status: "candidate",
    verified_status: "verified",
    notes: "僅供優先級測試",
    conclusion: "日元偏弱",
  };

  it("正式藏易閣規則永遠優先，衝突只記錄不覆蓋", () => {
    const resolved = resolveInterpretationLayers({ formalEntries: formal, supplementaryEntries: [candidate], requiredScopes: ["core"] });
    expect(resolved.selected[0].conclusion).toBe("日元偏強");
    expect(resolved.appliedSupplementary).toHaveLength(0);
    expect(resolved.ruleConflicts[0].id).toBe("RULE_CONFLICT:SUPPLEMENT:EXAMPLE:001");
  });

  it("沒有正式結論時保留 RULE_GAP，不用通用理論補洞", () => {
    const resolved = resolveInterpretationLayers({ formalEntries: formal, supplementaryEntries: [], requiredScopes: ["core", "branch-trine"] });
    expect(resolved.ruleGaps).toEqual([expect.objectContaining({ id: "RULE_GAP:branch-trine" })]);
  });
});
