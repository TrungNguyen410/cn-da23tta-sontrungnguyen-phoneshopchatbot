# Xây dựng hệ thống bán điện thoại và chatbot AI hỗ trợ tư vấn khách hàng

Đồ án chuyên ngành – Khoa Công nghệ Thông tin, Trường Kỹ thuật và Công nghệ (2026).

| | |
|---|---|
| **Sinh viên** | Sơn Trung Nguyên – MSSV 110123031 – Lớp DA23TTA |
| **Email / Điện thoại** | trungnguyen550811@gmail.com / 0918550811 |
| **Giảng viên hướng dẫn** | ThS. Phạm Minh Đương |
| **Thời gian thực hiện** | 19/10/2026 – 31/12/2026 |

## Giới thiệu

Website bán điện thoại và phụ kiện, tích hợp **Chatbot AI** (Google Gemini) tư vấn khách hàng bằng ngôn ngữ tự nhiên: gợi ý máy theo ngân sách và nhu cầu, so sánh sản phẩm, tra cứu đơn hàng, giải đáp khuyến mãi và chính sách cửa hàng. Chatbot luôn lấy dữ liệu thật từ cơ sở dữ liệu qua cơ chế **function calling**, không tự bịa giá hay tồn kho.

> **Nguồn gốc mã nguồn:** phần hệ thống bán hàng (sản phẩm, giỏ hàng, đặt hàng, voucher, đánh giá, quản trị, thống kê) được **kế thừa từ dự án cá nhân [TechPhone-Store](https://github.com/TrungNguyen410/TechPhone-Store)** của sinh viên và được hoàn thiện trong đồ án này. Phần đóng góp mới của đề tài là **Chatbot AI** và **thanh toán chuyển khoản tự động**.

## Chức năng

### Kế thừa & hoàn thiện (hệ thống bán hàng)
- Khách hàng: trang chủ, tìm kiếm/lọc/sắp xếp sản phẩm, chi tiết, so sánh, giỏ hàng, voucher, đặt hàng, tra cứu đơn, đánh giá, tài khoản (đăng ký số điện thoại + mật khẩu, đăng nhập JWT hoặc Google/Facebook qua Firebase, quên mật khẩu bằng OTP).
- Thanh toán: COD và chuyển khoản VietQR, xác nhận tự động qua webhook SePay.
- Quản trị: dashboard doanh thu, sản phẩm, phụ kiện, đơn hàng, khách hàng, đánh giá, banner, voucher, danh mục, thương hiệu, cài đặt.
- Theo dõi kho trên trang Tổng quan: sắp hết hàng (còn từ 10 trở xuống), **tồn kho bán chậm** (đang bán, còn hàng, 30 ngày chưa có đơn; đơn đã hủy không tính), **điện thoại vừa thêm** và **phụ kiện vừa thêm** (7 ngày qua). Trang Sản phẩm và Phụ kiện có bộ lọc tương ứng.

### Mới trong đồ án
- **Chatbot AI tư vấn** (khung chat nổi trên mọi trang):
  - Gemini API + function calling với 9 công cụ: tìm điện thoại, chi tiết sản phẩm, so sánh máy, tìm phụ kiện, tra cứu đơn hàng, đơn hàng của tôi (khi đã đăng nhập), tính phí giao hàng, khuyến mãi, chính sách cửa hàng.
  - Thẻ sản phẩm trong khung chat, thêm vào giỏ ngay; lưu lịch sử hội thoại; đánh giá 👍/👎 từng câu trả lời.
  - **Kho kiến thức** (bảo hành, đổi trả, giao hàng, trả góp…) do admin tự cập nhật – cách “dạy” chatbot mà không cần huấn luyện lại mô hình.
  - Khách hỏi máy cửa hàng chưa bán (hãng, mẫu hoặc tính năng không có) thì khung chat hiện nút **Gửi yêu cầu đặt hàng** (xem *Đặt hàng theo yêu cầu* bên dưới).
  - Chế độ **offline** (trả lời theo luật trên dữ liệu thật) khi chưa có API key hoặc Gemini lỗi. Model nào quá 8 giây chưa trả lời thì chuyển sang model dự phòng.
  - Bảo vệ: giới hạn 20 tin/phút/IP, tối đa 1000 ký tự, system prompt chống prompt injection, khách vãng lai chỉ tra được đơn khi khớp mã đơn + số điện thoại, khách đã đăng nhập xem được đơn của chính mình; hội thoại của tài khoản quản trị không tính vào thống kê.
  - Trang quản trị: thống kê (số phiên, tỉ lệ hài lòng, thời gian phản hồi, công cụ hay dùng), xem lại hội thoại.
- **Thanh toán chuyển khoản tự động** qua webhook **SePay**: đơn hiển thị mã VietQR theo mã đơn; khi tiền về, hệ thống tự đối chiếu mã đơn + số tiền và chuyển đơn sang “Đã thanh toán” (chống xử lý trùng, phát hiện chuyển thiếu, đơn đã hủy → cần hoàn tiền).
- **Đặt hàng theo yêu cầu, có đặt cọc** (máy cửa hàng chưa bán; chỉ mở từ nút trong chatbot, cần đăng nhập):
  - Khách gửi tên máy, phiên bản/màu và địa chỉ nhận → admin báo giá, phí giao tính như đơn thường, tiền cọc mặc định 30% giá máy (đổi ở **Cài đặt**). Báo giá có hiệu lực 3 ngày, quá hạn chưa cọc thì tự hủy.
  - Khách chuyển khoản cọc bằng VietQR với nội dung là mã yêu cầu `YC...`, webhook SePay tự ghi nhận như đơn thường. Cửa hàng đặt máy với nhà cung cấp, giao tận nơi, khách trả phần còn lại khi nhận.
  - Hoàn 100% tiền cọc nếu cửa hàng không nhập được máy hoặc khách hủy trước khi cửa hàng đặt máy (khách nhập tài khoản nhận tiền trên web). Hủy sau khi cửa hàng đã đặt máy hoặc không nhận máy thì mất cọc.
  - Khách theo dõi ở **Tài khoản → Đặt hàng theo yêu cầu**, admin xử lý ở trang **Đặt hàng theo yêu cầu**. Tài khoản quản trị không gửi được yêu cầu.

### Nghiệp vụ bổ sung sau khi so sánh với các chuỗi bán điện thoại lớn (11/12/2026)
- **Thông báo cho khách**: chuông thông báo trên header và tab Thông báo ở Tài khoản; gửi thêm email (nodemailer) khi có cấu hình SMTP. Báo khi đơn đổi trạng thái, nhận được tiền, đơn tự hủy, đổi trả, có hàng trở lại.
- **Phiên bản sản phẩm** (dung lượng × màu) với giá và tồn kho riêng; giá lấy theo trang bán thật (CellphoneS, TGDĐ, Viettablet), ghi nguồn trong `backend/src/seed/variantPrices.js`.
- **Báo tôi khi có hàng**: khách đăng nhập hoặc khách vãng lai (email) đăng ký sản phẩm/phiên bản đang hết; hệ thống tự báo khi admin nhập hàng hoặc đơn hủy trả hàng về kho.
- **Đổi trả**: đổi máy lỗi trong 30 ngày, trả hàng hoàn tiền trong 7 ngày (phí 10%), tính từ ngày giao; khách gửi yêu cầu ở Tài khoản, admin duyệt → nhận máy → hoàn tiền (trừ doanh thu) hoặc đổi máy (trừ kho đúng phiên bản).
- **Đăng ký tư vấn trả góp**: chọn mức trả trước và kỳ hạn, xem số tiền chia đều mỗi tháng (chưa gồm lãi, phí), để lại số điện thoại để nhân viên gọi lại; không thu CCCD.

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Frontend | React 19, Vite 8, React Router, Bootstrap 5, Axios, Chart.js |
| Backend | Node.js 22, Express 5, Mongoose 9 (Clean Architecture: routes → controllers → services → repositories → models) |
| Cơ sở dữ liệu | MongoDB 7 (replica set) / MongoDB Atlas |
| AI | Google Gemini API (`gemini-3.5-flash-lite`, dự phòng `gemini-3-flash-preview` → `gemini-flash-lite-latest`, function calling) |
| Thanh toán | VietQR, SePay webhook |
| Kiểm thử | Jest + Supertest + mongodb-memory-server (backend), Vitest + Testing Library (frontend) |
| Triển khai | Docker Compose, Nginx |

## Cấu trúc thư mục

```text
├── backend/            # REST API (Express + MongoDB)
│   └── src/services/   # chatService.js, chatTools.js, aiProviders/geminiProvider.js, paymentService.js ...
├── frontend/           # Giao diện React (components/chat/ChatWidget.jsx, pages/admin/ChatbotManagement.jsx ...)
├── docs/               # Phân tích thiết kế; sơ đồ draw.io trong docs/diagrams/drawio/
├── progress-report/    # Báo cáo tiến độ hằng tuần
├── thesis/             # Tài liệu đồ án: doc/, pdf/, html/, abs/ (slide, video), refs/
├── setup/              # Hướng dẫn cài đặt, dữ liệu thử
├── docker/             # Tệp triển khai Docker bổ sung
└── docker-compose.yml
```

## Sơ đồ thiết kế

Tệp gốc `.drawio` và mô tả từng sơ đồ nằm trong [`docs/diagrams/drawio/`](docs/diagrams/drawio/). Màu xanh lá là phần mới của đồ án (Chatbot AI, thanh toán SePay), màu xanh dương là phần kế thừa.

### Use case

**Khách vãng lai và khách hàng**

![Use case khách hàng](docs/diagrams/drawio/usecase-khach-hang.drawio.png)

**Quản trị viên**

![Use case quản trị viên](docs/diagrams/drawio/usecase-quan-tri.drawio.png)

### Cơ sở dữ liệu (ERD)

![ERD](docs/diagrams/drawio/erd.drawio.png)

### Activity

**Đặt hàng và thanh toán**

![Activity đặt hàng và thanh toán](docs/diagrams/drawio/activity-dat-hang-thanh-toan.drawio.png)

**Chatbot tư vấn**

![Activity chatbot tư vấn](docs/diagrams/drawio/activity-chatbot.drawio.png)

### Sequence

**Đặt hàng**

![Sequence đặt hàng](docs/diagrams/drawio/sequence-dat-hang.drawio.png)

**Chatbot trả lời bằng function calling**

![Sequence chatbot](docs/diagrams/drawio/sequence-chatbot.drawio.png)

**Thanh toán chuyển khoản tự động qua SePay**

![Sequence SePay](docs/diagrams/drawio/sequence-sepay.drawio.png)

## Cài đặt và chạy

Yêu cầu: **Node.js 22**, **Docker** (hoặc MongoDB replica set / MongoDB Atlas).

Hướng dẫn chi tiết, dữ liệu thử và lỗi thường gặp: [`setup/README.md`](setup/README.md).

### Cách 1 – Docker Compose (nhanh nhất)

```bash
cp .env.example .env          # điền JWT secret, SEED_DEMO_PASSWORD, (tuỳ chọn) GEMINI_API_KEY
docker compose up -d --build
docker compose exec backend npm run seed
```

Truy cập: website <http://localhost:3000> · API <http://localhost:5000/api> · Swagger <http://localhost:5000/api/docs>

### Cách 2 – Chạy từng phần khi phát triển

```bash
# Backend
cd backend
cp .env.example .env          # MONGO_URI phải trỏ tới MongoDB replica set
npm install
npm run seed
npm run dev                   # http://localhost:5000

# Frontend (cửa sổ khác)
cd frontend
cp .env.example .env          # VITE_USE_MOCK=false để dùng backend thật
npm install
npm run dev                   # http://localhost:5173
npm run build                 # cần có frontend/.env (VITE_SITE_URL) – thiếu file này build sẽ báo lỗi
```

### Cách 3 – Chỉ chạy frontend bằng Docker (dữ liệu mock)

```bash
cd frontend
docker build -t duanwebdidong-frontend .
docker run -p 8080:80 duanwebdidong-frontend   # http://localhost:8080
```

### Cấu hình Chatbot AI

1. Tạo API key miễn phí tại <https://aistudio.google.com/apikey>.
2. Thêm vào `backend/.env` (hoặc `.env` gốc khi dùng Docker): `GEMINI_API_KEY=...` (tuỳ chọn `GEMINI_MODEL`).
3. Khởi động lại backend. Trang **Admin → Chatbot AI** sẽ hiện “Gemini API đang hoạt động”.

Không có key, chatbot vẫn chạy ở chế độ offline.

### Cấu hình thanh toán chuyển khoản tự động (SePay)

1. Điền thông tin tài khoản nhận tiền: `BANK_NAME`, `BANK_BIN`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_NAME`.
2. Trên SePay, tạo webhook trỏ tới `<API_PUBLIC_URL>/api/payments/sepay/webhook`, kiểu xác thực **API Key**, rồi đặt cùng giá trị vào `SEPAY_WEBHOOK_API_KEY`.
3. Khách chọn “Chuyển khoản ngân hàng” → đặt hàng → quét VietQR với nội dung là mã đơn → trang đơn hàng tự cập nhật “Đã nhận thanh toán”. Tiền cọc đặt hàng theo yêu cầu dùng cùng webhook, nội dung là mã `YC...`.

Chạy trên máy cá nhân (SePay không gọi được `localhost`): dùng tên miền cố định miễn phí của ngrok để URL webhook không đổi.

1. Đăng ký tại dashboard.ngrok.com, lấy **Authtoken** và tên miền tại mục **Domains** (dạng `xxx.ngrok-free.app`).
2. Trong `.env` gốc: `COMPOSE_PROFILES=tunnel`, `NGROK_AUTHTOKEN=...`, `NGROK_DOMAIN=xxx.ngrok-free.app`.
3. `docker compose up -d` sẽ chạy thêm container `phoneshopai-tunnel`; URL webhook cố định là `https://xxx.ngrok-free.app/api/payments/sepay/webhook`.

Theo phạm vi đề cương, có thể demo bằng webhook giả lập:

```bash
curl -X POST http://localhost:5000/api/payments/sepay/webhook \
  -H "Authorization: Apikey <SEPAY_WEBHOOK_API_KEY>" -H "Content-Type: application/json" \
  -d '{"id":1001,"gateway":"Vietcombank","content":"<MA_DON> thanh toan","transferType":"in","transferAmount":<TONG_TIEN>}'
```

### Email thông báo và dữ liệu phiên bản

- Điền `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` trong `backend/.env` để gửi email thông báo (xem `backend/.env.example`). Để trống `SMTP_HOST` thì chỉ có thông báo trong web.
- Cơ sở dữ liệu đã seed từ trước ngày 11/12/2026 (ví dụ MongoDB Atlas) chưa có phiên bản sản phẩm: chạy `cd backend && npm run migrate:variants` để xem trước, rồi `npm run migrate:variants -- --write` để ghi.
- Seed mới có sẵn bài kho kiến thức “Đặt hàng theo yêu cầu” và cài đặt `specialOrderDepositPercent` = 30. Cơ sở dữ liệu seed trước ngày 16/12/2026 thì thêm bài đó ở **Admin → Kho kiến thức AI**; thiếu cài đặt thì hệ thống vẫn tính cọc 30%.

## Tài khoản demo (sau khi seed)

| Vai trò | Số điện thoại | Mật khẩu |
|---|---|---|
| Admin | 0900000000 | giá trị `SEED_DEMO_PASSWORD` |
| Khách hàng | 0911111111 | giá trị `SEED_DEMO_PASSWORD` |

Đơn mẫu để tra cứu: `TP260601` – số điện thoại `0911111111`. Voucher: `TECH10`, `GIAM200K`, `FREESHIP`.

## Kiểm thử

```bash
cd backend && npm test        # 520 test, gồm chat.test.js, sepay-webhook.test.js, returns.test.js, special-orders.test.js
cd frontend && npm run test:run && npm run lint   # 364 test
```

## Tiến độ

Báo cáo tiến độ hằng tuần nằm trong thư mục [`progress-report/`](progress-report/). Công việc được quản lý theo sprint tuần trên Jira.

## Liên hệ

Sơn Trung Nguyên – trungnguyen550811@gmail.com – 0918550811
