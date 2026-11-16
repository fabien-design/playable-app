export type CrossFact = {
  field: string;
  value: string;
  quote: string;
  sourceUrl: string;
  sourceName: string;
  method: string;
};

export type FieldStatus = "agree" | "disagree" | "aiOnly" | "parserOnly";

export type CrossCheckSummary = {
  fields: Record<string, FieldStatus>;
  agree: number;
  disagree: number;
  aiOnly: number;
  parserOnly: number;
};

export function crossCheck<A extends CrossFact, P extends CrossFact>(
  aiFacts: readonly A[],
  parserFacts: readonly P[],
): { facts: (A | P)[]; summary: CrossCheckSummary } {
  const parserBy = new Map<string, P>();
  for (const p of parserFacts) if (!parserBy.has(p.field)) parserBy.set(p.field, p);

  const facts: (A | P)[] = [];
  const fields: Record<string, FieldStatus> = {};
  const summary: CrossCheckSummary = { fields, agree: 0, disagree: 0, aiOnly: 0, parserOnly: 0 };
  const aiFields = new Set<string>();

  for (const a of aiFacts) {
    const p = parserBy.get(a.field);
    if (!p && a.value === "yes" && a.field !== "lighting") continue;
    facts.push({ ...a });
    if (aiFields.has(a.field)) continue;
    aiFields.add(a.field);
    const status: FieldStatus = !p ? "aiOnly" : p.value === a.value ? "agree" : "disagree";
    fields[a.field] = status;
    summary[status]++;
  }
  for (const p of parserFacts) {
    facts.push({ ...p });
    if (!aiFields.has(p.field) && fields[p.field] === undefined) {
      fields[p.field] = "parserOnly";
      summary.parserOnly++;
    }
  }
  return { facts, summary };
}
