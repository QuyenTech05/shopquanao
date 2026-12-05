# Agent Conversation Audit

Date: 2026-12-05
Scope: current `master` baseline at `26e39aa`, inspected in the isolated optimization worktree.

## Executive architecture and data flow

```text
Browser chatbox
  -> POST /api/chatbot/stream {message, session_token, bearer?}
  -> ChatStreamProtocol (origin, length, SSE/card whitelist)
  -> ChatbotService::turn
       -> ChatbotMemory::rememberUserMessage
       -> PHP session/history/memory load
       -> ChatGraphClient::turn
  -> chat-graph server /turn (token + Zod request validation)
  -> LangGraph: guard -> agent/tool loop -> policy_out -> sold-out branch/nudge
       -> MCP in-process tools -> internal PHP MCP endpoint
       -> Product/size/knowledge/order/support services
  -> evidence/card/grounding validation
  -> NDJSON/SSE events: progress, delta/replace, cards, complete
  -> PHP persistence: conversation + memory + pending ticket
  -> frontend renders text and private product cards
```

## Current evidence

- Durable cross-turn state is in PHP/MariaDB. `chat-graph/src/graph/buildGraph.ts` compiles without a LangGraph checkpointer; each turn reconstructs state from PHP history/memory.
- `ChatbotService::turn` remembers the current user message before sending a request, sends a maximum six-message history window and a memory slice, then persists the result and refreshes summary.
- `ChatbotMemory::extractSlots` currently recognizes height only for meter forms such as `1m8`, decimal meters and `cm`, and weight only when `kg` is present. This explains why `m8` and `nặng 47` are not reliably canonicalized.
- Existing graph/policy tests pass 225/225 and MCP contract tests pass 6/6 at baseline.
- Existing grounding validates product IDs/money/tool markup and cards are derived from tool records. This is a safety seam to extend, not replace.
- Existing guardrails include checkout refusal, ticket confirmation/draft handling, tool allow-list/budget, sold-out handling, card whitelist and busy fallback.

## Issue inventory

| Issue | Status | Priority | Responsible component | Evidence / root cause | Proposed direction |
|---|---|---:|---|---|---|
| ISSUE-01 Vietnamese natural entity understanding | Confirmed | P0 | PHP `ChatbotMemory::extractSlots`; request context | Height parser does not cover bare `m8`; weight parser requires `kg`. Natural occasion aliases are not canonicalized consistently. | Add bounded entity normalizer with unit/context checks and regression variants; preserve raw text. |
| ISSUE-02 Re-asking known facts | Confirmed | P0 | PHP memory/context + six-message boundary; Node prompt | Facts are scalar slots and summary text; no explicit canonical fact/provenance contract. History truncation can remove the original utterance. | Send a compact canonical context alongside legacy slots; merge current explicit facts ahead of stale context. |
| ISSUE-03 Confirmed vs inferred/suggested | Confirmed | P0 | `contract.ts`, prompt, graph policy | Request has untyped `memory.slots`; no provenance in graph state. Prompt cannot reliably distinguish user-confirmed facts from model suggestions. | Add serializable fact provenance and deterministic constraint projection; preserve legacy request fields. |
| ISSUE-04 Contradictory advice | Suspected | P0 | `buildGraph.ts` policy_out + missing durable conclusions | Grounding checks tool facts but no validator compares advice conclusions across turns. Runtime trace is required to establish frequency. | Add structured, bounded consistency checks for persisted advice/conclusions; return conditional advice on conflict. |
| ISSUE-05 Over-clarification | Confirmed | P1 | `prompt.ts`, tool decision behavior | Prompt is concise but does not explicitly prioritize useful advice before optional questions or define hard/soft constraints. | Add policy/prompt rules and deterministic tests; do not require size for product search. |
| ISSUE-06 Weak size/business reasoning | Suspected | P1 | size service/tool and graph prompt | Tool availability and product-specific chart behavior require runtime/catalog evidence; source inspection alone cannot establish all failures. | Test size edge cases and require conditional evidence-based output; inspect tool result shape before changes. |
| ISSUE-07 Weak personalization/ranking explanation | Suspected | P1 | product search/reranker, prompt, cards | Product ranking implementation exists; source does not prove whether occasion/body/preferences are available in ranking input or only prose. | Audit tool result fields and add soft-preference ranking/explanation without hard-filtering unknown size. |
| ISSUE-08 Mechanical style | Suspected | P1 | prompt/copy/response formatting | Current system prompt says short/friendly but does not explicitly prevent repeated openings or mandatory questions. Runtime corpus needed for rate. | Add behavioral guidance and conversation fixtures; avoid rigid templates. |
| ISSUE-09 Tone adaptation | Suspected | P1 | prompt + context | No explicit tone signal or adaptation rule found in inspected contract. Runtime examples needed to grade. | Add lightweight conversational-style hint from current turn; keep respectful neutral language. |
| ISSUE-10 Repetition/product card duplication | Suspected | P1 | prompt, `cards.ts`, frontend | Cards are separately streamed, but actual frontend display and model prose overlap need UI/runtime trace evidence. | Contract test card/text relationship; concise reason-first response. |
| ISSUE-11 Lack of initiative | Suspected | P1 | prompt/tool policy | Existing agent can call search tools; source does not prove all clarifying behavior. | Add “search when minimally actionable” policy and scripted multi-turn tests. |
| ISSUE-12 Product hallucination/grounding | Not Verified as observed; prevention seam confirmed | P0 | `grounding.ts`, tool evidence, cache freshness | Current validator covers IDs/money/markup/cards. No trace proving specific unsupported claims, stale cache or tool failures become confident answers. | Expand claim categories and degraded-tool tests; do not claim an existing hallucination without trace. |
| ISSUE-13 Frontend/API mismatch | Not Verified | P1 | `ChatStreamProtocol`, chatbox, card contract | Card fields are whitelisted and frontend handles cards; no observed mismatch in source inspection. | Add contract tests for IDs/URLs/event reconciliation only if audit fixtures expose a gap. |

## Classification

- **State management:** ISSUE-02, ISSUE-03, ISSUE-04.
- **Input normalization/entity extraction:** ISSUE-01.
- **Prompt/decision policy:** ISSUE-05, ISSUE-08, ISSUE-09, ISSUE-11.
- **Business/tool/data shape:** ISSUE-06, ISSUE-07.
- **Grounding/validation:** ISSUE-12.
- **Frontend contract:** ISSUE-10, ISSUE-13.
- **LLM-only root cause:** none established from source inspection; the architecture deliberately constrains LLM role.
- **Source-data root cause:** none established; requires catalog/tool traces.

## Must preserve

1. Checkout refusal before model/tools.
2. Read-only tool allow-list, tool budget and duplicate suppression.
3. Ticket draft confirmation and PHP-only ticket creation after confirmation.
4. Product card whitelist, numeric IDs, price/stock grounding and sold-out handling.
5. Timeout/deadline/busy fallback and streaming `delta`/`replace` reconciliation.
6. Guest/auth/session isolation, prompt-cache eligibility restrictions and pending-ticket safety.
7. Existing product reranker/RAG fallback behavior unless a separate benchmark proves a safe change.
8. Public API and SSE event compatibility.

## Runtime evidence still required

- Real trace showing observed contradiction or unsupported product claim.
- Catalog fixture/tool result proving product-specific size/ranking deficiency.
- Frontend screenshot/trace proving card duplication or invalid interaction instruction.
- Real-LM naturalness/personalization scores and latency/token deltas.
- Production/cache freshness behavior under price/stock changes.

No hallucination, latency improvement or frontend mismatch is asserted without these measurements.
