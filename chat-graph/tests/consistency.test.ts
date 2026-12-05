import assert from 'node:assert/strict';
import test from 'node:test';
import { conditionalAdvice, findContradictions, type AdviceConclusion } from '../src/policies/consistency.js';

const prior: AdviceConclusion = { key: 'size_fit', value: 'S vừa cân nặng nhưng áo ngắn', sourceTurn: 3, evidenceKey: 'generic-size-guide' };

test('detects a changed conclusion when evidence has not changed', () => {
  const issues = findContradictions([prior], [{ key: 'size_fit', value: 'S vừa hoàn toàn', sourceTurn: 4, evidenceKey: 'generic-size-guide' }]);
  assert.deepEqual(issues, [{ key: 'size_fit', previous: prior.value, current: 'S vừa hoàn toàn' }]);
});

test('allows a changed conclusion when product-specific evidence is new', () => {
  const issues = findContradictions([prior], [{ key: 'size_fit', value: 'S vừa hoàn toàn', sourceTurn: 4, evidenceKey: 'product-61-size-chart' }]);
  assert.deepEqual(issues, []);
});

test('returns conditional copy for a conflict', () => {
  assert.match(conditionalAdvice({ key: 'size_fit', previous: 'S ngắn', current: 'S vừa' }), /kiểm tra thêm dữ liệu/);
});
