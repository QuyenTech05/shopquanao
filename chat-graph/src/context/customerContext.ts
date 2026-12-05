export type FactProvenance = 'confirmed' | 'inferred' | 'suggested' | 'unknown' | 'unresolved';

export type Fact<T> = {
  value: T | null;
  provenance: FactProvenance;
  sourceTurn?: number;
};

export type CustomerContext = Record<string, Fact<unknown>>;

export const fact = <T>(value: T | null, provenance: FactProvenance, sourceTurn?: number): Fact<T> => ({
  value,
  provenance,
  ...(sourceTurn === undefined ? {} : { sourceTurn }),
});

const isUsable = (candidate: Fact<unknown>): boolean => candidate.provenance !== 'unknown' && candidate.provenance !== 'unresolved';

const provenanceRank: Record<FactProvenance, number> = {
  unknown: 0,
  unresolved: 1,
  inferred: 2,
  suggested: 3,
  confirmed: 4,
};

const shouldReplace = (previous: Fact<unknown> | undefined, current: Fact<unknown>): boolean => {
  if (!previous) return true;
  if (!isUsable(current)) return false;
  if (!isUsable(previous)) return true;

  const currentTurn = current.sourceTurn ?? Number.POSITIVE_INFINITY;
  const previousTurn = previous.sourceTurn ?? -1;
  if (currentTurn !== previousTurn) return currentTurn > previousTurn;
  return provenanceRank[current.provenance] >= provenanceRank[previous.provenance];
};

export const mergeCustomerContext = (previous: CustomerContext, current: CustomerContext): CustomerContext => {
  const merged: CustomerContext = { ...previous };
  for (const [key, candidate] of Object.entries(current)) {
    if (shouldReplace(merged[key], candidate)) merged[key] = candidate;
  }
  return merged;
};
