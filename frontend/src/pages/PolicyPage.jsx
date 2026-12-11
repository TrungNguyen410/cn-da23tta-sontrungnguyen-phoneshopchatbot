import { FiAlertCircle, FiArrowLeft } from 'react-icons/fi';
import { Link, useParams } from 'react-router-dom';
import { useStoreSettings } from '../hooks/useStoreSettings';

const policies = {
  warranty: {
    eyebrow: 'Hậu mãi',
    title: 'Chính sách bảo hành',
    intro: 'Thời hạn bảo hành cụ thể được ghi trên trang sản phẩm, đơn hàng hoặc phiếu bảo hành đi kèm.',
    sections: [
      ['Phạm vi áp dụng', 'Điện thoại và phụ kiện mua tại PhoneShopAI, còn thông tin nhận diện đơn hàng và thuộc thời hạn bảo hành công bố cho từng sản phẩm.'],
      ['Cách yêu cầu hỗ trợ', 'Chuẩn bị mã đơn hàng, mô tả lỗi và hình ảnh nếu có; liên hệ hotline, email hoặc mang sản phẩm đến cửa hàng để kiểm tra.'],
      ['Kết quả xử lý', 'PhoneShopAI kiểm tra tình trạng thực tế trước khi xác định sửa chữa, đổi sản phẩm hoặc chuyển trung tâm bảo hành của hãng.'],
    ],
  },
  returns: {
    eyebrow: 'Mua sắm an tâm',
    title: 'Chính sách đổi trả',
    intro: 'Thời hạn tính từ ngày bạn nhận hàng. Gửi yêu cầu ngay trên website: Tài khoản → Đơn hàng của tôi → Đổi trả, rồi theo dõi ở tab Đổi trả.',
    sections: [
      ['Đổi máy mới trong 30 ngày', 'Máy lỗi phần cứng do nhà sản xuất hoặc giao nhầm sản phẩm/phiên bản được đổi máy mới cùng model, cùng phiên bản, không mất phí.'],
      ['Trả hàng trong 7 ngày', 'Bạn có thể trả máy còn nguyên hộp, đủ phụ kiện với phí 10% giá trị sản phẩm trả; số tiền còn lại được hoàn cho bạn.'],
      ['Điều kiện tiếp nhận', 'Sản phẩm đúng đơn hàng, còn phụ kiện đi kèm và không rơi vỡ, vào nước hay can thiệp phần mềm trái phép. Cửa hàng kiểm tra máy trước khi đổi hoặc hoàn tiền.'],
      ['Hoàn tiền', 'Tiền hoàn chuyển vào tài khoản ngân hàng bạn khai báo trong yêu cầu, thường tới trong 3-5 ngày làm việc sau khi cửa hàng nhận máy.'],
    ],
  },
  shipping: {
    eyebrow: 'Giao nhận',
    title: 'Chính sách vận chuyển',
    intro: 'PhoneShopAI giao hàng toàn quốc. Phí và ngày dự kiến được tính lại trên server theo tỉnh/thành và giá trị đơn.',
    sections: [
      ['Phí giao hàng', 'Đơn từ 10.000.000đ được miễn phí. Các mức phí còn lại hiển thị tại checkout trước khi khách xác nhận đơn.'],
      ['Theo dõi đơn', 'Mã vận đơn, đơn vị vận chuyển và ngày giao dự kiến xuất hiện trong trang tra cứu ngay khi nhân viên cập nhật.'],
      ['Khi nhận hàng', 'Kiểm tra tình trạng kiện hàng và thông tin người nhận trước khi ký nhận; liên hệ PhoneShopAI ngay nếu bao bì có dấu hiệu bất thường.'],
      ['Nhận tại cửa hàng', 'Chọn "Nhận tại cửa hàng" khi đặt hàng để không mất phí vận chuyển. Khi hàng sẵn sàng, PhoneShopAI báo cho bạn và giữ hàng 3 ngày; quá hạn chưa nhận (và chưa thanh toán) thì đơn tự hủy. Bạn thanh toán tại quầy hoặc chuyển khoản trước.'],
    ],
  },
  payment: {
    eyebrow: 'Thanh toán',
    title: 'Chính sách thanh toán',
    intro: 'Khách có thể chọn thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng qua mã VietQR.',
    sections: [
      ['Chuyển khoản VietQR', 'Sau khi đặt hàng, khách quét mã VietQR với nội dung là mã đơn hàng. PhoneShopAI không thu thập hoặc lưu thông tin thẻ.'],
      ['Xác nhận tự động', 'Đơn chuyển sang đã thanh toán khi server nhận webhook SePay hợp lệ và số tiền chuyển đủ so với tổng đơn.'],
      ['Hạn thanh toán', 'Đơn chuyển khoản cần thanh toán trong 15 phút kể từ khi đặt. Quá hạn mà chưa nhận đủ tiền, đơn tự hủy và sản phẩm được trả lại kho; tiền chuyển sau khi đơn đã hủy sẽ được hoàn lại.'],
      ['Đối soát thủ công', 'Nếu giao dịch không tự khớp (ghi sai nội dung, chuyển thiếu), nhân viên sẽ đối soát trong thời hạn thanh toán.'],
      ['Hóa đơn công ty (VAT)', 'Tick "Xuất hóa đơn công ty" khi đặt hàng và nhập tên công ty, mã số thuế, địa chỉ, email nhận. Hóa đơn điện tử được xuất sau khi đơn đã thanh toán và gửi về email đó.'],
      ['Tư vấn trả góp', 'PhoneShopAI chưa bán trả góp trực tiếp trên website nhưng nhận đăng ký tư vấn: bấm "Đăng ký tư vấn trả góp" ở trang điện thoại, chọn mức trả trước và kỳ hạn, nhân viên sẽ gọi lại báo gói của công ty tài chính. Số tiền mỗi tháng trên web chỉ là ước tính chia đều, chưa gồm lãi và phí. Website không thu CCCD hay giấy tờ cá nhân.'],
    ],
  },
  // Meta (Facebook Login) requires a privacy policy URL and data deletion instructions: /privacy and /xoa-du-lieu.
  privacy: {
    path: '/privacy',
    eyebrow: 'Quyền riêng tư',
    title: 'Chính sách quyền riêng tư',
    intro: 'Trang này cho biết PhoneShopAI thu thập dữ liệu gì khi bạn mua hàng hoặc đăng nhập, dùng vào việc gì và bạn có những quyền gì với dữ liệu đó.',
    sections: [
      ['Dữ liệu chúng tôi thu thập', 'Khi đăng ký bằng số điện thoại: họ tên, số điện thoại và mật khẩu (lưu dạng mã hóa). Khi đăng nhập bằng Google hoặc Facebook: họ tên, địa chỉ email và ảnh đại diện mà Google/Facebook cho phép chia sẻ (quyền email và public_profile). Khi đặt hàng: tên, số điện thoại, địa chỉ nhận hàng và nội dung đơn hàng. Khi trò chuyện với trợ lý AI: nội dung tin nhắn bạn gửi.'],
      ['Mục đích sử dụng', 'Tạo và đăng nhập tài khoản, xử lý và giao đơn hàng, xác nhận thanh toán, trả lời câu hỏi của bạn và cải thiện tư vấn của trợ lý AI. Chúng tôi không bán dữ liệu cá nhân và không dùng dữ liệu Facebook/Google để quảng cáo.'],
      ['Bên thứ ba', 'Đăng nhập Google/Facebook chạy qua Firebase Authentication (Google). Trợ lý AI gửi nội dung câu hỏi tới Google Gemini để soạn câu trả lời. Thông tin giao hàng được chia sẻ với đơn vị vận chuyển; thanh toán online đi qua cổng thanh toán (VNPay, ngân hàng). Mỗi bên chỉ nhận phần dữ liệu cần cho việc của họ.'],
      ['Lưu trữ và bảo vệ', 'Dữ liệu được lưu trên máy chủ cơ sở dữ liệu của cửa hàng, truy cập qua kết nối mã hóa. Mật khẩu được băm, không ai đọc được. Dữ liệu đơn hàng được giữ trong thời gian cần cho bảo hành, đối soát và nghĩa vụ kế toán.'],
      ['Quyền của bạn', 'Bạn có thể xem và sửa thông tin trong trang Tài khoản, và yêu cầu xóa tài khoản cùng dữ liệu cá nhân theo hướng dẫn ở trang Xóa dữ liệu người dùng.'],
    ],
  },
  'data-deletion': {
    path: '/xoa-du-lieu',
    eyebrow: 'Quyền riêng tư',
    title: 'Hướng dẫn xóa dữ liệu người dùng',
    intro: 'Bạn có thể yêu cầu xóa tài khoản PhoneShopAI và dữ liệu cá nhân bất cứ lúc nào, kể cả khi bạn đăng nhập bằng Facebook hoặc Google.',
    sections: [
      ['Cách gửi yêu cầu', 'Gửi yêu cầu qua trang Liên hệ hoặc email/hotline của cửa hàng ở cuối trang, với tiêu đề "Yêu cầu xóa dữ liệu". Ghi rõ số điện thoại hoặc email của tài khoản và cách bạn đăng nhập (số điện thoại, Google hay Facebook).'],
      ['Chúng tôi xử lý thế nào', 'Sau khi xác minh bạn là chủ tài khoản, chúng tôi xóa tài khoản, thông tin cá nhân, địa chỉ đã lưu, danh sách yêu thích và lịch sử trò chuyện trong vòng 30 ngày, rồi báo lại cho bạn. Đơn hàng đã phát sinh chỉ được giữ ở dạng ẩn danh khi pháp luật yêu cầu lưu chứng từ.'],
      ['Gỡ quyền của ứng dụng trên Facebook', 'Trên Facebook, vào Cài đặt và quyền riêng tư → Cài đặt → Ứng dụng và trang web, chọn PhoneShopAI rồi bấm Gỡ. Facebook sẽ ngừng chia sẻ dữ liệu với chúng tôi; để xóa dữ liệu đã lưu tại cửa hàng, hãy gửi yêu cầu như trên.'],
      ['Gỡ quyền trên Google', 'Vào myaccount.google.com → Bảo mật → Ứng dụng và dịch vụ của bên thứ ba, chọn PhoneShopAI rồi xóa quyền truy cập.'],
    ],
  },
};

const policyPath = (key) => policies[key].path || `/policies/${key}`;

export default function PolicyPage({ type: fixedType }) {
  const params = useParams();
  const type = fixedType || params.type;
  const settings = useStoreSettings();
  const policy = policies[type];

  if (!policy) {
    return <main className="page-shell"><div className="container narrow-page"><h1>Không tìm thấy chính sách</h1><Link to="/">Về trang chủ</Link></div></main>;
  }

  return (
    <main className="page-shell policy-page">
      <div className="container policy-layout">
        <aside className="policy-index">
          <span className="eyebrow">Trung tâm chính sách</span>
          {Object.entries(policies).map(([key, item]) => (
            <Link className={key === type ? 'active' : ''} key={key} to={policyPath(key)}>{item.title}</Link>
          ))}
        </aside>
        <article className="policy-content">
          <span className="eyebrow">{policy.eyebrow}</span>
          <h1>{policy.title}</h1>
          <p className="policy-intro">{policy.intro}</p>
          {policy.sections.map(([title, content]) => <section key={title}><h2>{title}</h2><p>{content}</p></section>)}
          <div className="policy-notice">
            <FiAlertCircle />
            <p>
              Đây là nội dung vận hành hiện có của {settings.storeName}. Điều khoản chi tiết theo từng hãng,
              sản phẩm và hợp đồng nhà cung cấp cần được chủ shop xác nhận trước khi dùng như cam kết pháp lý.
            </p>
          </div>
          <Link className="btn btn-light" to="/contact"><FiArrowLeft /> Liên hệ hỗ trợ</Link>
        </article>
      </div>
    </main>
  );
}
