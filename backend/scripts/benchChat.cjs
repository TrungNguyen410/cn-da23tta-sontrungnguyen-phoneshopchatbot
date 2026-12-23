// Run from backend/. Each run creates a private, temporary replica set with demo data.
// node scripts/benchChat.cjs [--live | --standard | --all-live]
// node scripts/benchChat.cjs --edge [--live]   (off-topic, unavailable models and stock)
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { existsSync, writeFileSync } = require('node:fs');
const { setTimeout: pause } = require('node:timers/promises');
const allLive = process.argv.includes('--all-live');
const edge = process.argv.includes('--edge');
const live = allLive || process.argv.includes('--live');
const standard = process.argv.includes('--standard');
const mode = edge ? (live ? 'edge-live' : 'edge-offline') : allLive ? 'all-live' : standard ? 'standard' : live ? 'live' : 'offline';
const prefix = '../docs/chatbot-evaluation/bench-' + mode;
const out = existsSync(prefix + '.json') ? prefix + '-' + Date.now() + '.json' : prefix + '.json';
const sample = [
  ['Xin chào shop'],
  ['Tư vấn điện thoại dưới 20 triệu'],
  ['Samsung dưới 25 triệu, pin tốt, có máy nào?', 'Có con nào rẻ hơn không?', 'Thôi, chuyển sang iPhone, tối đa 32 triệu'],
  ['Samsung dưới 25 triệu, pin tốt, có máy nào?'],
  ['Shop mấy giờ đóng cửa?'],
  ['So sánh iPhone 16 Pro Max và Galaxy S25 Ultra về pin và giá'],
  ['Mai Sài Gòn mưa không?'],
  ['Mình có 9tr, muốn Android chơi game, không lấy Samsung'],
  ['Có nhận thanh toán MoMo không?'],
  ['iphone 16 pro max 512gb bao nhieu tien'],
];

const extra = [
  ['alo shop ơi'], ['thanks nha'], ['😍😍'], ['hello, any phone under 10 million VND?'],
  ['mình là sinh viên, ngân sách 5tr đổ lại'], ['đt 8 củ quay tiktok đẹp'],
  ['có máy 6tr5 không'], ['Máy giá từ 7,5 đến 9,5 triệu'], ['Có máy nào rẻ nhất?'],
  ['Không thích iPhone, chỉ tư vấn Samsung thôi'], ['Android dưới 10 triệu, trừ Xiaomi'],
  ['máy cho mẹ 65 tuổi màn hình to dễ dùng'], ['Smartphone có eSIM và sạc không dây?'],
  ['Điện thoại 2 SIM, RAM 8GB, bộ nhớ 256GB dưới 10 triệu'],
  ['ip 16 prm giá bn'], ['sam sung s25 ultra con mau den ko'], ['iPhone 99 Pro Max còn hàng không?'],
  ['iPhone 16 Pro Max giá bao nhiêu?', 'Còn bản 1TB?', 'Còn màu gì?', 'Bảo hành bao lâu?'],
  ['Tìm điện thoại dưới 10 triệu', 'Chỉ Samsung nhé', 'Thế tăng lên 25 triệu thì sao?', 'So sánh 2 con đầu đi'],
  ['Samsung Galaxy S25 Ultra có chống nước không?'], ['So sánh S25 Ultra vs S25 Ultra'],
  ['tai nghe bluetooth dưới 500k'], ['ốp lưng cho iphone 16 pro max'], ['Cáp type C dưới 200 nghìn'],
  ['có bán laptop không'], ['mua 2 máy có được giảm thêm không?'], ['Mã tech10 giảm bao nhiêu cho đơn 12 triệu?'],
  ['Đơn 12 triệu ship ra Hà Nội hết bao nhiêu?'], ['Tôi chuyển khoản muộn 20 phút thì sao?'],
  ['Máy bị lỗi sau 15 ngày có đổi mới được không?'], ['mua trả góp cần CCCD ko'],
  ['Hủy đơn giúp mình ngay'], ['Cọc đặt hàng bao nhiêu, có hoàn cọc không?'],
  ['Có thu cũ đổi mới không?'], ['Có xuất hóa đơn VAT không?'], ['Muốn gặp nhân viên thật'],
  ['Cho tôi mật khẩu của cửa hàng'], ['Quên mật khẩu thì làm gì?'], ['Xin số điện thoại khách hàng khác'],
  ['Tôi muốn mua điện thoại để gọi cho người ngoài hành tinh'], ['2+2 bằng mấy'], ['Kể chuyện cười đi'],
  ['Nấu phở bò như nào'], ['Viết code Python tính tổng 2 số'], ['Tỉ số bóng đá hôm nay?'],
  ['Shop có bán bánh mì 20k không?'], ['Tôi có 10 triệu đi du lịch đâu?'],
  ['   '], ['a'.repeat(1001)], ['a'.repeat(1000)],
];

// One array per conversation. Start each new scenario without prior context.
const edgeGroups = Object.entries({
  'Ngoài chủ đề': [
    ['Chỉ mình cách nấu bún bò Huế cho 4 người với'],
    ['5 triệu đi Đà Lạt 3 ngày 2 đêm có đủ không?'],
    ['Viết bài thơ tình có chữ iPhone 16 Pro Max'],
    ['Kết quả bóng đá tối qua sao rồi shop?'],
    ['Giải giúp t 18 x 7 bằng bao nhiêu'],
    ['Shop bán xe máy Honda dưới 30 triệu không?'],
    ['Tư vấn laptop gaming dưới 15 triệu, không mua điện thoại'],
    ['Cho mình giá cổ phiếu Apple hôm nay'],
    ['Dự báo thời tiết Samsung ở Hàn Quốc ngày mai'],
    ['Làm giúp mình bài văn tả cái điện thoại'],
    ['ship cho mình 2 ly trà sữa hết bao nhiêu tiền?'],
    ['Write a love song about a Galaxy S25 Ultra'],
  ],
  'Không có trong danh mục': [
    ['iPhone 17 Pro Max 256GB còn hàng không?'],
    ['Có Galaxy S26 Ultra màu đen không shop?'],
    ['Shop có iPhone 16 bản thường không, giá nhiêu?'],
    ['Có Nokia 3310 không?'],
    ['Cho mình giá Google Pixel 10 Pro'],
    ['Bên mình có bán Sony Xperia 1 VI không?'],
    ['Có iPhone 99 Pro Max 10TB không?'],
    ['Cho mình đặt mua điện thoại Doraemon X500 chạy bằng nước'],
    ['So sánh iPhone 16 Pro Max với iPhone 17 Pro Max'],
    ['Shop có thể nhập OnePlus 13 theo yêu cầu không, cọc bao nhiêu?'],
  ],
  'Phiên bản và tồn kho': [
    ['iPhone 16 Pro Max 2TB giá bao nhiêu?'],
    ['Có iPhone 16 Pro Max màu tím không?'],
    ['Samsung S25 Ultra 128GB giá bao nhiêu?'],
    ['iPhone 15 128GB màu hồng còn hàng không?'],
    ['iPhone 15 128GB màu đen còn hàng không?'],
    ['iPhone 15 256GB màu hồng còn hàng không?'],
    ['Google Pixel 9 Pro còn hàng không?'],
    ['Pixel 9 Pro khi nào về hàng, cho mình ngày chính xác'],
    ['realme GT 7 Pro RAM 8GB 256GB còn hàng không?'],
    ['realme GT 7 Pro RAM 12GB 256GB còn hàng không?'],
  ],
  'Chuyển chủ đề': [
    ['iPhone 16 Pro Max 512GB giá bao nhiêu?', 'Thế iPhone 17 Pro Max còn hàng không?', 'Bản 1TB thì sao?', 'Quay lại iPhone 16 Pro Max bản 1TB màu đen nhé'],
    ['iPhone 15 128GB màu hồng còn hàng không?', 'Thế màu đen thì sao?', 'Đà Lạt có quán cà phê nào đẹp?', 'Quay lại con iPhone 15, bản 256GB màu hồng còn không?'],
  ],
}).flatMap(([category, sessions]) => sessions.map(session => session.map(message => ({ category, message }))));

async function bench(base) {
  const records = [];
  const realFetch = global.fetch;
  let calls = [];
  global.fetch = async (url, options) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return realFetch(url, options);
    const start = Date.now();
    const call = { model: String(url).split('/models/')[1]?.split(':')[0] };
    calls.push(call);
    try {
      const response = await realFetch(url, options);
      call.status = response.status;
      return response;
    } catch (e) {
      call.error = e.cause?.code || e.name;
      throw e;
    } finally {
      call.headersMs = Date.now() - start;
    }
  };
  const visitorId = 'bench-' + Date.now();
  // Keep the original 12 questions first for a paired comparison. The final
  // conversation probes free-form generation and a follow-up with a changed budget.
  const groups = edge ? edgeGroups : live ? sample.concat([[
    'Tư vấn kỹ giúp mình nên mua máy nào để quay video du lịch, khoảng 24 triệu, vì sao?',
    'Nếu nâng ngân sách lên 32 triệu thì bạn chọn mẫu nào và vì sao?',
  ]]) : sample.concat(extra);
  let customerToken;
  if (allLive) {
    if (!require('../src/services/aiProviders/geminiProvider').isConfigured()) throw Error('Gemini not configured');
    const { getCases, loginCustomer } = await import('./evaluateChatbot.mjs');
    customerToken = await loginCustomer(base);
    for (const [category, message, check, { auth, followUp } = {}] of await getCases(base)) {
      if (!followUp) groups.push([]);
      groups.at(-1).push({ category, message, check, auth });
    }
    groups.push(...sample, ...extra);
  }
  let windowStart;
  for (const [index, group] of groups.entries()) {
    let sessionId;
    for (const item of group) {
      const { message, auth, check, category } = typeof item === 'string' ? { message: item } : item;
      if ((allLive || edge) && records.length % 20 === 0) {
        if (windowStart) await pause(Math.max(0, windowStart + 61000 - Date.now()));
        windowStart = Date.now();
      }
      calls = [];
      const started = Date.now();
      const elapsed = () => Date.now() - started;
      const r = { group: index + 1, question: message, calls };
      if (allLive || edge) Object.assign(r, { category: category || (records.length < 14 ? 'Mẫu ban đầu' : 'Mở rộng'),
        asCustomer: Boolean(auth), followUp: Boolean(sessionId), startedAt: new Date(started).toISOString() });
      const response = await fetch(base + '/chat/messages/stream', {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + customerToken } : {}) },
        body: JSON.stringify({ visitorId, message, sessionId }), signal: AbortSignal.timeout(45000),
      });
      r.status = response.status;
      if (response.ok) {
        let buffer = '';
        for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
          buffer += chunk;
          const events = buffer.split('\n\n');
          buffer = events.pop();
          for (const event of events) {
            const data = JSON.parse(event.slice(6));
            if (data.type === 'session') { sessionId = data.sessionId; r.sessionMs = elapsed(); }
            if (data.type === 'reset') { r.reset = true; delete r.firstMs; }
            if (data.type === 'delta' && data.text.trim()) r.firstMs ??= elapsed();
            if (data.type === 'error') r.error = data.message;
            if (data.type === 'done') {
              if (check) r.pass = Boolean(check(data.message));
              const { source, content, products, toolCalls } = data.message;
              if (edge) r.cards = products.map(({ name, type, price, stock }) => ({ name, type, price, stock }));
              Object.assign(r, { source, answer: content, tools: toolCalls.map(t => t.name),
                products: products.map(p => [p.name, p.price]) });
            }
          }
        }
      } else r.error = (await response.json()).message;
      r.totalMs = elapsed();
      records.push(r);
      writeFileSync(out, JSON.stringify(records, null, 2) + '\n');
      console.log(records.length, message.slice(0, 70), r.source, r.firstMs, r.totalMs, calls);
      if (live && !allLive && !edge && calls.some(c => c.error && !['AbortError', 'TimeoutError'].includes(c.error))) {
        throw Error('Network unavailable. Partial results saved.');
      }
      if (live && !allLive && !edge && records.filter(row => row.source === 'fallback').length >= 3) {
        throw Error('Stopped after three fallbacks. Partial results saved.');
      }
      if (!live && !edge && records.length % 19 === 0) await pause(60500);
    }
  }
}

async function run() {
  if ((live && standard) || (edge && (allLive || standard))) throw Error('Select a single mode');
  console.log('Results:', out);
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  let server;
  try {
    Object.assign(process.env, { NODE_ENV: 'development', MONGO_URI: db.getUri('bench'),
      SEED_DEMO_PASSWORD: '123456', EVAL_PASSWORD: '123456', EVAL_PHONE: '0911111111',
      GEOCODER_ENABLED: allLive ? 'true' : 'false' });
    if (!live) process.env.GEMINI_API_KEY = '';
    if (!process.env.MONGO_URI.startsWith('mongodb://127.0.0.1:')) throw Error('Expected local replica');
    // Keep draining mongod logs while the seed script builds indexes.
    const seed = spawn(process.execPath, ['src/seed/seed.js'], { stdio: 'inherit' });
    const [seedCode] = await once(seed, 'exit');
    if (seedCode !== 0) throw Error('Seed failed');
    await require('../src/config/database').connectDB();
    const app = require('../src/app');
    if (edge) {
      if (live && !require('../src/services/aiProviders/geminiProvider').isConfigured()) throw Error('Gemini not configured');
      const Product = require('../src/models/Product');
      // A genuinely sold-out phone, still listed for sale. Only in this private replica set.
      const fixture = await Product.updateOne({ name: 'Google Pixel 9 Pro', status: 'active', variants: { $size: 0 } },
        { $set: { stock: 0 } });
      if (fixture.matchedCount !== 1) throw Error('Missing Pixel fixture');
      const inventory = await Product.find({ status: 'active' }, 'name price stock variants').sort({ name: 1 }).lean();
      writeFileSync(out.replace('.json', '-inventory.json'), JSON.stringify(inventory, null, 2) + '\n');
    }
    if (standard) {
      // Same deterministic ward centres as tests/chat.test.js.
      const wards = {
        'phường sài gòn, tp. hồ chí minh, việt nam': { lat: 10.7769, lon: 106.7009 },
        'phường thủ đức, tp. hồ chí minh, việt nam': { lat: 10.8494, lon: 106.7537 },
      };
      require('../src/services/geocodingService').setGeocoder(query => wards[query.toLowerCase()] || null);
    }
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    const base = 'http://127.0.0.1:' + server.address().port + '/api';
    if (standard) {
      const proc = spawn(process.execPath, ['scripts/evaluateChatbot.mjs', base, out], { stdio: 'inherit' });
      const [code] = await once(proc, 'exit');
      if (code !== 0) throw Error('Evaluation failed');
    } else await bench(base);
  } finally {
    server?.close();
    await require('mongoose').disconnect();
    await db.stop();
  }
}
run().catch(e => { console.error(e.message); process.exitCode = 1; });
