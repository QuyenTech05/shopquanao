# Shopping Assistant Conversation Optimization Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Nâng cấp Shopping Assistant từ cách vận hành thiên về thu thập tham số thành customer-centric agent, giữ nguyên Single Agent, security guardrails, tool allow-list, grounding, streaming và API/frontend contract.

**Architecture:** Mở rộng các seam hiện hữu thay vì thêm một orchestration layer trùng trách nhiệm. PHP tiếp tục sở hữu durable session/memory/history; `chat-graph` tiếp tục sở hữu per-turn LangGraph orchestration, tool calling và response validation. Deterministic normalization, provenance và policy xử lý được đặt trước/sau LLM; LLM chỉ diễn đạt và bổ sung suy luận được cho phép, không trở thành nguồn sự thật.

**Tech Stack:** PHP 8.x, PDO/MariaDB, TypeScript, LangGraph/LangChain.js, Zod, MCP tools, Node test runner/tsx, PHPUnit, PHPStan, SSE.

---

## Nguyên tắc bắt buộc

- Không hardcode riêng cho các ví dụ `m8`, `47kg` hoặc một test fail; mọi parser/normalizer phải có test biến thể và test phủ định.
- Không biến `inferred`/`suggested` thành `confirmed`, không dùng size suy đoán làm hard filter.
- Không thêm LLM call cho input normalization, state merge, claim validation hoặc contradiction detection nếu deterministic logic đủ dùng.
- Không thay đổi tool allow-list, checkout refusal, ticket confirmation, read-only restriction, card whitelist, SSE event contract hoặc session isolation nếu không có test chứng minh cần thiết.
- Không xóa TF-IDF/reranker, lexical fallback hoặc RAG path trong phạm vi này.
- Mọi thay đổi phải chạy regression của các case hiện có, không chỉ test mới.
- Nếu không thể chạy benchmark/eval do thiếu dependency, service, credential hoặc fixture, ghi `Not Verified` kèm nguyên nhân; không tạo số liệu.
- Phương án sửa phải có lợi ích tổng quát và không làm giảm hiệu quả các case khác.

## Phạm vi và non-goals

**Trong phạm vi:**

- Audit và sửa PHP memory/session/context: `ChatbotMemory`, `ChatbotService`, history window và memory contract.
- Chuẩn hóa entity tiếng Việt và provenance của customer facts.
- Mở rộng `chat-graph` request/state/prompt/policy để dùng canonical context.
- Phân biệt hard/soft constraints và confirmed/inferred/suggested/unknown khi quyết định tool arguments.
- Deterministic grounding/contradiction validation và response formatting.
- Multi-turn evaluation, metrics, trace metadata và tài liệu audit/evaluation.

**Ngoài phạm vi:**

- Chuyển sang Multi-Agent hoặc thêm checkpointer LangGraph thay cho durable PHP state.
- Thay LLM chỉ để che giấu lỗi state/prompt/tool schema.
- Rewrite toàn bộ product search/ranker hoặc RAG retrieval.
- Thay đổi checkout/order mutation policy.
- Tái thiết kế frontend; chỉ sửa khi contract/card mismatch được chứng minh.

---

## Phase 0 — Chuẩn bị, audit và baseline

### Task 0.1: Khóa working tree và xác định baseline

**Files:**
- Read: `AGENT.md`
- Read: `docs/technical-spec.md`
- Read: `docs/chatbot-spec.md` (ghi rõ phần obsolete)
- Read: `chat-graph/eval/cases.jsonl`, `chat-graph/eval/run.ts`, `chat-graph/eval/scorer.ts`
- Create: `.codex/agent-conversation-baseline.md` (local evidence; không commit nếu chứa dữ liệu nhạy cảm)

**Steps:**
1. Ghi `git status --short`, commit/branch hiện tại và các file dirty trước khi thay đổi.
2. Chạy các baseline không phụ thuộc real LLM:
   - `npm --prefix chat-graph test`
   - `npm --prefix chat-graph run build`
   - `npm --prefix mcp-server test`
   - `npm --prefix mcp-server run build`
   - `scripts/dev/php vendor/bin/phpunit --testsuite=Unit`
   - `scripts/dev/php vendor/bin/phpstan analyse --level=1 config/ src/ --no-progress`
3. Nếu có môi trường eval, chạy `npm --prefix chat-graph run eval`; ghi model/provider, knowledge/catalog version, số case và lỗi.
4. Chạy static grep để kiểm tra không có secrets trong evidence.
5. Ghi rõ test nào `Pass`, `Fail` hoặc `Not Verified`; không sửa code để làm baseline xanh.

**Gate:** Baseline có command, timestamp, environment và output tóm tắt; mọi test không chạy được có lý do.

### Task 0.2: Viết audit evidence trước implementation

**Files:**
- Create: `docs/agent_conversation_audit.md`
- Read: `src/agent/ChatbotService.php:77-237`
- Read: `src/service/chat/ChatbotMemory.php:104-264`
- Read: `chat-graph/src/contract.ts:1-103`
- Read: `chat-graph/src/graph/buildGraph.ts:58-260`
- Read: `chat-graph/src/graph/middleware.ts:131-227`
- Read: `chat-graph/src/policies/grounding.ts`, `cards.ts`, `ticket.ts`
- Read: `mcp-server/src/tools.ts`, `src/harness/tools/ToolDefinitionCatalog.php`
- Read: `templates/partials/chatbox.php`, `src/app/api/support/ChatStreamProtocol.php`

**Steps:**
1. Vẽ data flow từ browser input → PHP session/memory → `ChatGraphClient` → Node server → graph → MCP/PHP tool → policy output → SSE/card.
2. Với ISSUE-01 đến ISSUE-13, ghi: status `Confirmed`/`Suspected`/`Not Verified`, priority, component, file/function/line, evidence, root cause và proposed fix.
3. Phân biệt lỗi LLM, prompt, state, tool schema, source data, business logic và frontend contract.
4. Ghi các điểm đã hoạt động cần bảo toàn: checkout refusal, ticket confirmation, card whitelist, tool budget, timeout/busy fallback, session/user isolation và streaming replacement.
5. Đánh dấu các kết luận cần trace/runtime evidence thay vì suy diễn.

**Gate:** Audit không khẳng định hallucination, latency gain hoặc product mismatch nếu chưa có evidence.

### Task 0.3: Cập nhật nguyên tắc làm việc trong `AGENT.md`

**Files:**
- Modify: `AGENT.md`

**Steps:**
1. Thêm mục “Agent conversation optimization” với nguyên tắc: sửa tổng quát, không overfit test; kiểm tra regression trước/sau; ưu tiên giải pháp lâu dài; không làm giảm hiệu quả case khác; không đổi guardrail/API contract khi chưa có bằng chứng.
2. Không ghi secrets, production IP hoặc dữ liệu khách hàng vào file.
3. Chạy `git diff --check` và kiểm tra `AGENT.md` chỉ chứa hướng dẫn lâu dài, không chứa kết quả benchmark tạm thời.

**Gate:** Nguyên tắc này được dùng làm acceptance criterion cho mọi task sau.

---

## Phase 1 — Canonical state, provenance và input normalization (P0)

### Task 1.1: Thiết kế schema state/provenance bằng test trước

**Files:**
- Create: `chat-graph/src/context/customerContext.ts`
- Test: `chat-graph/tests/customerContext.test.ts`
- Modify: `chat-graph/src/contract.ts`

**Steps:**
1. Viết test cho `confirmed`, `inferred`, `suggested`, `unknown`, `unresolved` và `sourceTurn`.
2. Viết test merge: giá trị confirmed mới thay giá trị cũ; input mơ hồ không xóa confirmed; suggested không trở thành confirmed; current explicit value thắng memory cũ.
3. Viết type/schema tối thiểu `Fact<T>` và `CustomerContext`; không đưa logic sản phẩm hoặc tool call vào module này.
4. Chạy `npm --prefix chat-graph test -- customerContext` hoặc command test tương đương; expected: test pass sau implementation.
5. Commit riêng: `feat: model customer context provenance`.

**Acceptance:** State serializable, bounded, không chứa raw secrets/whole transcript; backward-compatible khi request chưa có context mới.

### Task 1.2: Tách parser normalization khỏi `ChatbotMemory`

**Files:**
- Create: `src/service/chat/ConversationEntityNormalizer.php`
- Test: `tests/unit/service/ConversationEntityNormalizerTest.php`
- Modify: `src/service/chat/ChatbotMemory.php:104-264`

**Steps:**
1. Viết test data-driven cho height: `m8`, `1m8`, `1m80`, `1 mét 8`, `180cm`, `cao 180`; expected `180`.
2. Viết test cho weight: `47kg`, `47 kg`, `47 cân`, `47 kí`, `nặng 47`; expected `47`.
3. Viết test phủ định cho số tiền, mã sản phẩm, size và câu mơ hồ để không nhận nhầm thành height/weight.
4. Viết test occasion/style synonyms như `đi chơi`, `dạo phố`, `đi cafe`; parser trả canonical candidate nhưng giữ raw phrase/source.
5. Implement normalizer domain-specific, bounded và unit-aware; không dùng một regex khổng lồ; các detector nhỏ phải có tên rõ nghĩa.
6. Cho `ChatbotMemory::rememberUserMessage()` gọi normalizer và merge candidate theo provenance/update semantics.
7. Chạy PHPUnit test mới và các test ChatbotMemory hiện có.
8. Commit: `feat: normalize Vietnamese shopping entities`.

**Acceptance:** Không mất raw message; chỉ nhận giá trị trong range hợp lý; input không rõ được đánh dấu unresolved/không ghi đè fact cũ.

### Task 1.3: Persist provenance mà không phá dữ liệu cũ

**Files:**
- Modify: `src/service/chat/ChatbotMemory.php:16-30,104-193,336-386`
- Modify: `src/agent/ChatMemoryContext.php`
- Modify: `chat-graph/src/contract.ts`
- Test: `tests/unit/service/ChatbotMemoryTest.php` (hoặc test hiện hữu phù hợp)
- Test: `chat-graph/tests/contract.test.ts`

**Steps:**
1. Viết test migration in-memory cho legacy scalar slots (`height_cm: 180`) thành fact confirmed chỉ khi legacy slot là dữ liệu user đã nói rõ; nếu không chứng minh được nguồn, giữ provenance `unknown`.
2. Viết test session isolation: hai `session_id` không đọc slot của nhau; logged-in long-term chỉ merge vào đúng `user_id`.
3. Mở rộng `ChatMemoryContext` để gửi canonical facts cùng legacy `slots` trong giai đoạn tương thích.
4. Giữ nguyên các slot nội bộ `pending_ticket` và `freeship_nudged_fingerprint` ngoài customer facts.
5. Giới hạn summary để không phình token; summary chỉ chứa facts đã chuẩn hóa và provenance cần thiết.
6. Chạy PHP unit/integration memory tests và TypeScript contract tests.
7. Commit: `feat: persist customer context provenance safely`.

**Acceptance:** Request cũ vẫn parse được; state mới không làm lộ cross-session data; pending ticket/freeship flow không bị thay đổi.

### Task 1.4: Merge current turn trước memory và history

**Files:**
- Modify: `src/agent/ChatbotService.php:102-148`
- Modify: `src/agent/ChatHistoryWindow.php`
- Test: `tests/unit/agent/ChatbotServiceTest.php` hoặc test chatbot hiện hữu
- Test: `chat-graph/tests/graph.test.ts`

**Steps:**
1. Viết test hội thoại nhiều lượt: lượt 1 `đẹp trai m8`; lượt 2 `cao m8 nặng 47kg`; lượt 3 tìm áo đi chơi; graph nhận context 180/47 và không hỏi lại height.
2. Viết test update: `cao 1m75`, sau đó `cao 1m80`; chỉ 180 được dùng ở lượt sau.
3. Viết test history truncation: facts vẫn tồn tại dù chỉ gửi sáu message gần nhất.
4. Sửa request assembly để canonical context được gửi riêng, không phụ thuộc toàn bộ summary text.
5. Chạy tests và xác nhận cache key dùng snapshot context tương ứng; không cache logged-in/streaming/live-ticket.
6. Commit: `fix: preserve current customer context across turns`.

**Acceptance:** Redundant question rate cho các case deterministic bằng 0; không thay đổi ticket/refusal/cache isolation.

---

## Phase 2 — Decision policy, tool arguments và business reasoning (P0/P1)

### Task 2.1: Phân loại hard constraint, soft preference và unknown

**Files:**
- Create: `chat-graph/src/policies/constraints.ts`
- Test: `chat-graph/tests/constraints.test.ts`
- Modify: `chat-graph/src/graph/buildGraph.ts`

**Steps:**
1. Viết test: explicit `size S` là confirmed constraint; `agent suggested S` không phải constraint; height/weight là sizing evidence chứ không phải size filter.
2. Viết test: occasion hiện tại thay đổi từ `party` sang `casual` nhưng preference chung không bị xóa.
3. Implement pure functions `classifyConstraint`, `mergeCustomerContext`, `searchConstraints` với output deterministic.
4. Chỉ đưa confirmed hard constraints vào tool args; soft preferences truyền ở trường được tool hỗ trợ hoặc dùng để rank/explain.
5. Chạy graph/policy tests.
6. Commit: `feat: separate shopping constraints from suggestions`.

**Acceptance:** Không có tool call `search_products(size: suggestedSize)` nếu user chưa xác nhận size; không loại toàn bộ catalog vì thiếu size.

### Task 2.2: Sửa prompt theo nguyên tắc customer-centric, không template hóa

**Files:**
- Modify: `chat-graph/src/graph/prompt.ts:3-25`
- Test: `chat-graph/tests/prompt.test.ts`

**Steps:**
1. Viết test kiểm tra prompt chứa quy tắc: dùng known facts trước khi hỏi; hỏi tối đa một missing hard fact; search ngay khi đủ thông tin tối thiểu; phân biệt confirmed/inferred/suggested; không claim ngoài evidence.
2. Giữ các rule an toàn hiện tại về checkout, ticket, product ID/price, sold-out, multi-intent và app contract.
3. Đưa canonical context ở phần dynamic cuối prompt để giữ prefix cache; không đưa raw internal slots nhạy cảm không cần thiết.
4. Thêm tone guidance: trả lời trực tiếp với câu ngắn; không luôn kết thúc bằng câu hỏi; không lặp product card; không bịa đặc tính vải/form.
5. Chạy prompt tests và full graph tests.
6. Commit: `refactor: make shopping prompt context-aware`.

**Acceptance:** Prompt thay đổi không làm giảm các guardrail tests hoặc tool-selection tests hiện hữu.

### Task 2.3: Điều chỉnh tool schema/argument validation khi audit chứng minh cần

**Files:**
- Inspect/modify only if evidence requires: `mcp-server/src/tools.ts`
- Inspect/modify only if evidence requires: `src/harness/tools/ToolDefinitionCatalog.php`
- Test: corresponding MCP/PHP contract tests

**Steps:**
1. So sánh required/optional arguments của `search_products`, `suggest_size`, `build_outfit`, `get_product_detail` với hard/soft policy.
2. Viết contract test cho missing optional size, product-specific size chart, stock and empty-result behavior.
3. Chỉ đổi schema nếu tham số đang bị bắt buộc nhưng không cần để trả lời hữu ích; giữ backward compatibility và null handling.
4. Chạy `npm --prefix mcp-server test`, build và PHP tool manifest tests.
5. Commit riêng nếu có thay đổi; nếu không cần sửa, ghi `Not Changed — contract is sufficient` trong audit.

**Acceptance:** Không thêm tool hoặc service mới; tool allow-list vẫn đúng; read-only restrictions vẫn pass.

### Task 2.4: Cải thiện size/business reasoning bằng evidence có điều kiện

**Files:**
- Inspect/modify: `src/service/size/SizeService.php`
- Inspect/modify: `src/repository/SizeRepository.php`
- Inspect/modify: `mcp-server/src/tools.ts` size schema/adapter nếu cần
- Test: existing size tests + `chat-graph/tests/graph.test.ts`

**Steps:**
1. Viết fixture cho height/weight lệch vùng size, thiếu size chart, product-specific chart và body measurement thiếu.
2. Xác định output contract gồm recommendation, confidence/condition, evidence source; không tự bịa shoulder/chest/length.
3. Implement conditional advice: dùng product-specific chart trước; nếu thiếu, trả giới hạn của bảng chung và yêu cầu số đo cần thiết chỉ khi thật sự cần.
4. Viết test rằng size advice không biến `suggested_sizes` thành `confirmed_size`.
5. Chạy PHP integration nếu cần database thật và graph grounding tests.
6. Commit: `fix: make size advice evidence-based`.

**Acceptance:** Không khẳng định size tuyệt đối khi thiếu dữ liệu; existing catalog/size behavior không regression.

---

## Phase 3 — Grounding, contradiction và degraded tool behavior (P0)

### Task 3.1: Mở rộng claim validator

**Files:**
- Modify: `chat-graph/src/policies/grounding.ts`
- Test: `chat-graph/tests/policies.test.ts`

**Steps:**
1. Viết test claim về ID, name, price, stock, available size, material, fit và product suitability.
2. Phân biệt factual product claims (bắt buộc evidence) với advisory language có điều kiện (được phép nếu không giả làm fact).
3. Trả structured violation codes thay vì chỉ string để policy/reporter dùng chung.
4. Giữ `plainText`, raw tool-call detection và card verification.
5. Chạy policy/graph/answer stream tests.
6. Commit: `feat: validate product claims against tool evidence`.

**Acceptance:** Product grounding accuracy deterministic = 100% trên fixture; unsupported product attributes bị rewrite/fallback, không phát ra client.

### Task 3.2: Thêm contradiction validator cho durable conclusions

**Files:**
- Create: `chat-graph/src/policies/consistency.ts`
- Test: `chat-graph/tests/consistency.test.ts`
- Modify: `chat-graph/src/graph/buildGraph.ts`

**Steps:**
1. Viết test hai lượt: “S vừa cân nặng nhưng ngắn” không được lượt sau biến thành “S vừa hoàn toàn” nếu không có dữ liệu mới.
2. Viết test cho thay đổi hợp lệ: product-specific size chart mới hoặc user bổ sung số đo phải cho phép cập nhật kết luận.
3. Implement deterministic comparison trên structured advice/conclusions được lưu trong context; không cố hiểu mọi câu tự nhiên bằng regex tự do.
4. Khi phát hiện conflict, ép câu trả lời về điều kiện/evidence mới hoặc fixed clarification; không thêm model call mặc định.
5. Tích hợp vào `policy_out` trước khi cards/final output được trả về.
6. Commit: `feat: prevent unsupported shopping advice contradictions`.

**Acceptance:** Contradiction rate = 0 trên deterministic corpus; không chặn các câu trả lời khác chủ đề hoặc facts đã được user cập nhật.

### Task 3.3: Chuẩn hóa timeout, empty result và incomplete tool data

**Files:**
- Modify: `chat-graph/src/graph/buildGraph.ts`
- Modify: `chat-graph/src/graph/middleware.ts`
- Modify: `chat-graph/src/policies/grounding.ts`
- Test: `chat-graph/tests/graph.test.ts`, `turn.test.ts`

**Steps:**
1. Viết scripted-tool tests cho timeout, error, empty products, missing description/size chart và stale/partial stock data.
2. Phân biệt `no_result`, `tool_error`, `tool_timeout`, `incomplete_evidence` trong internal outcome/latency metadata.
3. Trả lời hữu ích nhưng không chắc chắn: không nói “còn hàng” nếu chưa verify; chủ động đề xuất query thay thế chỉ khi tool/result cho phép.
4. Giữ busy fallback khi graph unavailable và không làm lộ exception/token.
5. Chạy full chat-graph tests và MCP/PHP integration liên quan.
6. Commit: `fix: handle degraded catalog evidence safely`.

**Acceptance:** Không biến tool failure thành câu trả lời chắc chắn; existing busy/SSE behavior pass.

### Task 3.4: Kiểm tra cache freshness và grounding

**Files:**
- Inspect/modify if needed: `src/service/catalog/ProductService.php`
- Inspect/modify if needed: `src/service/catalog/ProductReranker.php`
- Inspect/modify if needed: `src/agent/ChatbotService.php:106-137,240-285`
- Test: product/cache integration tests

**Steps:**
1. Xác định cache key/TTL và xác nhận price/stock được refresh như hiện tại.
2. Viết regression test price/stock drift: cached IDs không được trả stale price/stock.
3. Không cache logged-in, streaming, ticket, clarification, nudge hoặc session-dependent answers.
4. Nếu không có regression, ghi evidence “cache path sufficient” thay vì refactor.
5. Commit chỉ khi có fix được chứng minh.

**Acceptance:** Price/stock grounding 100% trên fixture; cache không tạo cross-user/session leakage.

---

## Phase 4 — Response naturalness, personalization và frontend contract (P1)

### Task 4.1: Điều chỉnh response policy và tone adaptation

**Files:**
- Modify: `chat-graph/src/graph/prompt.ts`
- Modify: `chat-graph/src/copy.ts` chỉ khi fixed copy thực sự lặp/máy móc
- Test: `chat-graph/tests/prompt.test.ts`, `copy.test.ts`, `graph.test.ts`

**Steps:**
1. Viết test/fixture cho câu ngắn thân mật, câu hỏi chuyên sâu, đổi occasion và yêu cầu search trực tiếp.
2. Prompt yêu cầu trả lời giá trị hữu ích trước, hỏi một missing fact tối đa, không bắt user biết size trước, không kết thúc mọi câu bằng câu hỏi.
3. Không bắt chước lời lẽ phản cảm; không thêm emoji/template cứng.
4. Giữ plain-text streaming và ticket/sold-out fixed safety copy.
5. Đo số câu hỏi dư thừa và số lượt tới recommendation đầu tiên trên eval.
6. Commit: `refactor: improve natural Vietnamese shopping responses`.

**Acceptance:** Naturalness rubric đạt target mà không làm giảm grounding/guardrail scores.

### Task 4.2: Giảm lặp với Product Cards và đảm bảo card consistency

**Files:**
- Modify if needed: `chat-graph/src/policies/cards.ts`
- Modify if needed: `chat-graph/src/policies/grounding.ts`
- Inspect/modify if needed: `src/app/api/support/ChatStreamProtocol.php`
- Inspect/modify if needed: `templates/partials/chatbox.php`
- Test: `chat-graph/tests/answerStream.test.ts`, `server.test.ts`, PHP controller/frontend contract tests

**Steps:**
1. Xác định fields frontend thực sự hiển thị: id/name/price/stock/image/url/sizes/colors.
2. Viết test answer không lặp toàn bộ card fields khi cards đã được gửi, nhưng vẫn nêu lý do recommendation.
3. Viết test card IDs/URLs khớp tool result; không tạo mã/URL mới.
4. Kiểm tra `chat.delta`, `chat.replace`, `chat.cards`, `chat.complete` và non-stream fallback cùng outcome.
5. Chạy TypeScript build, server/stream tests và PHP endpoint tests.
6. Commit: `fix: align recommendation text with product cards`.

**Acceptance:** Không thay đổi SSE event names/shape; product card correctness = 100%; không hướng dẫn thao tác UI không tồn tại.

---

## Phase 5 — Multi-turn regression and evaluation harness

### Task 5.1: Xây scenario fixture nhiều lượt

**Files:**
- Create: `chat-graph/eval/conversation_cases.jsonl`
- Create: `chat-graph/eval/conversationScorer.ts`
- Test: `chat-graph/tests/conversationEval.test.ts`
- Modify: `chat-graph/eval/run.ts` only to reuse existing runner/contracts

**Steps:**
1. Thêm scenario cho toàn bộ yêu cầu tối thiểu: shorthand height/weight, facts rải rác, update facts, unknown size, size mismatch, unconfirmed suggestion, occasion switch, budget switch, sold-out, empty/error/timeout, missing data, contradiction, cards, truncation, concurrent sessions.
2. Mỗi turn ghi expected state/provenance, expected tool constraints, forbidden redundant question và grounding assertions.
3. Dùng scripted model/tool trước; real LLM eval là lớp bổ sung, không thay deterministic tests.
4. Chạy test từng scenario và toàn bộ suite.
5. Commit: `test: add multi-turn shopping conversation scenarios`.

**Acceptance:** Có test chuỗi hội thoại và state snapshot sau từng lượt; không chỉ test câu độc lập.

### Task 5.2: Định nghĩa metrics và rubric

**Files:**
- Create: `docs/agent_conversation_evaluation.md`
- Modify: `chat-graph/eval/scorer.ts` nếu có thể tái sử dụng
- Create: `chat-graph/eval/metrics.ts` nếu cần

**Steps:**
1. Định nghĩa công thức cho entity accuracy, context retention, redundant question, contradiction, unsupported assumption, grounding, task completion, turns-to-first-useful-recommendation, session leakage.
2. Định nghĩa rubric 1–5 cho personalization và naturalness; ghi evaluator model/version hoặc human evaluator nếu dùng.
3. Tách deterministic metrics khỏi subjective metrics; ghi baseline/optimized/Not Verified.
4. Thêm TTFT, E2E latency, model calls, tool calls, prompt/completion/total tokens, timeout/error/fallback counts.
5. Không ghi raw customer content hoặc secrets vào report.
6. Commit: `docs: define conversation evaluation metrics`.

**Acceptance:** Mọi target đều có cách tính và nguồn evidence; không báo benchmark giả lập như production result.

### Task 5.3: Chạy baseline và optimized evaluation

**Files:**
- Modify: `docs/agent_conversation_evaluation.md`
- Create: `.codex/agent-conversation-evaluation.json` (local evidence nếu chứa runtime details)

**Steps:**
1. Chạy deterministic regression trước và sau từng phase P0.
2. Chạy real-LLM eval khi provider/service/fixture sẵn sàng; ghi điều kiện chính xác.
3. Chạy latency/token/tool benchmark với cùng case set, concurrency, model, catalog và knowledge version.
4. Phân tích từng regression; không nới gate để làm đẹp số liệu.
5. Nếu issue chưa có trace hoặc data source, đánh `Not Verified`.
6. Commit documentation/report phù hợp, không commit secrets/raw logs.

**Acceptance gates đề xuất:**
- Entity extraction/context retention ≥ 98% trên corpus đã định nghĩa.
- Redundant question, contradiction, unsupported confirmed assumption, product grounding và cross-session leakage = 0 trên deterministic corpus.
- Existing graph/MCP/PHP/security tests không regression.
- Task completion ≥ 95% và first useful recommendation ≤ 3 turns với simple scenarios.
- Latency/token/model/tool calls không tăng ngoài budget đã phê duyệt; mọi tăng phải có quality justification.

---

## Phase 6 — Final audit, review và rollout

### Task 6.1: Cập nhật optimization plan và audit kết quả

**Files:**
- Modify: `docs/agent_conversation_audit.md`
- Create/modify: `docs/agent_conversation_optimization_plan.md`
- Modify: `docs/agent_conversation_evaluation.md`

**Steps:**
1. Đánh dấu từng ISSUE là fixed/partially fixed/not verified; dẫn link file/test evidence.
2. Ghi data flow trước/sau, trade-off latency/token/quality, risk regression và rollback flag/config.
3. Liệt kê files changed và tests run.
4. Ghi các việc chưa làm thay vì giả định đã hoàn tất.
5. Chạy `git diff --check` và review docs không chứa secret/customer data.

### Task 6.2: Full verification gate

**Steps:**
1. Chạy:
   - `npm --prefix chat-graph test`
   - `npm --prefix chat-graph run build`
   - `npm --prefix mcp-server test`
   - `npm --prefix mcp-server run build`
   - `scripts/dev/php vendor/bin/phpunit --testsuite=Unit`
   - `scripts/dev/php vendor/bin/phpunit --testsuite=Integration` khi DB test sẵn sàng
   - `scripts/dev/php vendor/bin/phpstan analyse --level=1 config/ src/ --no-progress`
2. Chạy security/contract checks hiện hữu.
3. Kiểm tra `git diff --check`, `git status --short`, secret scan và API/SSE compatibility.
4. Nếu fail, quay lại task tương ứng; không commit workaround chỉ cho test.

### Task 6.3: Rollout an toàn

**Files:**
- Modify only if needed: environment/feature flag configuration files already used by project

**Steps:**
1. Tách rollout theo flag nếu implementation thay đổi behavior lớn: context v2, claim validator strictness, response style.
2. Mặc định giữ behavior cũ khi canonical context không hợp lệ hoặc service unavailable.
3. Canary/staging trước; theo dõi grounding violations, busy rate, redundant question, tool errors, TTFT/E2E và token usage.
4. Rollback bằng flag/revert exact commit; không xóa DB slots cũ hoặc volumes.
5. Chỉ bật mặc định sau khi quality/security/performance gates pass.

---

## Thứ tự commit đề xuất

1. `docs: record shopping assistant audit and baseline`
2. `docs: document durable agent optimization principles`
3. `feat: model customer context provenance`
4. `feat: normalize Vietnamese shopping entities`
5. `feat: persist customer context provenance safely`
6. `fix: preserve current customer context across turns`
7. `feat: separate shopping constraints from suggestions`
8. `refactor: make shopping prompt context-aware`
9. `feat: validate product claims against tool evidence`
10. `feat: prevent unsupported shopping advice contradictions`
11. `fix: handle degraded catalog evidence safely`
12. `refactor: improve natural Vietnamese shopping responses`
13. `fix: align recommendation text with product cards`
14. `test: add multi-turn shopping conversation scenarios`
15. `docs: define conversation evaluation metrics`
16. `docs: publish agent optimization evaluation`

Mỗi commit phải nhỏ, chạy được test liên quan và kết thúc bằng attribution theo repository instruction khi commit thật sự được tạo.

## Rollback và regression policy

- Nếu P0 state change làm fail case cũ, tắt feature flag hoặc revert commit; không sửa bằng ngoại lệ theo câu mẫu.
- Nếu prompt mới làm giảm grounding, khôi phục prompt rule nhưng giữ parser/state fixes độc lập.
- Nếu strict claim validator làm tăng busy rate, kiểm tra evidence normalization trước khi nới validator; không bỏ grounding.
- Nếu latency/token tăng, đo riêng parser, tool, model và retry; ưu tiên bỏ LLM retry không cần thiết trước khi giảm validation.
- Nếu cache hoặc memory có nguy cơ leakage, disable cache path và preserve durable session correctness.
- Không deploy production khi còn test/security/quality gate `Fail` chưa có quyết định được ghi nhận.
