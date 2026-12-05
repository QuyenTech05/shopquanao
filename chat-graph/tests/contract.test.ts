import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTurnRequest } from '../src/contract.js';

test('legacy memory request remains valid without canonical context', () => {
  const request = parseTurnRequest({
    message: 'tìm áo', user_id: null, session_id: 1, history: [],
    memory: { summary: '', slots: { height_cm: 180 }, profile: null },
    freeship_fingerprint: null, stream: false,
  });
  assert.equal(request.memory.customer_context, undefined);
});

test('canonical customer context is accepted with provenance', () => {
  const request = parseTurnRequest({
    message: 'tìm áo', user_id: null, session_id: 1, history: [],
    memory: {
      summary: '', slots: { height_cm: 180 }, profile: null,
      customer_context: { height_cm: { value: 180, provenance: 'confirmed', sourceTurn: 2 } },
    },
    freeship_fingerprint: null, stream: false,
  });
  assert.equal(request.memory.customer_context?.height_cm?.provenance, 'confirmed');
});

test('internal memory data is not accepted as a customer fact with an invalid provenance', () => {
  assert.throws(() => parseTurnRequest({
    message: 'tìm áo', user_id: null, session_id: 1, history: [],
    memory: {
      summary: '', slots: {}, profile: null,
      customer_context: { pending_ticket: { value: 'secret', provenance: 'internal' } },
    },
    freeship_fingerprint: null, stream: false,
  }));
});

test('valid-provenance internal keys are rejected before prompt construction', () => {
  assert.throws(() => parseTurnRequest({
    message: 'tìm áo', user_id: null, session_id: 1, history: [],
    memory: {
      summary: '', slots: {}, profile: null,
      customer_context: { pending_ticket: { value: 'secret', provenance: 'confirmed' } },
    },
    freeship_fingerprint: null, stream: false,
  }));
});

test('prompt boundary rejects internal canonical facts before serialization', () => {
  assert.throws(() => parseTurnRequest({
    message: 'tìm áo', user_id: null, session_id: 1, history: [],
    memory: {
      summary: '', slots: {}, profile: null,
      customer_context: {
        height_cm: { value: 180, provenance: 'confirmed' },
        pending_ticket: { value: 'secret', provenance: 'confirmed' },
      },
    },
    freeship_fingerprint: null, stream: false,
  }));
});
