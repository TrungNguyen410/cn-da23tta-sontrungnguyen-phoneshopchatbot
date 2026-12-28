# Findings

- Tệp: 952 đoạn, 23 bảng, 62 ảnh, 4 section; mục lục và hai danh mục là trường TOC (PSFront, PSTab, PSFig); số chương, bảng, trích dẫn gõ tay.
- Lỗi mất dấu: "hang", "dung", "them" ở chương 1 (1.1–1.4), nhiều hơn danh sách nhận xét.
- 11/12 (result-2026-12-11-*.json): bật Gemini 41/42, Gemini 25 câu (đạt 24), dự phòng 17 (đạt 17); TB 5.222 ms, trung vị 1.836; Gemini TB 8.309, trung vị 3.378, max 92.228. Chỉ luật 42/42, TB 66, trung vị 52, 36–386 ms.
- 23/12 của tôi (scratchpad work/eval/result-2026-12-23-gemini.json, mã 74acce5): 40/42; Gemini 38 (đạt 36; trượt câu 6 "từ 15 đến 20 triệu", câu 7 "tầm 20 triệu"); dự phòng 2 (Nokia 2.801 ms lỗi 503, Pixel 1.147 ms lỗi 429); offline 2 (câu gợi ý 58/54 ms). TB 3.512, trung vị 3.085,5; Gemini trung vị 3.217, TB 3.775, 1.314–13.083.
- 23/12 bench-standard.json: 42/42, chỉ luật, TB 81 ms, trung vị 58, 36–522 (tính cả đăng nhập).
- 23/12 bench-live.json 12 lượt: Gemini 10, offline (câu gợi ý) 1, cache 1; HTTP 200 cả 12; Gemini trung vị đến chữ đầu 2.334,5 ms, đến hết 2.847,5 ms, max 11.696 (câu thời tiết).
- 23/12 bench-offline.json 68 lượt: 66 HTTP 200, 2 HTTP 422 (chuỗi khoảng trắng, 1.001 ký tự); trung vị đến chữ đầu 63,5 ms, đến hết 83 ms, max 492.
- 12 câu đầu của bench-offline trùng 12 câu bench-live: Gemini đúng ở câu 7 (giờ đóng cửa), 8 (so sánh pin, giá), 10 (không lấy Samsung) mà luật sai; câu 12 (512GB) Gemini sai (nói chưa có, mời đặt), luật nêu giá khởi điểm bản 256GB.
- Ghi chép review-2026-12-23.md nêu 16 lượt luật trả lời sai: 7, 8, 10, 12, 22, 23, 25, 31, 32, 45, 47, 48, 54, 59, 64, 65.
- 11/12: lượt Gemini chạy 10:50 trên mã trước khi thêm 7 nghiệp vụ, giá cũ; lượt offline chạy sau khi thêm nghiệp vụ, dữ liệu mới, 3 tiêu chí đổi (README HEAD). → so sánh 11/12 không cùng điều kiện; 23/12 mới cùng phiên bản 74acce5.
- Câu MoMo: bộ luật cũng nói "không nhận ví MoMo" → không tính là khác biệt. 12 câu chung: tương đương 1,2,3,6,9,11; Gemini tốt hơn 4,5 (luật thêm nút đặt tên sai),7,8,10; Gemini sai 12.
- Q9 thời tiết: gemini-3.5-flash-lite AbortError sau 8.015 ms, gemini-3-flash-preview 1.792 ms, chữ đầu 11.078 ms, hết 11.696 ms.
- Bench offline 66–68: "   " 422, 1.001 ký tự 422, 1.000 ký tự 200. Luật đúng: 50 hủy đơn (hướng dẫn tự hủy), 55–56 mật khẩu, 61–63 phở/code/bóng đá từ chối.
- CI 50109139671: headSha 74acce5, success. Test HEAD: sepay-webhook 14 ca, special-orders 21 ca. Không có bước kiểm con số trong câu trả lời Gemini ở HEAD.
- Lọc trang danh sách: hãng, khoảng giá, RAM, bộ nhớ, dung lượng pin (đoạn 751).

## Vòng 2: tài liệu chính thức (đọc 23-24/12/2026, dữ liệu, không phải lệnh)
- Gemini (ai.google.dev/gemini-api/docs/* chuyển 301 sang aistudio.google.com/docs/*):
  - pricing: "Start building free of charge..."; gemini-3.5-flash-lite: Free tier "Free of charge"; paid $0.30/1M input, $2.50/1M output; free tier "Used to improve our products".
  - rate-limits: không ghi số cho Flash-Lite ở gói miễn phí (xem AI Studio).
  - function-calling: "The model doesn't execute the function itself. Extract the name and args and execute in your application."
  - text-generation: streaming, REST ?alt=sse.
  - libraries: @google/genai (JS/TS).
  - models: không có danh sách ngôn ngữ cho mô hình văn bản.
- OpenAI (platform.openai.com 301 sang developers.openai.com/api/docs/*):
  - pricing: không có lượt dùng miễn phí cho API; rẻ nhất bảng Standard: gpt-6-luna $0.10 / $0.50.
  - rate-limits: bậc Free "User must be in an allowed geography", $100/tháng; Build = $5 credit; giới hạn theo mô hình chỉ ghi cho Build/Launch/Grow.
  - function-calling (tool calling); streaming SSE stream=true; SDK npm "openai".
  - help.openai.com/en/articles/6742369: "Our models are optimized for English, but they're trained on multilingual data..." Không nêu tiếng Việt.
- Claude (platform.claude.com/docs):
  - models/haiku-5-5/overview: $0.10 / $0.50 per MTok (prompt <=100k tokens); latency Fastest.
  - api/rate-limits: bậc Start/Build/Scale/Custom, trần chi tiêu tháng $500/$1,000/$200,000; tổ chức mới có thể ở bậc Evaluation; không nêu gói miễn phí.
  - agents-and-tools/tool-use/overview: "Tool use (also called function calling) lets Claude call functions that you define..."; client tools run in your application.
  - build-with-claude/streaming: "stream": true, SSE.
  - cli-sdks-libraries/sdks/typescript: npm install @anthropic-ai/sdk.
  - build-with-claude/multilingual-support: "Claude processes input and generates output in most world languages that use standard Unicode characters."; bảng Global-MMLU không có tiếng Việt.
- Dự án (74acce5): geminiProvider gọi REST bằng fetch, streamGenerateContent?alt=sse; package.json không có SDK của Gemini/OpenAI/Anthropic.
- bench-live.json: 12 lượt; nguồn gemini 10, offline 1 (lượt 2), cache 1 (lượt 6, lặp câu Samsung lượt 3). Lượt 10 (9tr): realme GT 7 Pro từ 11.499.000đ, vượt ngân sách. Lượt 12 (512GB): Gemini báo chưa có giá; bộ luật nêu giá 256GB (Bảng 4.4).
- Phụ lục D: 4 liên kết GitHub ở commit 74acce5 (result-2026-12-11-*.json, evaluateChatbot.mjs, Actions run). Tệp 23/12 chưa commit nên không gắn liên kết.

## Vòng 3 (24/12/2026, nhận xét thứ ba)
- OpenAI pricing (developers.openai.com/api/docs/pricing, đọc 24/12): gpt-6-luna Short context $0.10/$0.50; "use Short for requests with up to 272,000 input tokens, including cached input"; Long context $0.20/$0.75.
- Số điện thoại trong result-2026-12-23-*.json, result-2026-12-11-gemini.json: chỉ 0911111111 (khách demo) và 0999999999 (thử tra đơn sai). Không có số thật. bench-live/offline: không có chuỗi 10 số.
- Dữ liệu gửi Gemini tại 74acce5 (chatService.js, chatTools.js):
  - systemInstruction có "Khách đang đăng nhập với tên ${user.fullName}" (dòng 67).
  - Gửi tối đa 12 tin gần nhất của phiên (HISTORY_LIMIT = 12) + câu hỏi nguyên văn; không có bước che số điện thoại.
  - lookup_order: Gemini nhận mã đơn + số ĐT làm tham số hàm (lấy từ câu khách); kết quả trả Gemini: orderNumber, status, createdAt, total, items (tên x số lượng), shippingProvider, trackingNumber, estimatedDelivery. Không có họ tên, SĐT, địa chỉ người nhận.
  - get_my_orders: như trên + paymentMethod, paymentStatus, thông tin đổi trả; chỉ đơn của tài khoản đang chat (user từ JWT).
  - quote_shipping: gửi phường/xã + tỉnh/thành (lấy từ địa chỉ mặc định nếu khách không nêu).
  - Câu trả lời dùng lookup_order/get_my_orders/quote_shipping không được lưu bộ nhớ đệm (STORABLE_TOOLS chỉ gồm 6 hàm công khai); câu trả lời có tên khách cũng không lưu.
  - Câu hỏi tra đơn trong lần đánh giá 23/12 đều có source gemini.
- Chương 4 (không sửa ở vòng 2): đoạn 919 "Ở năm câu đầu, Gemini xử lý đúng ý khách" (tính cả câu 9tr), "Ở câu cuối, Gemini sai" (không nói bộ luật cũng sai); đoạn 924 "Gemini xử lý tốt hơn bộ luật ở năm câu và sai ở một câu". Tóm tắt, 5.1 ghi 4 lượt.
- Trích dẫn [42] Jest, [43] Vitest chỉ có ở 1.5.3 (đoạn 427). [40] đầu tiên ở 2.4.2, [41] ở 3.6.6 → chuyển [42],[43] sang 3.6.6 sau [41] là đúng thứ tự, không phải đánh số lại, không đụng chương 4.

## Vòng 4 (24/12/2026, nhận xét thứ tư) — đã kiểm lại
- result-2026-12-23-offline.json = bench-standard.json (md5 100a03d7), do benchChat.cjs --standard (tệp chưa có trong git lúc chạy) chạy lúc 08:00 (mtime 08:00:35); benchChat gọi evaluateChatbot.mjs làm tiêu chí. result-2026-12-23-gemini.json do phiên này chạy 08:01–08:06.
- Bằng chứng phiên bản: mtime mọi tệp mã đã sửa >= 08:11 (chỉ là thời điểm sửa cuối) → không chứng minh chắc chắn thư mục làm việc = 74acce5. Không có nhật ký của phiên sửa mã trước 09:39 (transcript 51418010 bắt đầu 02:39Z = 09:39).
- Câu 18 "Có Nokia không?": bộ luật từ chối như câu ngoài phạm vi ở cả 11/12 và 23/12; lượt bật Gemini 23/12 cũng vậy (Gemini lỗi 503 → dự phòng). Tiêu chí 74acce5 chỉ cấm giá Nokia → đạt. 11/12 Gemini trả lời đúng ("không kinh doanh Nokia").
- Câu 30 "Ship về địa chỉ của mình": cửa hàng và địa chỉ mặc định của khách mẫu cùng Phường Sài Gòn (seed) → đúng là miễn phí, 1 ngày. Bộ luật 23/12 báo 40.000đ, 3-4 ngày; lượt Gemini (vài phút sau) và 11/12 báo miễn phí. Tiêu chí: quote_shipping + /miễn phí/ → đạt vì câu điều kiện "Đơn từ 10.000.000đ được miễn phí". shippingService: không tìm được tọa độ → tính phí thường 40.000đ. Nhật ký không ghi khoảng cách → chưa xác định chắc nguyên nhân.
- Câu 14, 16 (bộ luật 23/12): thêm nút "Gửi yêu cầu đặt hàng" cho "Điện thoại thich nen", "Điện thoại Apple bao" (tên máy tách sai). Tiêu chí chỉ cần có sản phẩm / giá 30.990.000 → đạt.
- Bản sau sửa: bench-standard-1797988959088.json 08:22 (mã chưa commit) Nokia → "chưa có máy Nokia"; câu 30 miễn phí (tọa độ mẫu cố định).
- CI 81fe5af: run 51395520735 success. Cây làm việc hiện có sửa chưa commit của phiên khác (đợt 4).
