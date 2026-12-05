# Agent conversation optimization

- Keep the Shopping Assistant customer-centric while preserving the existing Single Agent architecture, tool allow-list, read-only restrictions, security guardrails, grounding, streaming and frontend/API contracts.
- Prefer durable, general solutions over case-specific patches. Never hardcode only the example that currently fails or make a test pass by weakening a safety rule.
- Before and after each behavior change, run the relevant existing regression suite and add tests for neighboring variants, ambiguity, updates and failure paths.
- A fix must not reduce the effectiveness of other existing cases. If behavior changes intentionally, document the trade-off and acceptance evidence.
- Do not add an LLM call when deterministic parsing, state merge, validation or policy logic can solve the problem.
- Keep confirmed, inferred, suggested, unknown and unresolved customer facts separate. Never turn an agent suggestion into a confirmed user constraint.
- Do not claim product, price, stock, size, material or suitability facts without trusted tool evidence.
- Do not add secrets, production IPs, credentials or unnecessary customer data to source, tests, logs, reports or documentation.
- Mark unavailable benchmarks and evaluations as `Not Verified` with the blocking reason; never invent measurements.
