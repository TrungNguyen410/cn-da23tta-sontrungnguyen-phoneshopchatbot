# Triển khai PhoneShopAI lên Render (14/12/2026)

Bản chạy thật dùng file [`render.yaml`](render.yaml) (Render Blueprint), gói miễn phí:

| Dịch vụ | Loại trên Render | Địa chỉ |
|---|---|---|
| `phoneshopai` | Static Site (thư mục `frontend`) | https://phoneshopai.onrender.com |
| `phoneshopai-api` | Web Service chạy Docker (`backend/Dockerfile`), gói Free, Singapore | https://phoneshopai-api.onrender.com/api |
| Database | MongoDB Atlas, database `techphone_store` | chép từ Mongo Docker ngày 14/12/2026 |

Các bước:

1. MongoDB Atlas → Network Access: cho phép `0.0.0.0/0` (Render gói free không có IP cố định).
2. Render → New → Blueprint → chọn repo này → Render đọc `render.yaml` và hỏi các biến `sync: false`:
   `MONGO_URI`, `GEMINI_API_KEY`, `SEPAY_WEBHOOK_API_KEY`, `BANK_NAME`, `BANK_BIN`, `BANK_ACCOUNT_NUMBER`,
   `BANK_ACCOUNT_NAME` (backend) và `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_APP_ID` (frontend).
   `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` do Render tự sinh.
3. Nếu Render đặt địa chỉ khác (tên đã có người dùng), sửa các biến URL trong dịch vụ cho đúng rồi deploy lại.
4. Firebase Console → Authentication → Settings → Authorized domains: thêm `phoneshopai.onrender.com`.
5. SePay → Webhook: đổi URL thành `https://phoneshopai-api.onrender.com/api/payments/sepay/webhook`.

Giới hạn của gói miễn phí:

- Backend ngủ sau 15 phút không có truy cập; lượt mở đầu tiên chờ khoảng 50 giây. Webhook SePay đến lúc backend
  đang ngủ có thể bị trễ; SePay gửi lại theo cơ chế của họ.
- Không có ổ đĩa lưu file: file tải lên qua API (`/api/uploads`) mất khi deploy lại. Ảnh sản phẩm, banner, đánh giá
  tải thẳng lên Cloudinary nên không bị ảnh hưởng.
- Job huỷ đơn chuyển khoản quá hạn chỉ chạy khi backend đang thức; lần thức sau sẽ xử lý bù.

Sao lưu: `F:\CHUYENNGANH\backups\atlas-techphone_store-20261214-truoc-deploy.gz` (Atlas trước khi chép) và
`docker-techphone_store-20261214.gz` (dữ liệu đã chép), khôi phục bằng `mongorestore --archive=<file> --gzip --drop`.

---

# PhoneShopAI deployment guide

Render is the canonical production target for this repository. The frontend is a
Render Static Site, the backend is a Render Web Service with a persistent disk,
and MongoDB Atlas provides the database. Serverless backend deployments are not
supported because the current upload API writes files to local storage.

The domains below are placeholders. Replace them everywhere with the actual
Render custom domains (or the assigned `*.onrender.com` URLs):

- storefront: `https://shop.phoneshopai.example`
- API origin: `https://api.phoneshopai.example`
- API base: `https://api.phoneshopai.example/api`

## Local Docker deployment

Create a root `.env` containing strong, local-only JWT secrets, then run:

```bash
docker compose up -d
```

Services are available at:

- frontend: `http://localhost:3000`
- backend API: `http://localhost:5000/api`
- Swagger: `http://localhost:5000/api/docs`
- MongoDB: `mongodb://localhost:27017/techphone_store?replicaSet=rs0`

Docker Compose initializes a single-node replica set because checkout requires
MongoDB transactions. It stores uploads in the `backend_uploads` named volume at
`/app/uploads` inside the backend container.

## Render frontend Static Site

Create a Static Site with:

- root directory: `frontend`
- build command: `npm ci && npm run build`
- publish directory: `dist`

Set these build variables:

```env
VITE_USE_MOCK=false
VITE_API_URL=https://api.phoneshopai.example/api
VITE_SITE_URL=https://shop.phoneshopai.example
VITE_DEPLOYMENT_TARGET=render
```

Configure the SPA rewrite `/* -> /index.html` and attach the storefront custom
domain before the final build. `VITE_SITE_URL` is compiled into canonical tags,
`robots.txt`, and `sitemap.xml` during the Vite build; production builds fail if
it is missing, is not an HTTP(S) origin, or points to loopback on Render. The
allowlisted frontend targets are `local` (development server only),
`local-preview` (explicit localhost preview build), `docker` (local container
build), and `render`. These checks apply to every `vite build` command, including
custom modes such as `--mode staging`; the mode selects the matching `.env` file
but does not weaken build validation or metadata generation.

## Render backend Web Service

Create a Web Service with:

- root directory: `backend`
- build command: `npm ci`
- start command: `npm start`
- health check path: `/api/health`

Provision a persistent disk and mount it at `/app/uploads`. Set:

```env
NODE_ENV=production
DEPLOYMENT_TARGET=render
PORT=5000
MONGO_URI=mongodb+srv://<atlas-user>:<atlas-password>@<cluster>/techphone_store
JWT_ACCESS_SECRET=<unique-random-value-at-least-32-characters>
JWT_REFRESH_SECRET=<different-random-value-at-least-32-characters>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
FRONTEND_URL=https://shop.phoneshopai.example
PUBLIC_SITE_URL=https://shop.phoneshopai.example
API_PUBLIC_URL=https://api.phoneshopai.example
UPLOAD_DIR=/app/uploads
```

All three public URL variables are required absolute HTTP(S) URLs in production.
They must be origins without credentials, paths, queries, or fragments, and
Render rejects loopback hosts. Trailing slashes are normalized. Swagger advertises
`https://api.phoneshopai.example/api`, sitemap entries use the storefront origin,
and uploaded file URLs use the API origin.

Backend `DEPLOYMENT_TARGET` values are `local`, `docker`, `render`, `vercel`,
`netlify`, `serverless`, and `aws-lambda`. Production supports `render` and the
local `docker` stack. Serverless values are recognized but fail startup because
the current upload routes require durable local storage; unknown values also fail.
Actual `VERCEL`, `NETLIFY`, and `AWS_LAMBDA_FUNCTION_NAME` platform markers take
precedence over `DEPLOYMENT_TARGET`, so an explicit Render/Docker value cannot
hide a serverless runtime.

Do not commit bank, SePay, JWT, database, SMTP, or SMS credentials.

## Database and release checks

Use an Atlas replica set/sharded cluster; transactions are required for checkout.
If demo data is needed, set a temporary `SEED_DEMO_PASSWORD` of at least 12
characters in the Render shell, run `npm run seed`, and remove it afterward.

Before release:

```bash
cd backend && npm test
cd ../frontend && npm run lint && npm run test:run && npm run build
```

Then verify `/api/health`, `/api/docs`, checkout, auth, and uploads. Confirm an
uploaded image still exists after a backend redeploy and that `robots.txt`,
`sitemap.xml`, `index.html`, Swagger servers, and browser network requests contain
no `localhost` production URL.
