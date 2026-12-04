import assert from 'node:assert/strict';
import test from 'node:test';
import { fact } from '../src/context/customerContext.js';
import { scoreConversationTurn } from '../eval/conversationScorer.js';

test('scores a multi-turn state snapshot and forbidden redundant question', () => {
  const failures = scoreConversationTurn(
    { state: { height_cm: { value: 180, provenance: 'confirmed' } }, forbidden_questions: ['chiều cao'], history_max: 6 },
    { state: { height_cm: fact(180, 'confirmed', 2) }, tools: ['search_products'], answer: 'Mình đã lưu thông tin rồi.', historyLength: 4 },
  );
  assert.deepEqual(failures, []);
});

test('reports stale provenance and repeated question failures', () => {
  const failures = scoreConversationTurn(
    { state: { size: { value: 'S', provenance: 'confirmed' } }, forbidden_questions: ['size'] },
    { state: { size: fact('S', 'suggested', 2) }, tools: [], answer: 'Bạn cho mình biết size nhé?', historyLength: 1 },
  );
  assert.deepEqual(failures, [
    'state size expected {"value":"S","provenance":"confirmed"}, got {"value":"S","provenance":"suggested","sourceTurn":2}',
    'forbidden question fragment: size',
  ]);
});
