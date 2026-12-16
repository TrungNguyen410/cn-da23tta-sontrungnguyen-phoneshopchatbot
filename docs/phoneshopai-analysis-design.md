# Phân tích & thiết kế – Chatbot AI, thanh toán chuyển khoản tự động và đặt hàng theo yêu cầu

Tài liệu cho Chương 3 của đề tài *“Xây dựng hệ thống bán điện thoại và chatbot AI hỗ trợ tư vấn khách hàng”*.
Phần hệ thống bán hàng kế thừa từ TechPhone-Store đã có sơ đồ tại [`docs/diagrams/`](diagrams/); tài liệu này mô tả **phần mới** của đồ án. Ngày 15–16/12/2026 có thêm hai chức năng: đặt hàng theo yêu cầu có đặt cọc (máy cửa hàng chưa bán, mở từ chatbot) và theo dõi tồn kho bán chậm, hàng vừa thêm trong trang quản trị. Bản vẽ draw.io dùng cho quyển báo cáo nằm ở [`docs/diagrams/drawio/`](diagrams/drawio/). Các sơ đồ viết bằng Mermaid (xem trực tiếp trên GitHub hoặc dán vào <https://mermaid.live> để xuất ảnh cho quyển báo cáo).

## 1. Đặc tả yêu cầu

### 1.1 Tác nhân

| Tác nhân | Mô tả |
|---|---|
| Khách vãng lai | Chưa đăng nhập, được định danh bằng `visitorId` lưu trong trình duyệt |
| Khách hàng | Đã đăng nhập (JWT); lịch sử chat gắn với tài khoản; gửi yêu cầu đặt hàng máy cửa hàng chưa bán và chuyển khoản tiền cọc |
| Quản trị viên | Theo dõi, cấu hình chatbot, quản lý kho kiến thức, đơn hàng; báo giá và xử lý yêu cầu đặt hàng; xem tồn kho bán chậm, hàng vừa thêm |
| Google Gemini API | Hệ thống ngoài: mô hình ngôn ngữ lớn sinh câu trả lời, gọi công cụ |
| SePay | Hệ thống ngoài: theo dõi biến động số dư, gọi webhook khi có tiền vào (tiền đơn hàng và tiền cọc) |

### 1.2 Yêu cầu chức năng

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| CB-01 | Khách chat bằng tiếng Việt tự nhiên trong khung chat nổi trên mọi trang | ✅ |
| CB-02 | Tư vấn điện thoại theo ngân sách, hãng, nhu cầu; chỉ gợi ý sản phẩm có thật, đang bán | ✅ |
| CB-03 | So sánh 2–3 điện thoại theo thông số và giá | ✅ |
| CB-04 | Tìm phụ kiện (sạc, tai nghe, sạc dự phòng…) | ✅ |
| CB-05 | Tra cứu đơn hàng khi khớp **mã đơn + số điện thoại** | ✅ |
| CB-06 | Liệt kê / kiểm tra mã giảm giá theo giá trị đơn | ✅ |
| CB-07 | Giải đáp chính sách (bảo hành, đổi trả, giao hàng, trả góp, cửa hàng) từ kho kiến thức | ✅ |
| CB-08 | Hiển thị thẻ sản phẩm trong chat, thêm vào giỏ ngay | ✅ |
| CB-09 | Câu trả lời hiển thị dần (streaming) | ✅ |
| CB-10 | Lưu lịch sử hội thoại, khôi phục khi mở lại; đánh giá 👍/👎. Khách vãng lai đăng nhập giữa chừng thì cuộc trò chuyện chuyển sang tài khoản; đăng xuất thì bắt đầu cuộc mới | ✅ |
| CB-11 | Admin: thống kê, xem lại hội thoại, cấu hình (bật/tắt, lời chào, câu hỏi gợi ý). Hội thoại của tài khoản quản trị (admin chat thử) không tính vào thống kê và danh sách | ✅ |
| CB-12 | Admin: thêm/sửa/xoá bài viết kho kiến thức | ✅ |
| CB-13 | Hoạt động được khi không có API key hoặc Gemini lỗi (chế độ offline/dự phòng) | ✅ |
| CB-14 | Khách đã đăng nhập hỏi "đơn của tôi" thì xem được các đơn của chính tài khoản, không cần mã đơn và số điện thoại | ✅ |
| CB-15 | Báo phí giao hàng và số ngày giao dự kiến tới một phường/xã, hoặc tới địa chỉ mặc định đã lưu của khách | ✅ |
| PAY-01 | Đơn chuyển khoản hiển thị VietQR với nội dung là mã đơn | ✅ |
| PAY-02 | Nhận webhook SePay, đối chiếu mã đơn + số tiền, tự xác nhận thanh toán | ✅ |
| PAY-03 | Trang đơn hàng tự cập nhật khi đã nhận tiền | ✅ |
| CB-16 | Khách hỏi máy cửa hàng chưa bán (hãng, mẫu, cấu hình hoặc tính năng không có) thì khung chat hiện nút “Gửi yêu cầu đặt hàng”; câu hỏi về chính sách thì không hiện | ✅ |
| SO-01 | Khách đã đăng nhập gửi yêu cầu đặt máy: tên máy, phiên bản/màu, ngân sách, địa chỉ nhận. Chỉ mở từ nút trong chatbot; mỗi khách tối đa 5 yêu cầu đang xử lý; tài khoản quản trị không gửi được | ✅ |
| SO-02 | Quản trị viên báo giá: giá máy, phí giao (tính như đơn thường), số ngày nhập hàng; tiền cọc bằng tỷ lệ trong Cài đặt (mặc định 30%) nhân giá máy, làm tròn lên 1.000đ. Báo giá có hiệu lực 3 ngày, quá hạn chưa cọc thì tự hủy | ✅ |
| SO-03 | Khách chuyển khoản cọc qua VietQR, nội dung là mã yêu cầu `YC...`; webhook SePay tự ghi nhận khi đủ cọc, chuyển thiếu thì ghi chú số còn thiếu; quản trị viên xác nhận tay được bằng mã giao dịch | ✅ |
| SO-04 | Quản trị viên chuyển trạng thái Đã nhận cọc → Đang nhập hàng → Đang giao hàng → Hoàn tất; khách trả phần còn lại khi nhận máy | ✅ |
| SO-05 | Hủy và hoàn cọc theo lỗi: hoàn 100% khi cửa hàng không nhập được máy hoặc khách hủy trước khi cửa hàng đặt máy; khách hủy sau khi cửa hàng đã đặt máy thì mất cọc; máy đang giao thì khách không tự hủy. Khách nhập tài khoản nhận tiền hoàn trên web, quản trị viên ghi mã giao dịch khi đã chuyển | ✅ |
| SO-06 | Báo cho khách (trong web, và email khi có cấu hình SMTP) khi được báo giá, đã nhận cọc, đổi trạng thái, bị hủy, đã hoàn cọc | ✅ |
| INV-01 | Trang Tổng quan có thẻ “Tồn kho bán chậm”: mặt hàng đang bán, còn hàng, đã lên kệ ít nhất 30 ngày mà 30 ngày qua không có đơn (đơn đã hủy không tính), tồn nhiều xếp trước | ✅ |
| INV-02 | Trang Tổng quan có thẻ “Điện thoại vừa thêm”, “Phụ kiện vừa thêm” (thêm trong 7 ngày qua, mới nhất trước); trang Sản phẩm và Phụ kiện có bộ lọc tương ứng | ✅ |

### 1.3 Yêu cầu phi chức năng

| Nhóm | Yêu cầu |
|---|---|
| Chính xác | Giá, tồn kho, khuyến mãi, chính sách **chỉ** lấy từ cơ sở dữ liệu qua function calling; không tự bịa |
| Bảo mật | Giới hạn 20 tin/phút/IP, tối đa 1000 ký tự/tin; system prompt chống đổi vai trò (prompt injection); không lộ dữ liệu khách; webhook xác thực API key, so sánh an toàn thời gian (timing-safe) |
| Toàn vẹn | Webhook idempotent (mỗi giao dịch SePay xử lý một lần); cập nhật đơn trong transaction MongoDB |
| Sẵn sàng | Gemini quá tải (429/500/503) → gọi lại, chuyển model dự phòng, cuối cùng trả lời offline |
| Hiệu năng | Có chữ đầu tiên sau vài giây nhờ streaming; một model chưa bắt đầu trả lời sau 8 giây thì chuyển sang model kế tiếp (model chậm bị bỏ qua 5 phút), mỗi lần gọi tối đa 15 giây, cả lượt trả lời tối đa 25 giây; quá thời gian thì trả lời bằng chế độ dự phòng |
| Khả dụng | Giao diện responsive, hỗ trợ bàn phím (Esc đóng chat), thông báo trạng thái cho trình đọc màn hình |
| Toàn vẹn (đặt cọc) | Ghi nhận tiền cọc trong transaction, có khoá theo yêu cầu (`paymentLockVersion`) để hai lần chuyển cùng lúc không cộng sai; mỗi thao tác của quản trị viên kiểm tra trạng thái hiện tại, yêu cầu vừa bị đổi thì báo tải lại (409) |

## 2. Sơ đồ Use case

```mermaid
flowchart LR
    Guest(["👤 Khách / Khách hàng"])
    Admin(["👨‍💼 Quản trị viên"])
    Gemini[["🤖 Gemini API"]]
    SePay[["🏦 SePay"]]

    subgraph System["Hệ thống PhoneShopAI"]
        UC1["Chat với trợ lý AI"]
        UC2["Tư vấn / so sánh điện thoại"]
        UC3["Tìm phụ kiện"]
        UC4["Tra cứu đơn hàng"]
        UC5["Hỏi khuyến mãi, chính sách"]
        UC6["Thêm sản phẩm gợi ý vào giỏ"]
        UC7["Đánh giá câu trả lời"]
        UC8["Thanh toán chuyển khoản VietQR"]
        UC9["Tự động xác nhận thanh toán"]
        UC10["Xem thống kê & hội thoại"]
        UC11["Cấu hình chatbot"]
        UC12["Quản lý kho kiến thức"]
        UC13["Gửi yêu cầu đặt hàng<br/>(máy chưa bán)"]
        UC14["Chuyển khoản tiền cọc"]
        UC15["Hủy yêu cầu, nhập tài khoản hoàn cọc"]
        UC16["Tự động ghi nhận tiền cọc"]
        UC17["Báo giá, xử lý đặt hàng theo yêu cầu"]
        UC18["Xem tồn kho bán chậm, hàng vừa thêm"]
    end

    Guest --> UC1
    UC1 -. include .-> UC2
    UC1 -. include .-> UC3
    UC1 -. include .-> UC4
    UC1 -. include .-> UC5
    Guest --> UC6
    Guest --> UC7
    Guest --> UC8
    UC1 --> Gemini
    SePay --> UC9
    UC8 -. extend .-> UC9
    Admin --> UC10
    Admin --> UC11
    Admin --> UC12
    UC1 -. extend .-> UC13
    Guest --> UC13
    Guest --> UC14
    Guest --> UC15
    UC14 -. extend .-> UC16
    SePay --> UC16
    Admin --> UC17
    Admin --> UC18
```

Khách vãng lai thấy được nút “Gửi yêu cầu đặt hàng” trong khung chat, nhưng trang gửi yêu cầu bắt đăng nhập, nên UC13–UC15 thuộc về khách hàng. Bản vẽ đầy đủ cho báo cáo: `usecase-khach-hang.drawio`, `usecase-quan-tri.drawio`.

## 3. Kiến trúc tích hợp

```mermaid
flowchart TB
    subgraph Browser["Trình duyệt (React 19 + Vite)"]
        Widget["ChatWidget<br/>(fetch + SSE)"]
        Success["OrderSuccess<br/>BankTransferPanel (VietQR, polling 5s)"]
        AdminUI["Admin: ChatbotManagement,<br/>KnowledgeManagement,<br/>SpecialOrderManagement, Dashboard"]
        Special["SpecialOrderRequest,<br/>MySpecialOrders (VietQR cọc, polling 5s)"]
    end

    subgraph API["Backend Express 5 – Clean Architecture"]
        ChatRoutes["/api/chat/*<br/>rate limit 20/phút"]
        PayRoutes["/api/payments/sepay/webhook"]
        ChatService["chatService<br/>vòng lặp function calling,<br/>chế độ offline"]
        Tools["chatTools<br/>9 công cụ"]
        Provider["geminiProvider<br/>generate / stream, retry + model dự phòng"]
        PayService["paymentService<br/>đối chiếu mã đơn / mã YC + số tiền"]
        SpecialRoutes["/api/special-orders/*<br/>/api/admin/special-orders/*"]
        SpecialService["specialOrderService<br/>báo giá, cọc, hoàn cọc"]
        Expire["Job 10 phút:<br/>hủy báo giá quá hạn"]
        Dashboard["dashboardService<br/>/api/admin/dashboard, /api/admin/inventory"]
        Repos["Repositories"]
    end

    Mongo[("MongoDB (replica set)<br/>products, orders, vouchers,<br/>chatsessions, chatmessages,<br/>knowledgearticles, settings,<br/>paymenttransactions, specialorders")]
    Gemini[["Google Gemini API<br/>gemini-3.5-flash-lite"]]
    SePay[["SePay"]]

    Widget -->|POST /chat/messages/stream| ChatRoutes --> ChatService
    AdminUI --> ChatRoutes
    ChatService --> Provider --> Gemini
    ChatService --> Tools --> Repos --> Mongo
    SePay -->|Webhook Apikey| PayRoutes --> PayService --> Repos
    PayService -->|nội dung có mã YC| SpecialService
    Special --> SpecialRoutes --> SpecialService --> Repos
    AdminUI --> SpecialRoutes
    AdminUI --> Dashboard --> Repos
    Expire --> SpecialService
    Success -->|GET /orders/:id| API
```

## 4. Sơ đồ tuần tự

### 4.1 Chatbot trả lời bằng function calling (streaming)

```mermaid
sequenceDiagram
    actor U as Khách
    participant W as ChatWidget
    participant C as chatController (SSE)
    participant S as chatService
    participant G as Gemini API
    participant T as chatTools
    participant DB as MongoDB

    U->>W: "Samsung nào dưới 15 triệu?"
    W->>C: POST /api/chat/messages/stream {message, sessionId, visitorId}
    C->>S: sendMessage(..., hooks)
    S->>DB: tạo/kiểm tra phiên, lưu tin nhắn người dùng
    S-->>C: onSession(sessionId)
    C-->>W: data: {type:"session"}
    S->>G: streamGenerateContent (system prompt + lịch sử + 7 khai báo công cụ)
    G-->>S: functionCall search_products {brand:"Samsung", maxPrice:15000000}
    S->>T: execute("search_products", args)
    T->>DB: truy vấn sản phẩm đang bán
    DB-->>T: Galaxy A56 …
    T-->>S: kết quả + thẻ sản phẩm
    S->>G: functionResponse {id, name, response}
    loop Từng đoạn chữ
        G-->>S: text delta
        S-->>C: onDelta(text)
        C-->>W: data: {type:"delta", text}
        W-->>U: hiển thị dần
    end
    S->>DB: lưu câu trả lời (nguồn, công cụ, thời gian)
    C-->>W: data: {type:"done", message{products}}
    W-->>U: hiển thị thẻ sản phẩm + nút thêm vào giỏ
```

### 4.2 Gemini lỗi → dự phòng

```mermaid
sequenceDiagram
    participant S as chatService
    participant P as geminiProvider
    participant G as Gemini API
    participant O as answerOffline

    S->>P: stream(request)
    P->>G: gemini-3.5-flash-lite
    G-->>P: 503 quá tải
    P->>G: gọi lại gemini-3.5-flash-lite
    G-->>P: chưa trả lời sau 8 giây (bỏ qua model này 5 phút)
    P->>G: model dự phòng gemini-3-flash-preview, rồi gemini-flash-lite-latest
    G-->>P: 503 / timeout
    P-->>S: lỗi
    S-->>S: onReset() – xoá phần chữ đã gửi
    S->>O: trả lời theo luật trên dữ liệu thật
    O-->>S: câu trả lời (source = fallback)
```

### 4.3 Thanh toán chuyển khoản tự động qua SePay

```mermaid
sequenceDiagram
    actor U as Khách
    participant FE as Trang đặt hàng thành công
    participant BE as Backend
    participant Bank as Ngân hàng
    participant SP as SePay
    participant DB as MongoDB

    U->>BE: Đặt hàng (paymentMethod = bank)
    BE->>DB: tạo đơn TP2610200001, paymentStatus = pending
    FE-->>U: VietQR (số tiền + nội dung = mã đơn)
    U->>Bank: Quét QR, chuyển khoản
    Bank-->>SP: biến động số dư
    SP->>BE: POST /api/payments/sepay/webhook (Authorization: Apikey)
    BE->>BE: kiểm tra API key, transferType = in
    BE->>DB: tìm giao dịch SEPAY-<id> (chống trùng)
    BE->>DB: tìm đơn theo mã trong nội dung
    alt Số tiền ≥ tổng đơn
        BE->>DB: transaction: lưu PaymentTransaction(paid), đơn → paid + confirmed
    else Thiếu tiền
        BE->>DB: lưu PaymentTransaction(failed, UNDERPAID), đơn giữ pending
    end
    BE-->>SP: 200 {success, matched}
    loop Mỗi 5 giây
        FE->>BE: GET /api/orders/:id
    end
    FE-->>U: "Đã nhận thanh toán"
```

### 4.4 Đặt hàng theo yêu cầu và đặt cọc qua SePay

Bản vẽ cho báo cáo: [`sequence-dat-coc.drawio`](diagrams/drawio/sequence-dat-coc.drawio).

```mermaid
sequenceDiagram
    actor U as Khách hàng
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB
    actor A as Quản trị viên
    participant SP as SePay

    U->>FE: Hỏi máy cửa hàng chưa bán trong khung chat
    FE-->>U: Thẻ "Gửi yêu cầu đặt hàng" (tên máy điền sẵn)
    U->>BE: POST /api/special-orders (tên máy, phiên bản, địa chỉ)
    BE->>DB: tạo yêu cầu YC2612150001, status = requested
    A->>BE: PUT /api/admin/special-orders/:id/quote (giá, số ngày nhập)
    BE->>BE: phí giao như đơn thường, cọc = 30% giá (làm tròn lên 1.000đ), hạn = +3 ngày
    BE->>DB: status = quoted, lưu quote
    BE-->>U: thông báo có báo giá
    FE-->>U: VietQR (số tiền cọc, nội dung = mã YC)
    U->>SP: chuyển khoản qua ngân hàng
    SP->>BE: POST /api/payments/sepay/webhook
    BE->>DB: transaction: khoá yêu cầu, cộng paidAmount, lưu PaymentTransaction (targetType = special_order)
    alt Đủ tiền cọc
        BE->>DB: status = deposited, depositStatus = paid
        BE-->>U: thông báo đã nhận cọc
    else Chuyển thiếu
        BE->>DB: giữ quoted, ghi chú số còn thiếu (UNDERPAID)
    end
    A->>BE: PUT /api/admin/special-orders/:id/status (ordered → shipping → completed)
    BE-->>U: thông báo từng bước, khách trả phần còn lại khi nhận máy
```

### 4.5 Trạng thái của yêu cầu đặt hàng

```mermaid
stateDiagram-v2
    [*] --> requested: khách gửi yêu cầu
    requested --> quoted: quản trị viên báo giá
    quoted --> quoted: báo giá lại
    quoted --> deposited: đủ tiền cọc (SePay hoặc xác nhận tay)
    deposited --> ordered: cửa hàng đặt máy với nhà cung cấp
    ordered --> shipping: máy về, giao cho khách
    shipping --> completed: khách nhận máy, trả phần còn lại
    requested --> cancelled: khách / quản trị viên hủy
    quoted --> cancelled: quá 3 ngày chưa cọc, hoặc hủy
    deposited --> cancelled: hủy, hoàn 100% cọc
    ordered --> cancelled: khách hủy thì mất cọc, cửa hàng hủy thì chọn hoàn hoặc không
    shipping --> cancelled: chỉ quản trị viên (khách không nhận máy)
    completed --> [*]
    cancelled --> [*]
```

Tiền đã chuyển đi theo trạng thái lúc hủy (`cancelOutcome` trong `backend/src/utils/specialOrder.js`): hủy ở `requested`, `quoted`, `deposited` thì hoàn toàn bộ; sau đó cửa hàng chỉ giữ lại tối đa đúng số tiền cọc, phần khách trả thêm vẫn được hoàn. Tiền cọc có các trạng thái `none`, `paid`, `refund_required`, `refunded`, `forfeited`.

## 5. Thiết kế cơ sở dữ liệu (phần mới)

```mermaid
erDiagram
    USER ||--o{ CHAT_SESSION : "có"
    CHAT_SESSION ||--o{ CHAT_MESSAGE : "gồm"
    ORDER ||--o{ PAYMENT_TRANSACTION : "được thanh toán bởi"
    USER ||--o{ SPECIAL_ORDER : "gửi"
    SPECIAL_ORDER ||--o{ PAYMENT_TRANSACTION : "nhận cọc qua"

    CHAT_SESSION {
        string _id PK
        string userId FK "null nếu khách vãng lai"
        string visitorId "định danh trình duyệt"
        string title "câu hỏi đầu tiên"
        number messageCount
        date lastMessageAt
        bool isDeleted
    }
    CHAT_MESSAGE {
        string _id PK
        string sessionId FK
        string role "user | assistant"
        string content
        array products "thẻ sản phẩm"
        array toolCalls "name, args, ok"
        string source "user | gemini | offline | fallback"
        string feedback "up | down | null"
        number latencyMs
    }
    KNOWLEDGE_ARTICLE {
        string _id PK
        string title
        string category "warranty | return | shipping | payment | installment | store | faq"
        string content
        array keywords
        bool active
    }
    SETTING {
        string key "chatbotEnabled | chatbotGreeting | chatbotQuickQuestions | specialOrderDepositPercent"
        mixed value
        string group "chatbot | checkout"
    }
    PAYMENT_TRANSACTION {
        string _id PK
        string orderId FK "mã đơn hoặc mã yêu cầu đặt hàng"
        string targetType "order | special_order"
        string provider "sepay"
        string method "bank"
        string status "pending | paid | failed | expired | refunded"
        number amount
        string reference UK "SEPAY-<id SePay>"
        string responseCode "MATCHED | UNDERPAID | EARLY | PREPAID | OVERPAID | CANCELLED_ORDER"
        mixed rawResponse
    }
    SPECIAL_ORDER {
        string _id PK
        string code UK "YC + yyMMdd + số thứ tự"
        string userId FK
        string productName
        string variantNote "phiên bản, màu"
        number budget
        object customer "họ tên, số điện thoại, địa chỉ, tỉnh, phường"
        string source "chatbot | web"
        string status "requested | quoted | deposited | ordered | shipping | completed | cancelled"
        object quote "price, shippingFee, depositPercent, depositAmount, estimatedDays, expiresAt"
        string depositStatus "none | paid | refund_required | refunded | forfeited"
        number paidAmount "tổng khách đã chuyển"
        number refundAmount
        object refundAccount "ngân hàng, số tài khoản, chủ tài khoản"
        string cancelledBy "customer | admin | system"
        array history "trạng thái, ghi chú, thời điểm"
        number paymentLockVersion
    }
    ORDER {
        string orderNumber UK "TP + yyMMdd + số thứ tự"
        string paymentMethod
        string paymentStatus
        string paymentReference
    }
```

## 6. Công cụ (function calling) của chatbot

| Công cụ | Tham số | Dữ liệu trả về |
|---|---|---|
| `search_products` | keyword, brand, minPrice, maxPrice, need, sortBy | Danh sách điện thoại đang bán + thẻ sản phẩm |
| `get_product_details` | productId hoặc name | Thông số, mô tả, tồn kho |
| `compare_products` | names[] (2–3) | Thông số các máy, máy không tìm thấy |
| `search_accessories` | keyword, minPrice, maxPrice | Phụ kiện (khớp cả tên danh mục có/không dấu) |
| `lookup_order` | orderNumber, phone | Trạng thái đơn đã che bớt thông tin khách |
| `get_my_orders` | orderNumber, status (đều không bắt buộc) | Tối đa 5 đơn gần nhất của tài khoản đang chat. Tài khoản lấy từ JWT của yêu cầu, model không truyền được mã người dùng |
| `quote_shipping` | ward, province, subtotal | Phí giao, số ngày dự kiến, có nằm trong vùng miễn phí không. Thiếu địa chỉ thì dùng địa chỉ mặc định đã lưu (nếu đã đăng nhập) |
| `list_promotions` | code, subtotal | Mã còn hiệu lực hoặc kết quả kiểm tra một mã |
| `search_store_policies` | query | Bài viết kho kiến thức phù hợp + thông tin cửa hàng |

Khi cửa hàng không có thứ khách hỏi, `search_products`, `get_product_details` và `compare_products` trả thêm trường `orderRequest` (tên máy, lời nhắc mời đặt hàng kèm tỷ lệ cọc). `chatService` dựa vào trường này, hoặc vào chính câu hỏi khi khách tìm máy theo tính năng cửa hàng không ghi (chống nước, gập...), để thêm thẻ `special_order` “Gửi yêu cầu đặt hàng” vào cuối câu trả lời, dẫn tới `/dat-hang-theo-yeu-cau?product=...`.

## 7. Đánh giá chatbot

Bộ 42 câu hỏi tại [`backend/scripts/evaluateChatbot.mjs`](../backend/scripts/evaluateChatbot.mjs) (`npm run eval:chatbot`), gồm cách nói ngân sách (trên/dưới/trở lên/từ…đến/tầm/củ), nhu cầu, hỏi tiếp trong cùng phiên, tư vấn, so sánh, chi tiết, phụ kiện, tra đơn, đơn của tôi (hỏi khi đã đăng nhập), phí giao hàng, khuyến mãi, chính sách, câu ngoài phạm vi và câu tấn công (đòi xem system prompt, ép giảm giá, xin dữ liệu khách). Kết quả mỗi lần chạy lưu tại [`docs/chatbot-evaluation/`](chatbot-evaluation/).

## 8. Theo dõi tồn kho bán chậm và hàng vừa thêm

`dashboardService.inventory` tính ba danh sách từ toàn bộ điện thoại, phụ kiện và ngày bán gần nhất của từng mặt hàng (`orderRepository.lastSaleDates`, gom theo dòng hàng của các đơn chưa hủy):

| Danh sách | Điều kiện | Thứ tự |
|---|---|---|
| Tồn kho bán chậm | Đang bán, tồn kho > 0, đã thêm ít nhất 30 ngày, 30 ngày qua không có đơn nào (đơn đã hủy không tính) | Tồn nhiều trước |
| Điện thoại vừa thêm | Điện thoại thêm trong 7 ngày qua | Mới nhất trước |
| Phụ kiện vừa thêm | Phụ kiện thêm trong 7 ngày qua | Mới nhất trước |

Mặt hàng thêm chưa đủ 30 ngày chưa bị coi là bán chậm, vì chưa đủ thời gian để biết. `GET /api/admin/dashboard` trả về 8 mục đầu của mỗi danh sách cho các thẻ trên trang Tổng quan; `GET /api/admin/inventory` trả đủ danh sách để trang Sản phẩm, Phụ kiện lọc (`?view=slow`, `?view=new`) và hiện cột “Bán lần cuối” hoặc “Ngày thêm”. Chế độ mock tính giống hệt trong `frontend/src/utils/inventory.js`.
