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

export const searchConstraints = (context: CustomerContext): ConstraintProjection => {
  const hard: Record<string, Scalar> = {};
  const soft: Record<string, Scalar> = {};
  const sizingEvidence: Record<string, Scalar> = {};

  if (hasConfirmedValue(context.size)) hard.size = context.size.value;
  for (const key of ['height_cm', 'weight_kg']) {
    const field = context[key];
    if (hasConfirmedValue(field)) sizingEvidence[key] = field.value;
  }
  for (const key of ['occasion', 'style', 'color', 'material', 'gender']) {
    const field = context[key];
    if (hasConfirmedValue(field)) soft[key] = field.value;
  }

  return { hard, soft, sizingEvidence };
};
