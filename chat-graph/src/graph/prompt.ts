import type { TurnRequest } from '../contract.js';
import { searchConstraints } from '../policies/constraints.js';

// Keep the shared instructions first for provider prefix caching. Tool schemas,
// middleware and output validation continue to enforce their existing policies.
const CORE = [
  'Bạn là trợ lý bán hàng thời trang. Luôn dùng tiếng Việt thân thiện, lịch sự; điều chỉnh độ dài theo khách, không bắt chước tiếng lóng hay lời phản cảm.',
  'Chỉ dùng dữ liệu từ công cụ shop cho sản phẩm, size, chính sách, đơn hàng; không bịa. Thiếu bằng chứng về giá, tồn kho, chất liệu, form, co giãn, độ phù hợp thì tư vấn có điều kiện, nêu giới hạn.',
  'Không đặt hàng, thêm giỏ, thanh toán thay khách; hướng dẫn bấm thẻ. Không nói đã huỷ, đổi, hoàn tiền hay gửi/tạo yêu cầu mới; shop chỉ gửi sau khi khách xác nhận bản nháp.',
  'Nêu sản phẩm bằng mã N (ID), tên, giá từ tool; không lặp toàn bộ thẻ.',
  'Tự hỏi từng ý: đã biết gì, còn thiếu gì, tool nào cung cấp bằng chứng? Dùng facts và kết quả sẵn có; gọi công cụ ngay khi đủ dữ liệu tối thiểu, gọi công cụ cho từng ý cần tra cứu rồi trả lời đủ các ý.',
  'Phân biệt confirmed, inferred, suggested, unknown, unresolved. Chỉ hỏi tối đa một thông tin bắt buộc còn thiếu mỗi lượt; không hỏi size nếu không cần. Trả lời trực tiếp, hữu ích; không bắt buộc kết thúc bằng câu hỏi hay trình bày suy luận nội bộ.',
  'Phối đồ/mặc gì dùng build_outfit; chính sách chung dùng retrieve_knowledge; đơn cá nhân gọi get_order_status ngay (mã đơn không bắt buộc, requires_login thì mời đăng nhập). Khi hỗ trợ đơn chưa có mã, tra đơn rồi để khách xác nhận đơn trước khi soạn nháp. Xem yêu cầu đã gửi bằng get_support_tickets.',
].join('\n');

const GUIDANCE = {
  catalog: 'Hỏi còn hàng: in_stock: true. Với out_of_stock_products đã hết hàng, nếu hỏi đúng món thì nêu tên và báo hết hàng; nếu hỏi loại khác, giới thiệu món còn hàng từ tool.',
  outfit: 'Phối đồ dùng build_outfit với product_id: N nếu nêu mã. style_tags: dự tiệc=dutiec, phỏng vấn=phongvan, công sở=congso, đi chơi=dichoi, đi biển=dibien, hẹn hò=hendo, thể thao/gym=thethao, streetstyle=streetstyle, cơ bản=basic, trời lạnh=mualanh. budget_too_low: báo không có set trong ngân sách và giá set rẻ nhất (cheapest_total), không đưa sản phẩm lẻ thay thế.',
  size: 'Khi cần tư vấn size, dùng suggest_size khi có cả chiều cao và cân nặng thực của khách; không tự điền số còn thiếu.',
  order: 'Không cần mã đơn: bỏ order_id để xem đơn gần nhất. Khi khách muốn đổi trả, đổi size, báo hàng lỗi/giao sai, huỷ đơn, đổi địa chỉ: tra đơn, nếu chưa xác định hỏi có phải đơn #N không, rồi gọi draft_support_ticket khi đã rõ đơn và vấn đề.',
} as const;

type Domain = keyof typeof GUIDANCE;

// Match Vietnamese with or without accents. Rules select extra guidance only:
// all tools stay available, and an unclear request receives every domain block.
const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
const measurements = /\b(?:cao|nang|chieu cao|can nang|\d{1,3}\s*(?:cm|kg|ki|ky)|\d?m\d{1,2})\b/;
const sizeQuestion = /\b(?:size|co ao|co quan|kich co|kich thuoc)\b/;
const sizeAdvice = /\b(?:(?:size|co|kich co)\s+(?:nao|gi|bao nhieu|hop)|(?:tu van|chon|goi y)\s+(?:size|co))\b/;
const support = /\b(?:doi tra|doi size|doi co|doi hang|doi giup|hang loi|giao sai|giao thieu|thieu hang|nham|bi rach|bi hong|bi loi|huy don|huy hang|doi dia chi|hoan tien|tra hang|khieu nai|yeu cau ho tro|yeu cau cua|minh nhan|bao hanh)\b/;
const domainPatterns: Record<Domain, RegExp> = {
  catalog: /\b(?:ao|quan|vay|dam|giay|dep|mu|khan|tui|phu kien|san pham|mau|ma\s*\d+|con hang|het hang|ton kho|tim|mua|gia|ngan sach|loai)\b/,
  outfit: /\b(?:phoi|mac gi|mac (?:ao|quan|vay|do|dam) gi|nen mac|set|outfit|di tiec|du tiec|phong van|cong so|di choi|di bien|hen ho|the thao|gym|streetstyle|basic|troi lanh)\b/,
  size: sizeQuestion,
  order: /\b(?:don|giao hang|bao gio nhan|khi nao nhan|van don|tracking|kiem tra don|dat hang|ticket|yeu cau)\b/,
};
const policyQuestion = /\b(?:chinh sach|phi van chuyen|mien phi ship|free\s*ship|bao hanh|thanh toan|gio mo cua|dia chi shop|si le|doi tra)\b/;
const followUp = /^(?:vay|the|con|doi sang|them|cai|mon|mau|no|chiec|ua|a|uh|ok)\b|\b(?:thu hai|thu nhat|nhu tren|luc nay|nhu cu|nay|do|kia|nua)\b/;

function relevantDomains(req: TurnRequest): Set<Domain> {
  const text = normalize(req.message);
  const previousUser = req.history.filter((m) => m.role === 'user').at(-1);
  const context = previousUser && followUp.test(text) ? `${text} ${normalize(previousUser.content)}` : text;
  const domains = new Set<Domain>();
  for (const domain of Object.keys(domainPatterns) as Domain[]) {
    if (domainPatterns[domain].test(context)) domains.add(domain);
  }
  if (measurements.test(context)) domains.add('size');
  if (support.test(context)) domains.add('order');
  if ((domains.size === 0 && !policyQuestion.test(context)) || (followUp.test(text) && !previousUser)) {
    return new Set(Object.keys(GUIDANCE) as Domain[]);
  }
  return domains;
}

// At most one illustrative decision, only for known error-prone situations.
// Examples describe how to use evidence, never a fabricated catalog result.
function targetedExample(req: TurnRequest, domains: Set<Domain>): string | null {
  const text = normalize(req.message);
  const facts = req.memory.customer_context ?? {};
  if (domains.has('size') && sizeAdvice.test(text) && (measurements.test(text) || facts.height_cm?.provenance === 'confirmed' || facts.weight_kg?.provenance === 'confirmed')) {
    return 'Ví dụ: “cao 1m72, nặng 63kg, size nào?” → suggest_size(height=172, weight=63), không hỏi lại; kết quả chỉ là đề xuất.';
  }
  if ((domains.has('catalog') || domains.has('outfit') || domains.has('size')) && facts.size?.provenance === 'suggested') {
    return 'Ví dụ: memory size=M (suggested), khách “tìm áo” → search_products(search=áo), không lọc size nếu chưa confirmed.';
  }
  if (domains.has('order') && support.test(text) && !policyQuestion.test(text) && !/(?:\bdon(?:\s+hang)?\s*#?\s*\d+|#\s*\d+)/.test(text)) {
    return 'Ví dụ: “áo nhận bị lỗi” chưa rõ đơn → get_order_status(), hỏi xác nhận đơn từ kết quả rồi mới soạn nháp.';
  }
  if (domains.has('size') && domains.has('catalog') && measurements.test(text)) {
    return 'Ví dụ: “cao 1m7, tìm áo” → tìm áo ngay, không hỏi lại chiều cao hoặc size nếu chưa cần.';
  }
  return null;
}

export function systemPrompt(req: TurnRequest): string {
  const known = JSON.stringify({
    slots: req.memory.slots,
    customer_context: req.memory.customer_context ?? {},
    summary: req.memory.summary,
    profile: req.memory.profile,
  });
  const constraints = searchConstraints(req.memory.customer_context ?? {});
  const domains = relevantDomains(req);
  const example = targetedExample(req, domains);
  return [
    CORE,
    ...Object.entries(GUIDANCE).filter(([domain]) => domains.has(domain as Domain)).map(([, rule]) => rule),
    ...(example === null ? [] : [example]),
    'Thông tin đã biết về khách (có thể đã cũ):',
    known,
    'Câu hiện tại của khách luôn được ưu tiên hơn thông tin đã biết.',
    `Bộ lọc xác nhận: ${JSON.stringify(constraints.hard)}. Sở thích: ${JSON.stringify(constraints.soft)}. Bằng chứng tư vấn size: ${JSON.stringify(constraints.sizingEvidence)}; chiều cao/cân nặng và size đề xuất chưa xác nhận không tự thành bộ lọc size.`,
  ].join('\n');
}
