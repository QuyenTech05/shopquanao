import assert from 'node:assert/strict';
import test from 'node:test';
import { fact } from '../src/context/customerContext.js';
import { searchConstraints } from '../src/policies/constraints.js';

test('confirmed size is a hard search constraint', () => {
  const result = searchConstraints({ size: fact('S', 'confirmed', 2), height_cm: fact(180, 'confirmed', 2) });
  assert.deepEqual(result.hard, { size: 'S' });
  assert.deepEqual(result.sizingEvidence, { height_cm: 180 });
});

test('suggested size is not a hard search constraint', () => {
  const result = searchConstraints({ size: fact('S', 'suggested', 2), weight_kg: fact(47, 'confirmed', 2) });
  assert.deepEqual(result.hard, {});
  assert.deepEqual(result.sizingEvidence, { weight_kg: 47 });
});

test('unresolved size is omitted without removing other preferences', () => {
  const result = searchConstraints({ size: fact(null, 'unresolved', 2), occasion: fact('casual', 'confirmed', 3) });
  assert.deepEqual(result.hard, {});
  assert.deepEqual(result.soft, { occasion: 'casual' });
});
