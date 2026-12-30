// What the chatbot knows about the store besides products, prices and orders. Every statement comes from a page of the
// website or from the rule the server applies; the source is written above each article. When a page or a rule changes,
// change the article too and run `npm run sync:knowledge`.
module.exports = [
  // PolicyPage "warranty"; warranty length and condition: "Bảo hành" and description of every product on sale.
  {
    _id: 'kb-warranty',
    title: 'Chính sách bảo hành',
    category: 'warranty',
    keywords: ['bảo hành', 'bao hanh', 'lỗi', 'hỏng', 'sửa chữa', 'warranty'],
    content: 'Điện thoại và phụ kiện đang bán được bảo hành 12 tháng; thời hạn của từng sản phẩm ghi trên trang sản phẩm. '
      + 'Trong 30 ngày đầu, máy lỗi phần cứng do nhà sản xuất được đổi máy mới cùng model. '
      + 'Không bảo hành khi máy rơi vỡ, vào nước, can thiệp phần mềm trái phép. '
      + 'Cách yêu cầu: chuẩn bị mã đơn hàng, mô tả lỗi và hình ảnh nếu có, rồi liên hệ hotline, email hoặc mang sản phẩm đến cửa hàng. '
      + 'Cửa hàng kiểm tra tình trạng thực tế trước khi sửa chữa, đổi sản phẩm hoặc chuyển trung tâm bảo hành của hãng.',
  },
  // Descriptions of the products on sale.
  {
    _id: 'kb-authentic',
    title: 'Tình trạng và nguồn gốc sản phẩm',
    category: 'faq',
    keywords: ['nguyên seal', 'nguyen seal', 'chính hãng', 'chinh hang', 'hàng mới', 'máy mới', 'hàng dựng', 'hàng giả', 'nguyên hộp', 'máy cũ', 'like new', 'xách tay'],
    content: 'Điện thoại đang bán là hàng chính hãng, mới, nguyên seal, bảo hành 12 tháng. '
      + 'Phụ kiện đang bán là hàng chính hãng, mới, nguyên hộp, bảo hành 12 tháng. Website đang chỉ có hàng mới, không có máy cũ.',
  },
  // PolicyPage "returns"; days and fee: utils/returnPolicy.js; steps: returnService.
  {
    _id: 'kb-return',
    title: 'Chính sách đổi trả',
    category: 'return',
    keywords: ['đổi trả', 'doi tra', 'trả lại', 'tra lai', 'không ưng', 'hoàn tiền', 'hoan tien', 'trả hàng', 'đổi máy'],
    content: 'Đổi máy mới cùng model, cùng phiên bản, không mất phí trong 30 ngày từ khi nhận hàng nếu máy lỗi phần cứng do nhà sản xuất hoặc giao nhầm. '
      + 'Trả hàng trong 7 ngày từ khi nhận nếu máy còn nguyên hộp, đủ phụ kiện, phí 10% giá trị sản phẩm trả. '
      + 'Máy không được rơi vỡ, vào nước hay can thiệp phần mềm trái phép. '
      + 'Tiền hoàn chuyển vào tài khoản ngân hàng bạn khai báo, thường 3-5 ngày làm việc sau khi cửa hàng nhận máy. '
      + 'Gửi yêu cầu trên website tại Tài khoản > Đơn hàng của tôi > Đổi trả (đơn đã giao), theo dõi ở tab Đổi trả.',
  },
  // shippingService (what the checkout charges), PolicyPage "shipping".
  {
    _id: 'kb-shipping',
    title: 'Giao hàng và phí vận chuyển',
    category: 'shipping',
    keywords: ['giao hàng', 'giao hang', 'ship', 'vận chuyển', 'van chuyen', 'phí ship', 'bao lâu', 'toàn quốc'],
    content: 'Giao hàng toàn quốc. Đơn từ 10.000.000đ được miễn phí giao hàng. '
      + 'Đơn dưới mức đó: miễn phí trong bán kính 5 km quanh cửa hàng, nhận trong khoảng 1 ngày; ngoài bán kính phí đồng giá 40.000đ, 3-4 ngày. '
      + 'Phí chính xác hiện ở bước thanh toán trước khi bạn xác nhận đơn. '
      + 'Khi nhận hàng, bạn kiểm tra tình trạng kiện hàng và thông tin người nhận trước khi ký nhận.',
  },
  // PolicyPage "payment"; Order.paymentMethod accepts only cod and bank.
  {
    _id: 'kb-payment',
    title: 'Phương thức thanh toán',
    category: 'payment',
    keywords: ['thanh toán', 'thanh toan', 'chuyển khoản', 'chuyen khoan', 'cod', 'vietqr', 'sepay', 'qr', 'momo', 'vnpay', 'tiền mặt', 'thẻ'],
    content: 'Có hai cách: thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng qua mã VietQR với nội dung là mã đơn hàng. '
      + 'Hệ thống tự động xác nhận khi nhận đủ tiền. Đơn chuyển khoản cần thanh toán trong 15 phút kể từ khi đặt; quá hạn thì đơn tự hủy, '
      + 'tiền chuyển sau khi đơn đã hủy sẽ được hoàn lại. Chuyển sai nội dung hoặc thiếu tiền thì nhân viên đối soát. '
      + 'Cửa hàng không nhận thanh toán qua ví MoMo, cổng VNPay hay thẻ trên website.',
  },
  // PolicyPage "payment" (Tư vấn trả góp), installment form.
  {
    _id: 'kb-installment',
    title: 'Mua trả góp',
    category: 'installment',
    keywords: ['trả góp', 'tra gop', 'góp', '0%', 'lãi suất', 'tư vấn trả góp', 'trả trước'],
    content: 'Cửa hàng chưa bán trả góp trực tiếp trên website, nhưng nhận đăng ký tư vấn trả góp cho điện thoại: '
      + 'trên trang sản phẩm bấm "Đăng ký tư vấn trả góp", chọn mức trả trước (0-50%) và kỳ hạn (6, 9, 12, 18 hoặc 24 tháng), '
      + 'để lại họ tên và số điện thoại; nhân viên gọi lại báo gói thực tế của công ty tài chính. '
      + 'Số tiền mỗi tháng hiện trên web chỉ là giá chia đều theo kỳ hạn, chưa gồm lãi và phí. '
      + 'Cửa hàng không có chương trình trả góp 0%. Website không thu CCCD hay giấy tờ cá nhân.',
  },
  // Contact page: "PhoneShopAI có hỗ trợ thu cũ đổi mới?".
  {
    _id: 'kb-trade-in',
    title: 'Thu cũ đổi mới',
    category: 'faq',
    keywords: ['thu cũ', 'thu cu', 'đổi cũ lấy mới', 'lên đời', 'trade in', 'bán máy cũ', 'định giá'],
    content: 'Cửa hàng có hỗ trợ thu cũ đổi mới. Bạn mang thiết bị đến cửa hàng để được kiểm tra và định giá trực tiếp. '
      + 'Giá thu chỉ có sau khi cửa hàng kiểm tra máy nên mình chưa báo trước được.',
  },
  // Same text as before: special order pages and specialOrderService.
  {
    _id: 'kb-special-order',
    title: 'Đặt hàng theo yêu cầu',
    category: 'faq',
    keywords: ['đặt hàng theo yêu cầu', 'đặt trước', 'đặt cọc', 'tiền cọc', 'hoàn cọc', 'nhập máy', 'order máy', 'máy không có'],
    content: 'Máy cửa hàng chưa bán có thể đặt theo yêu cầu: khi trợ lý AI báo cửa hàng chưa có máy bạn hỏi, bấm nút "Gửi yêu cầu đặt hàng" '
      + '(cần đăng nhập), nhập tên máy, phiên bản/màu và địa chỉ nhận. Cửa hàng báo giá kèm phí giao hàng (tính như đơn thường) '
      + 'và tiền cọc 30% giá máy; báo giá có hiệu lực 3 ngày, quá hạn chưa cọc thì yêu cầu tự hủy. Bạn chuyển khoản cọc theo mã QR '
      + '(nội dung là mã yêu cầu bắt đầu bằng YC), hệ thống tự xác nhận. Cửa hàng đặt máy với nhà cung cấp, máy về thì giao tận nơi '
      + 'và bạn trả phần còn lại khi nhận hàng. Cửa hàng không nhập được máy hoặc bạn hủy trước khi cửa hàng đặt máy thì được hoàn 100% '
      + 'tiền cọc (nhập tài khoản nhận tiền trên web); hủy sau khi cửa hàng đã đặt máy hoặc không nhận máy thì không được hoàn cọc. '
      + 'Theo dõi tại Tài khoản > Đặt hàng theo yêu cầu.',
  },
  // Contact page (hours, hotline hours, "Đón tiếp trực tiếp tại cửa hàng"). The address, the hotline and the email are
  // not repeated here: the chatbot reads them from the store settings, as the website does.
  {
    _id: 'kb-store',
    title: 'Thông tin cửa hàng',
    category: 'store',
    keywords: ['địa chỉ', 'dia chi', 'hotline', 'giờ mở cửa', 'mo cua', 'liên hệ', 'cửa hàng', 'email'],
    content: 'Cửa hàng mở cửa 8:00-21:30 từ Thứ Hai đến Chủ Nhật và đón tiếp trực tiếp tại cửa hàng. '
      + 'Hotline nhận cuộc gọi 8:00-22:00 mỗi ngày, email được phản hồi trong 24 giờ. '
      + 'Bạn cũng có thể gửi yêu cầu ở trang Liên hệ.',
  },
  // Cart, Checkout; POST /api/orders requires login; one voucherCode per order.
  {
    _id: 'kb-order-guide',
    title: 'Cách đặt hàng trên website',
    category: 'faq',
    keywords: ['cách đặt hàng', 'cach dat hang', 'đặt hàng thế nào', 'cách mua', 'mua hàng', 'giỏ hàng', 'thêm vào giỏ', 'đặt mua', 'mua online'],
    content: 'Mở trang sản phẩm, chọn phiên bản (dung lượng, màu) rồi thêm vào giỏ hàng. Vào Giỏ hàng, bấm thanh toán, '
      + 'nhập người nhận và địa chỉ, nhập mã giảm giá nếu có (mỗi đơn một mã), chọn COD hoặc chuyển khoản VietQR rồi xác nhận. '
      + 'Bạn xem hàng không cần tài khoản, nhưng cần đăng ký và đăng nhập để đặt hàng.',
  },
  // OrderLookup, Account; orderService.cancelOrderInSession.
  {
    _id: 'kb-order-tracking',
    title: 'Theo dõi và hủy đơn hàng',
    category: 'faq',
    keywords: ['theo dõi đơn', 'theo doi don', 'tra cứu đơn', 'mã vận đơn', 'hủy đơn', 'huy don', 'trạng thái đơn'],
    content: 'Xem đơn tại Tài khoản > Đơn hàng của tôi, hoặc trang Tra cứu đơn với mã đơn và số điện thoại đã dùng khi đặt. '
      + 'Mã vận đơn, đơn vị vận chuyển và ngày giao dự kiến hiện ở đó khi nhân viên cập nhật. '
      + 'Bạn tự hủy được đơn khi đơn còn ở trạng thái Chờ xác nhận và chưa thanh toán; đơn đã xác nhận hoặc đã thanh toán thì liên hệ hotline.',
  },
  // Register, Login, ForgotPassword; authValidators, authService (OTP 10 minutes, one use).
  {
    _id: 'kb-account',
    title: 'Tài khoản, đăng ký và đăng nhập',
    category: 'faq',
    keywords: ['đăng ký', 'dang ky', 'đăng nhập', 'dang nhap', 'tài khoản', 'tai khoan', 'quên mật khẩu', 'đổi mật khẩu', 'google', 'facebook'],
    content: 'Đăng ký bằng họ tên, số điện thoại và mật khẩu từ 6 ký tự, hoặc đăng nhập nhanh bằng Google/Facebook. '
      + 'Quên mật khẩu: bấm Quên mật khẩu ở trang Đăng nhập, nhập số điện thoại, nhận mã OTP qua SMS (hiệu lực 10 phút, dùng một lần) rồi đặt mật khẩu mới. '
      + 'Đổi mật khẩu tại trang Tài khoản; tài khoản Google/Facebook không dùng mật khẩu của website. Số điện thoại đăng nhập không đổi được. '
      + 'Trong Tài khoản còn có địa chỉ, voucher của bạn, thông báo, đơn hàng, đổi trả và đặt hàng theo yêu cầu.',
  },
  // reviewService, ProductCompare, Favorites, stockAlertService.
  {
    _id: 'kb-web-features',
    title: 'Tiện ích trên website',
    category: 'faq',
    keywords: ['đánh giá sản phẩm', 'viết đánh giá', 'yêu thích', 'yeu thich', 'trang so sánh', 'báo khi có hàng', 'bao khi co hang', 'hết hàng', 'thông báo có hàng'],
    content: 'Sản phẩm hết hàng: bấm nhận thông báo khi có hàng ở trang sản phẩm (khách chưa đăng nhập thì để lại email). '
      + 'Đánh giá: cần đăng nhập, mỗi mặt hàng đánh giá một lần, đánh giá hiện sau khi cửa hàng duyệt. '
      + 'Website còn có danh sách Yêu thích và trang So sánh điện thoại.',
  },
  // PolicyPage "privacy".
  {
    _id: 'kb-privacy',
    title: 'Chính sách quyền riêng tư',
    category: 'faq',
    keywords: ['quyền riêng tư', 'quyen rieng tu', 'dữ liệu cá nhân', 'du lieu ca nhan', 'bảo mật thông tin', 'bao mat thong tin', 'thu thập dữ liệu'],
    content: 'Website lưu họ tên, số điện thoại, mật khẩu dạng mã hóa; với Google/Facebook là họ tên, email, ảnh đại diện; '
      + 'khi đặt hàng thêm địa chỉ nhận và nội dung đơn; khi trò chuyện thì lưu tin nhắn. Dữ liệu dùng để xử lý tài khoản, đơn hàng, thanh toán và trả lời bạn. '
      + 'Cửa hàng không bán dữ liệu cá nhân. Câu hỏi gửi trợ lý AI được chuyển tới Google Gemini để soạn câu trả lời. '
      + 'Bạn xem và sửa thông tin trong trang Tài khoản. Xem đầy đủ ở trang Chính sách quyền riêng tư.',
  },
  // PolicyPage "data-deletion".
  {
    _id: 'kb-data-deletion',
    title: 'Xóa tài khoản và dữ liệu cá nhân',
    category: 'faq',
    keywords: ['xóa tài khoản', 'xoa tai khoan', 'xóa dữ liệu', 'xoa du lieu', 'gỡ quyền'],
    content: 'Gửi yêu cầu qua trang Liên hệ hoặc email/hotline của cửa hàng với tiêu đề "Yêu cầu xóa dữ liệu", ghi rõ số điện thoại hoặc email của tài khoản '
      + 'và cách bạn đăng nhập. Sau khi xác minh, cửa hàng xóa tài khoản, thông tin cá nhân, địa chỉ, danh sách yêu thích và lịch sử trò chuyện trong vòng 30 ngày. '
      + 'Đơn hàng đã phát sinh chỉ được giữ ở dạng ẩn danh khi pháp luật yêu cầu lưu chứng từ.',
  },
];
