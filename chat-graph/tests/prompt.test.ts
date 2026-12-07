import assert from 'node:assert/strict';
import test from 'node:test';
import type { TurnRequest } from '../src/contract.js';
import { systemPrompt } from '../src/graph/prompt.js';

const req: TurnRequest = {
  message: 'Áo mã 61 phối với gì',
  user_id: null,
  session_id: 1,
  history: [],
  memory: { summary: '', slots: {}, profile: null },
  freeship_fingerprint: null,
  stream: false,
};

const promptFor = (message: string, overrides: Partial<TurnRequest> = {}) => systemPrompt({ ...req, message, ...overrides });

test('prompt keeps role, grounding, read-only boundaries and fact provenance for every intent', () => {
  for (const message of ['xin chào', 'phí vận chuyển bao nhiêu', 'áo thun dưới 300k', 'đơn hàng của mình đâu']) {
    const prompt = promptFor(message);
    assert.match(prompt, /trợ lý bán hàng thời trang/);
    assert.match(prompt, /chỉ dùng dữ liệu từ công cụ/i);
    assert.match(prompt, /không đặt hàng, thêm giỏ, thanh toán/i);
    assert.match(prompt, /confirmed.*inferred.*suggested.*unknown.*unresolved/);
    assert.match(prompt, /tối đa một thông tin bắt buộc/);
    assert.match(prompt, /câu hiện tại.*ưu tiên/i);
    assert.match(prompt, /mã N/);
    assert.match(prompt, /khách xác nhận đơn trước khi soạn nháp/);
    assert.match(prompt, /size đề xuất chưa xác nhận không tự thành bộ lọc size/);
  }
});

test('Self-Ask decomposes all intents, checks known facts, uses tools, and returns only the useful answer', () => {
  const prompt = promptFor('mặc gì đi phỏng vấn và chính sách đổi trả thế nào');
  assert.match(prompt, /từng ý.*đã biết.*còn thiếu/);
  assert.match(prompt, /gọi công cụ.*từng ý/);
  assert.match(prompt, /không.*suy luận nội bộ/);
  assert.match(prompt, /không hỏi size.*không cần/);
  assert.match(prompt, /trả lời.*đủ các ý/);
});

test('prompt favors concise useful advice without repeating product cards or copying slang', () => {
  const prompt = promptFor('đẹp trai m8 thì mặc áo gì');
  assert.match(prompt, /trả lời trực tiếp/i);
  assert.match(prompt, /không lặp.*thẻ/);
  assert.match(prompt, /không.*bắt chước/);
  assert.match(prompt, /không.*kết thúc.*câu hỏi/);
  assert.match(prompt, /chất liệu.*form.*co giãn.*độ phù hợp/);
  assert.match(prompt, /dự tiệc=dutiec/);
});

test('catalog prompt includes stock flag and both sold-out readings, excludes unrelated details', () => {
  const prompt = promptFor('quần baggy còn hàng');
  assert.match(prompt, /in_stock: true/);
  assert.match(prompt, /out_of_stock_products.*hết hàng/);
  assert.match(prompt, /đúng món.*tên.*hết hàng.*loại khác.*còn hàng/);
  assert.doesNotMatch(prompt, /dự tiệc=dutiec|có phải đơn #N|Ví dụ:/);
});

test('outfit prompt routes to build_outfit and retains occasion mapping and low-budget rule', () => {
  const prompt = systemPrompt(req);
  assert.match(prompt, /build_outfit.*product_id: N/);
  for (const pair of ['dự tiệc=dutiec', 'phỏng vấn=phongvan', 'công sở=congso', 'đi chơi=dichoi', 'đi biển=dibien', 'hẹn hò=hendo', 'thể thao/gym=thethao', 'trời lạnh=mualanh']) {
    assert.ok(prompt.includes(pair), pair);
  }
  assert.match(prompt, /budget_too_low.*cheapest_total.*không.*sản phẩm lẻ/);
  assert.doesNotMatch(prompt, /có phải đơn #N/);
});

test('order and support prompts retain order lookup, login, confirmation and ticket status rules', () => {
  const prompt = promptFor('áo mình nhận bị rách');
  assert.match(prompt, /get_order_status.*mã đơn không bắt buộc/);
  assert.match(prompt, /Không cần mã đơn.*order_id/);
  assert.match(prompt, /requires_login.*đăng nhập/);
  assert.match(prompt, /có phải đơn #N.*draft_support_ticket/);
  assert.match(prompt, /get_support_tickets/);
  assert.match(prompt, /không.*đã huỷ.*đổi.*hoàn tiền/i);
  assert.match(prompt, /chỉ.*sau khi khách xác nhận/);
  assert.match(prompt, /xem yêu cầu đã gửi bằng get_support_tickets/i);
  assert.doesNotMatch(prompt, /dự tiệc=dutiec/);
});

test('simple policy prompt omits catalog, outfit and order detail blocks', () => {
  const prompt = promptFor('phí vận chuyển bao nhiêu');
  assert.doesNotMatch(prompt, /out_of_stock_products|dự tiệc=dutiec|có phải đơn #N|Ví dụ:/);
});

test('multi-intent, unaccented and ambiguous follow-up turns retain relevant guidance', () => {
  const multi = promptFor('phoi do di choi, kiem tra don hang va size nao hop');
  assert.match(multi, /dự tiệc=dutiec/);
  assert.match(multi, /có phải đơn #N/);
  assert.match(multi, /suggest_size/);
  const ambiguous = promptFor('cái thứ hai thì sao');
  assert.match(ambiguous, /out_of_stock_products/);
  assert.match(ambiguous, /dự tiệc=dutiec/);
  assert.match(ambiguous, /có phải đơn #N/);
  const followup = promptFor('vậy size nào hợp', { history: [{ role: 'user', content: 'áo mã 61 phối với gì' }] });
  assert.match(followup, /dự tiệc=dutiec/);
  assert.match(followup, /suggest_size/);
});

test('few-shot examples are targeted, bounded and do not invent product evidence', () => {
  const sizing = promptFor('cao m8 nặng 47kg mặc size gì');
  assert.match(sizing, /Ví dụ:.*suggest_size.*không hỏi lại/);
  assert.equal((sizing.match(/Ví dụ:/g) ?? []).length, 1);
  const ticket = promptFor('áo nhận bị rách');
  assert.match(ticket, /Ví dụ:.*get_order_status.*xác nhận/);
  const suggested = promptFor('tìm áo', { memory: { ...req.memory, customer_context: { size: { value: 'M', provenance: 'suggested' } } } });
  assert.match(suggested, /Ví dụ:.*suggested.*không.*lọc size/);
  assert.doesNotMatch(promptFor('tìm áo thun'), /Ví dụ:/);
  assert.doesNotMatch(promptFor('chính sách đổi trả là gì'), /Ví dụ:/);
  assert.doesNotMatch(promptFor('đơn hàng #42 bị giao sai'), /Ví dụ:/);
  assert.doesNotMatch(promptFor('cao 170cm, nặng 60kg, tìm áo'), /Ví dụ:.*suggest_size/);
});

test('dynamic memory preserves all fields, prioritizes current facts and separates sizing evidence from filters', () => {
  const memory: TurnRequest['memory'] = {
    slots: { height_cm: 180, weight_kg: 47 }, summary: 'đi chơi', profile: { usual_size: 'M' },
    customer_context: { height_cm: { value: 180, provenance: 'confirmed' }, weight_kg: { value: 47, provenance: 'confirmed' }, size: { value: 'M', provenance: 'suggested' } },
  };
  const prompt = promptFor('size nào hợp', { memory });
  for (const [key, value] of Object.entries(memory)) assert.ok(prompt.includes(JSON.stringify({ [key]: value }).slice(1, -1)), key);
  assert.match(prompt, /lọc xác nhận: \{\}/);
  assert.match(prompt, /tư vấn size: \{"height_cm":180,"weight_kg":47\}/);
});
