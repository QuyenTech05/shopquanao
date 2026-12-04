import assert from 'node:assert/strict';
import test from 'node:test';
import { evidenceStatus } from '../src/policies/grounding.js';

test('classifies empty, incomplete and failed tool evidence', () => {
  assert.equal(evidenceStatus({ name: 'search_products', result: { products: [] } }), 'no_result');
  assert.equal(evidenceStatus({ name: 'search_products', result: { products: [{ id: 1 }] } }), 'incomplete_evidence');
  assert.equal(evidenceStatus({ name: 'search_products', result: { error: true } }), 'tool_error');
  assert.equal(evidenceStatus({ name: 'search_products', result: { timeout: true } }), 'tool_timeout');
});
