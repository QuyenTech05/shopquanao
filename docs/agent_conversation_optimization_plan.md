# Agent Conversation Optimization Plan — Implementation Record

Date: 2026-12-05

## Delivered scope

The implementation extends existing PHP memory and LangGraph seams. It does not add a second agent, LangGraph checkpointer, new tool service or LLM call for deterministic normalization/validation.

### Before

```text
message -> PHP scalar slot extraction + six-message history
        -> legacy memory JSON -> LangGraph prompt/tool loop
        -> ID/price grounding + cards -> SSE
```

### After

```text
message -> bounded Vietnamese entity normalizer
        -> legacy slots (compatible) + allow-listed canonical facts/provenance
        -> short history + canonical context in dynamic prompt tail
        -> hard/soft constraint projection
        -> existing Single Agent/tool allow-list/budget
        -> structured grounding/evidence classification + legacy-safe fallback
        -> cards/SSE/API unchanged
```

## Issue status

| Issue | Status | Evidence |
|---|---|---|
| ISSUE-01 natural Vietnamese entities | Partially fixed | `ConversationEntityNormalizer.php`, `ConversationEntityNormalizerTest.php`; PHP runtime PHPUnit Not Verified, PHP 8.2 syntax/smoke passed. |
| ISSUE-02 redundant known-fact questions | Partially fixed | canonical context request/prompt integration and graph tests; real-LM naturalness still Not Verified. |
| ISSUE-03 confirmed vs inferred/suggested | Fixed at contract/policy seam | `customerContext.ts`, `constraints.ts`, strict canonical-key contract tests; PHP persistence keeps provenance allow-list. |
| ISSUE-04 contradictions | Partially fixed | pure structured validator/test added; not wired into `policy_out` because current state lacks durable structured conclusions. |
| ISSUE-05 over-clarification | Partially fixed | prompt policy and prompt tests; real behavior requires real-LM evaluation. |
| ISSUE-06 size/business reasoning | Not Verified | Requires PHP tool/catalog integration runtime and product-specific size fixture. No unsupported claim made. |
| ISSUE-07 product personalization | Not Verified | Existing ranking path not changed without catalog evidence; subjective score not measured. |
| ISSUE-08 mechanical language | Partially fixed | prompt guidance/tests; no real-LM corpus score available. |
| ISSUE-09 tone adaptation | Partially fixed | prompt guidance/test for concise casual messages; real-LM score Not Verified. |
| ISSUE-10 card/text repetition | Not Verified | frontend/card contract source and tests show no mismatch; no UX trace proving duplication. |
| ISSUE-11 initiative | Partially fixed | prompt rule for actionable search and regression tests; real-LM task completion Not Verified. |
| ISSUE-12 product hallucination/grounding | Prevention improved and enforced in `policy_out`; observed issue Not Verified | structured claim/evidence statuses now trigger safe rewrite/fallback for unsupported attributes; no hallucination asserted without trace. |
| ISSUE-13 frontend contract | Not Verified / no change needed | `ChatStreamProtocol`, widget and stream tests agree; no mismatch evidence. |

## Trade-offs and risks

- Canonical context adds a small dynamic prompt payload; stable prompt rules remain before it to preserve provider prefix-cache reuse.
- Structured grounding classification adds deterministic CPU work but does not add an LLM call. Legacy `ungroundedClaims()` remains ID/price-only to preserve sold-out and fallback copy behavior.
- PHP scalar slots remain for backward compatibility; internal `pending_ticket` and freeship fingerprint are not exported as customer facts.
- The pure contradiction validator is intentionally not connected to free-form answer parsing. Wiring it without a structured durable conclusion contract would create false positives.
- PHP behavior changes need a Composer/PHP runtime gate before production; current environment could only run PHP 8.2 syntax/smoke checks.

## Rollback

- Revert the implementation commits in reverse order, or disable the new context/prompt behavior at the integration boundary while preserving legacy slots.
- Keep existing tool allow-list, checkout refusal, ticket confirmation and card/SSE contracts unchanged during rollback.
- If structured claim detection increases fallback/busy rate, keep the exported classifier for diagnostics but revert strict policy integration.

## Files changed

- `AGENT.md`
- `docs/agent_conversation_audit.md`
- `docs/agent_conversation_evaluation.md`
- `docs/agent_conversation_optimization_plan.md`
- `chat-graph/src/context/customerContext.ts`
- `chat-graph/src/contract.ts`
- `chat-graph/src/graph/prompt.ts`
- `chat-graph/src/policies/constraints.ts`
- `chat-graph/src/policies/consistency.ts`
- `chat-graph/src/policies/grounding.ts`
- `src/service/chat/ConversationEntityNormalizer.php`
- `src/service/chat/ChatbotMemory.php`
- `src/agent/ChatMemoryContext.php`
- evaluation/test files under `chat-graph/tests`, `chat-graph/eval`, and `tests/unit/service`

## Verification summary

- Chat Graph tests: **240/240 PASS**.
- Chat Graph build: **PASS** after implementation corrections.
- MCP tests/build: baseline **6/6 PASS**, build **PASS**; final gate must rerun.
- PHP unit/integration/PHPStan: **Not Verified** because Composer/vendor/PHP CLI are unavailable in this environment; PHP 8.2 container syntax/smoke checks passed for changed files.
- Real-LLM evaluation: **Not Verified** because app service was not running and provider key was unset; 0/57 was not treated as a score.
- Latency/token/subjective personalization/naturalness: **Not Verified**.
