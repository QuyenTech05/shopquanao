import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fact } from '../src/context/customerContext.js';
import { scoreConversationTurn, type ConversationCase } from '../eval/conversationScorer.js';

const cases = readFileSync(new URL('../eval/conversation_cases.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map((line) => JSON.parse(line) as ConversationCase);

test('loads every multi-turn fixture and validates its turn shape', () => {
  assert.equal(cases.length, 8);
  for (const scenario of cases) {
    assert.match(scenario.id, /^MT\d+$/);
    const turns = scenario.turns ?? scenario.sessions?.flatMap((session) => session.turns) ?? [];
    assert.ok(turns.length > 0, scenario.id);
    for (const turn of turns) assert.ok(turn.message.length > 0);
  }
});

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
