import type { CustomerContext, Fact } from '../context/customerContext.js';

type Scalar = string | number;

type ConstraintProjection = {
  hard: Record<string, Scalar>;
  soft: Record<string, Scalar>;
  sizingEvidence: Record<string, Scalar>;
};

const hasConfirmedValue = (value: Fact<unknown> | undefined): value is Fact<Scalar> => (
  value?.provenance === 'confirmed' && (typeof value.value === 'string' || typeof value.value === 'number')
);

const confirmedValue = (value: Fact<unknown> | undefined): Scalar | null => (
  hasConfirmedValue(value) ? value.value : null
);

export const searchConstraints = (context: CustomerContext): ConstraintProjection => {
  const hard: Record<string, Scalar> = {};
  const soft: Record<string, Scalar> = {};
  const sizingEvidence: Record<string, Scalar> = {};

  const size = confirmedValue(context.size);
  if (size !== null) hard.size = size;
  for (const key of ['height_cm', 'weight_kg']) {
    const value = confirmedValue(context[key]);
    if (value !== null) sizingEvidence[key] = value;
  }
  for (const key of ['occasion', 'style', 'color', 'material', 'gender']) {
    const value = confirmedValue(context[key]);
    if (value !== null) soft[key] = value;
  }

  return { hard, soft, sizingEvidence };
};
