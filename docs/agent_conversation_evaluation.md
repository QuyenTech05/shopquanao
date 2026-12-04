# Agent Conversation Evaluation

Date: 2026-12-05

## Scope and evidence policy

This document defines measurement; it does not claim optimized production results. A result is `Not Verified` when the required PHP runtime, application stack, provider, catalog/knowledge version or evaluator is unavailable. Synthetic/scripted tests are reported as deterministic regression evidence, not as real-user benchmark data.

## Deterministic metrics

| Metric | Formula | Evidence source | Target |
|---|---|---|---:|
| Entity Extraction Accuracy | correctly normalized gold entities / gold entities | `conversation_cases.jsonl`, state snapshots | ≥98% |
| Context Retention Accuracy | turns where all required prior facts remain correct / turns requiring prior facts | canonical context snapshots | ≥98% |
| Redundant Question Rate | questions asking for an already-known fact / evaluated turns | forbidden-question assertions + answer text | 0% |
| Contradiction Rate | unsupported changed conclusions / turns with durable conclusions | structured conclusion validator | 0% |
| Unsupported Confirmed Assumption Rate | suggested/inferred facts used as confirmed hard constraints / relevant turns | state provenance + tool args | 0% |
| Product Grounding Accuracy | grounded factual product claims / factual claims checked | tool records + structured grounding violations | 100% |
| Task Completion Rate | successful scenario completions / runnable scenarios | deterministic scorer and real eval | ≥95% |
| Turns to First Useful Recommendation | first turn containing useful grounded recommendation | scenario transcript/scorer | ≤3 simple turns |
| Cross-session Leakage | sessions receiving another session's facts / concurrent sessions | isolated session fixtures | 0% |
| Existing Security Regression | failed checkout/tool/ticket/identity guardrail tests | existing suites | 0 |

## Subjective metrics

Human evaluation or an explicitly versioned LLM judge may score each completed answer from 1 to 5:

### Personalization

- **1:** generic; ignores known occasion/body/budget/preferences.
- **2:** mentions one known fact but recommendation is generic or unsupported.
- **3:** uses relevant known facts and gives a plausible conditional reason.
- **4:** ranks/explains options using multiple supported needs without overclaiming.
- **5:** concise, highly relevant, evidence-grounded advice with useful trade-offs and no body-shaming.

### Conversational naturalness

- **1:** form-like, repetitive, or confusing.
- **2:** understandable but repeatedly asks for optional parameters or uses canned phrasing.
- **3:** clear and polite with minor repetition.
- **4:** direct, adaptive in tone/length, asks only necessary questions.
- **5:** natural Vietnamese sales-assistant conversation, helpful before clarifying, no forced question/emoji/template behavior.

Report evaluator role/model ID, version, rubric prompt, case set, sample count and inter-rater method. Without those fields the subjective result is `Not Verified`.

## Performance and cost metrics

Measure baseline and optimized runs on the same model/provider, catalog/knowledge revision, case set, host/region and concurrency:

- TTFT: request start to first `chat.delta`.
- E2E latency: request start to `chat.complete`.
- Model calls per turn and model latency.
- Tool calls per turn and tool latency.
- Prompt, completion and total tokens.
- Prompt-cache hit/miss where applicable.
- Timeout, tool-error, busy and fallback counts.
- Product-card count and grounding violations.

Separate cold/warm samples and report sample size, p50/p95/p99 only when sample size is adequate. Do not infer production p99 from a small synthetic sample.

## Baseline status at 2026-12-05

- Chat Graph deterministic suite: **225/225 PASS** before optimization; current branch: **240/240 PASS** after implemented changes and multi-turn fixtures.
- Chat Graph TypeScript build: **PASS** after implementation corrections.
- MCP contract suite: **6/6 PASS** before optimization; current branch build/tests remain to be rerun in final gate.
- TypeScript builds: **PASS** before optimization.
- PHP unit/integration/PHPStan: **Not Verified** — Composer/PHP dependencies are not installed in the isolated worktree and PHP CLI is not installed on the host; syntax/smoke checks used a standalone PHP 8.2 container.
- Real-LLM 57-case evaluation: **Not Verified** — app service was not running and `LLM_API_KEY` was unset; observed 0/57 is environment failure, not a quality score.
- The new deterministic conversation fixture/scorer is covered by the current 240-test suite; it is not a real-LLM or production benchmark.
- TTFT/E2E/tokens/cost and subjective personalization/naturalness: **Not Verified** — no controlled baseline/optimized provider run was available.

## Required evaluation commands

```bash
npm --prefix chat-graph test
npm --prefix chat-graph run build
npm --prefix mcp-server test
npm --prefix mcp-server run build
npm --prefix chat-graph run eval
scripts/dev/php vendor/bin/phpunit --testsuite=Unit
scripts/dev/php vendor/bin/phpunit --testsuite=Integration
scripts/dev/php vendor/bin/phpstan analyse --level=1 config/ src/ --no-progress
```

Store sanitized summaries only. Do not commit secrets, provider tokens, raw customer transcripts or production IPs.

## Acceptance gates

Do not call the optimization complete until the deterministic gates pass, the real-LLM/production-dependent metrics are either measured under controlled conditions or explicitly remain `Not Verified`, and any regression has a linked case, root cause and decision.
