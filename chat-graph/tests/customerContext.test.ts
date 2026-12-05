import assert from 'node:assert/strict';
import test from 'node:test';
import { fact, mergeCustomerContext } from '../src/context/customerContext.js';

test('a current explicit fact without sourceTurn replaces older memory', () => {
  const merged = mergeCustomerContext(
    { height_cm: fact(175, 'confirmed', 1) },
    { height_cm: fact(180, 'confirmed') },
  );
  assert.equal(merged.height_cm?.value, 180);
});
