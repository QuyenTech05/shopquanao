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

test('prompt distinguishes known facts and asks only for necessary information', () => {
  const prompt = systemPrompt(req);
  assert.match(prompt, /thông tin đã biết|known facts/i);
  assert.match(prompt, /tối đa một|một.*cần thiết/);
  assert.match(prompt, /đủ thông tin tối thiểu.*tìm|tìm.*đủ thông tin tối thiểu/);
  assert.match(prompt, /confirmed.*inferred.*suggested/);
  assert.match(prompt, /chỉ dùng dữ liệu từ công cụ|evidence/);
});

test('prompt favors useful concise advice without repeating product cards', () => {
  const prompt = systemPrompt(req);
  assert.match(prompt, /trả lời trực tiếp|giá trị hữu ích/);
  assert.match(prompt, /không.*kết thúc.*câu hỏi/);
  assert.match(prompt, /không lặp.*thẻ|không lặp.*card/);
  assert.match(prompt, /không bịa.*(vải|form)/i);
});
test('prompt adapts to concise customer messages without copying slang', () => {
  const prompt = systemPrompt({ ...req, message: 'đẹp trai m8 thì mặc áo gì' });
  assert.match(prompt, /câu ngắn|ngắn gọn|trực tiếp/);
  assert.match(prompt, /thân thiện|lịch sự/);
  assert.match(prompt, /không.*bắt chước|không.*phản cảm/);
});

test('prompt searches directly when a product request is actionable', () => {
  assert.match(systemPrompt({ ...req, message: 'tìm mấy mẫu áo đi chơi đi' }), /gọi công cụ ngay/);
});
test('styling questions are routed to build_outfit with the anchor product id', () => {
  const prompt = systemPrompt(req);
  assert.match(prompt, /phối đồ[^\n]*`build_outfit`/);
  assert.match(prompt, /`product_id: N`/);
  assert.match(prompt, /không tự gợi ý món đồ không có trong kết quả công cụ/);
});

test('occasions map to the build_outfit style tags', () => {
  const prompt = systemPrompt(req);
  for (const pair of ['dự tiệc=dutiec', 'phỏng vấn=phongvan', 'công sở=congso', 'đi chơi=dichoi', 'đi biển=dibien', 'hẹn hò=hendo', 'thể thao/gym=thethao', 'trời lạnh=mualanh']) {
    assert.ok(prompt.includes(pair), `missing ${pair}`);
  }
  assert.match(prompt, /`budget_too_low`[^\n]*không đưa sản phẩm/);
});

test('order questions call get_order_status without asking for an order id', () => {
  const prompt = systemPrompt(req);
  assert.match(prompt, /đơn hàng[^\n]*`get_order_status`[^\n]*không cần mã đơn/);
  assert.match(prompt, /`requires_login`[^\n]*đăng nhập/);
});

test('every part of a multi-part question gets its own tool call', () => {
  assert.match(systemPrompt(req), /nhiều ý[^\n]*từng ý/);
});

test('a sold-out name match a search hid is offered as the other reading of the question', () => {
  assert.match(systemPrompt(req), /`out_of_stock_products`[^\n]*hết hàng/);
});

test('support requests go through draft_support_ticket and never claim a cancel or refund', () => {
  const prompt = systemPrompt(req);
  assert.match(prompt, /`draft_support_ticket`[^\n]*không bao giờ/i);
  assert.match(prompt, /`get_order_status`[^\n]*`draft_support_ticket`/);
  assert.match(prompt, /`get_support_tickets`/);
  assert.match(prompt, /Không bao giờ nói một yêu cầu hỗ trợ mới đã được gửi hay đã tạo[^\n]*sau khi khách xác nhận/);
});
