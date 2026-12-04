import assert from 'node:assert/strict';
import test from 'node:test';
import {
  type CustomerContext,
  type Fact,
  mergeCustomerContext,
  fact,
} from '../src/context/customerContext.js';

const confirmed = <T>(value: T, sourceTurn = 1): Fact<T> => fact(value, 'confirmed', sourceTurn);

test('represents customer facts with provenance and source turn', () => {
  const height = confirmed(180, 2);
  assert.deepEqual(height, { value: 180, provenance: 'confirmed', sourceTurn: 2 });
});

test('a newer confirmed value replaces an older value', () => {
  const previous: CustomerContext = { height_cm: confirmed(175, 1) };
  const current: CustomerContext = { height_cm: confirmed(180, 2) };
  assert.deepEqual(mergeCustomerContext(previous, current).height_cm, confirmed(180, 2));
});

test('an unresolved value does not erase a confirmed value', () => {
  const previous: CustomerContext = { weight_kg: confirmed(47, 1) };
  const current: CustomerContext = { weight_kg: fact(null, 'unresolved', 2) };
  assert.deepEqual(mergeCustomerContext(previous, current).weight_kg, confirmed(47, 1));
});

test('a suggestion remains a suggestion and never becomes confirmed', () => {
  const previous: CustomerContext = {};
  const current: CustomerContext = { size: fact('S', 'suggested', 2) };
  assert.equal(mergeCustomerContext(previous, current).size?.provenance, 'suggested');
});

test('an explicit current fact wins over an older inferred memory fact', () => {
  const previous: CustomerContext = { occasion: fact('party', 'inferred', 1) };
  const current: CustomerContext = { occasion: confirmed('casual', 2) };
  assert.deepEqual(mergeCustomerContext(previous, current).occasion, confirmed('casual', 2));
});
