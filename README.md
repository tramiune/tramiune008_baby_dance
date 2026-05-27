# Em Bé Nhảy — embenhay.cloud

Web mobile cho **mẹ bầu / mẹ bỉm VN**: trang chủ là **danh sách mẫu video** → chạm chọn → tải ảnh bé → nạp xu VietQR.

## Cấu hình (điền sau)

1. Copy `public/app-config.example.js` → sửa trực tiếp `public/app-config.js` (hoặc điền vào file example rồi export).
2. Firebase: tạo project, bật Auth Google + Firestore.
3. Cloudflare: `wrangler secret put FIREBASE_SERVICE_ACCOUNT` (JSON service account).
4. R2: worker upload URL + `R2_TEMPLATES_URL` trong `wrangler.jsonc`.
5. Casso webhook → `https://<domain>/api/casso-webhook`.
6. Ngân hàng: `bank.accountNo` trong app-config.

## Chạy local

```bash
npm install
npm start          # static: http://localhost:8080
npm run dev        # worker + assets
```

## Đã bỏ (không còn trong repo)

- Đa ngôn ngữ, PayPal, referral, admin panel, bot Python, EmailJS, TikTok pixel
- Trang pháp lý / hướng dẫn phụ

## Firestore

- `users` — `coins`, `email`, `displayName`
- `orders` — `characterImageLink`, `referenceVideoLink`, `status`, `resultLink`
- `topups` — VietQR pending/approved (Casso webhook)

Xử lý video (bot / API bên thứ 3) bạn gắn sau — đơn tạo với `status: pending`.
