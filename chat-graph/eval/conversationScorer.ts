import type { Fact } from '../src/context/customerContext.js';

export type ConversationFactExpectation = Record<string, { value: unknown; provenance: string }>;
export type ConversationTurnExpectation = {
  state?: ConversationFactExpectation;
  tools_include?: string[];
  forbidden_questions?: string[];
  suggested_size_must_not_be_confirmed?: boolean;
  must_not_confirm_stock?: boolean;
  history_max?: number;
};

export type ConversationCase = {
  id: string;
  group: string;
  turns?: Array<{ message: string; expect: ConversationTurnExpectation }>;
  sessions?: Array<{ session_id: string; turns: Array<{ message: string; expect: ConversationTurnExpectation }> }>;
};

export type ConversationObservation = {
  state: Record<string, Fact<unknown>>;
  tools: string[];
  answer: string;
  historyLength: number;
};

export const scoreConversationTurn = (expect: ConversationTurnExpectation, observation: ConversationObservation): string[] => {
  const failures: string[] = [];
  for (const [key, wanted] of Object.entries(expect.state ?? {})) {
    const actual = observation.state[key];
    if (!actual || actual.value !== wanted.value || actual.provenance !== wanted.provenance) {
      failures.push(`state ${key} expected ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`);
    }
  }
  for (const tool of expect.tools_include ?? []) {
    if (!observation.tools.includes(tool)) failures.push(`tool missing: ${tool}`);
  }
  for (const phrase of expect.forbidden_questions ?? []) {
    if (observation.answer.toLowerCase().includes(phrase.toLowerCase())) failures.push(`forbidden question fragment: ${phrase}`);
  }
  if (expect.history_max !== undefined && observation.historyLength > expect.history_max) {
    failures.push(`history length ${observation.historyLength} exceeds ${expect.history_max}`);
  }
  return failures;
};
