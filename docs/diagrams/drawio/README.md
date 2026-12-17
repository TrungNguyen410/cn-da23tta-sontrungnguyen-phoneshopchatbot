# Sơ đồ draw.io – PhoneShopAI

Các sơ đồ dùng cho quyển báo cáo (Chương 3). Mỗi sơ đồ có hai tệp:

- `*.drawio` – tệp gốc, mở bằng draw.io desktop hoặc https://app.diagrams.net để chỉnh sửa.
- `*.drawio.png` – ảnh 2x để chèn vào báo cáo. Ảnh có nhúng sẵn sơ đồ, kéo thả vào draw.io là sửa tiếp được.

Màu xanh lá là Chatbot AI, thanh toán SePay, đặt hàng theo yêu cầu có đặt cọc, theo dõi tồn kho và các nghiệp vụ sau bán hàng; màu xanh dương là chức năng mua sắm, quản lý bán hàng.

## Kiến trúc

| Sơ đồ | Nội dung |
|---|---|
| [kien-truc](kien-truc.drawio.png) | Kiến trúc tổng thể (Hình 3.1): trình duyệt, frontend, backend, MongoDB, Gemini, SePay, VietQR, ngrok; Docker Compose khi chạy cục bộ, Render và MongoDB Atlas khi triển khai công khai |

## Use case

| Sơ đồ | Nội dung |
|---|---|
| [usecase-khach-hang](usecase-khach-hang.drawio.png) | Khách vãng lai, khách hàng, Google Gemini API, SePay; gửi yêu cầu đặt hàng, chuyển khoản cọc, hủy và nhận hoàn cọc |
| [usecase-quan-tri](usecase-quan-tri.drawio.png) | Quản trị viên: quản lý bán hàng, chatbot, kho kiến thức, xử lý đặt hàng theo yêu cầu, xem tồn kho bán chậm và hàng vừa thêm |

## Cơ sở dữ liệu

| Sơ đồ | Nội dung |
|---|---|
| [erd](erd.drawio.png) | 20 collection MongoDB có quan hệ (ký hiệu chân quạ), thêm SpecialOrder; các collection độc lập ghi trong ô Ghi chú |

## Activity (luồng hoạt động)

| Sơ đồ | Nội dung |
|---|---|
| [activity-dat-hang-thanh-toan](activity-dat-hang-thanh-toan.drawio.png) | Đặt hàng, chọn COD / chuyển khoản, SePay tự xác nhận, chuyển thiếu |
| [activity-chatbot](activity-chatbot.drawio.png) | Kiểm tra giới hạn, function calling với Gemini, dự phòng offline |

## Sequence (tuần tự)

| Sơ đồ | Nội dung |
|---|---|
| [sequence-dat-hang](sequence-dat-hang.drawio.png) | Tạo đơn trong transaction: idempotency, giữ voucher, trừ kho |
| [sequence-chatbot](sequence-chatbot.drawio.png) | Chatbot trả lời bằng function calling, streaming SSE |
| [sequence-sepay](sequence-sepay.drawio.png) | Webhook SePay đối chiếu mã đơn + số tiền, trang đơn tự cập nhật |
| [sequence-dat-coc](sequence-dat-coc.drawio.png) | Đặt hàng theo yêu cầu: gửi yêu cầu, admin báo giá, khách chuyển cọc, webhook SePay ghi nhận theo mã YC |

## Xuất lại ảnh

Sau khi sửa `.drawio`, xuất lại bằng draw.io desktop (File → Export as → PNG, bật "Include a copy of my diagram"), hoặc dòng lệnh:

```bash
draw.io -x -f png -e -s 2 -b 10 -o erd.drawio.png erd.drawio
```

`sequence-dat-coc` dựng bằng `seqlayout.py` của drawio-skill với khoảng cách cột 150 và chữ 13px để khi chèn rộng 15,5 cm vào báo cáo chữ in ra vẫn khoảng 8pt.
