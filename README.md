# 📅 Lịch Nội Bộ

Ứng dụng quản lý lịch nội bộ, lấy dữ liệu từ Google Sheet, phân quyền theo tài khoản.

---

## 🚀 Deploy lên Vercel (5 bước)

### Bước 1 — Cài Node.js
Tải tại https://nodejs.org (chọn LTS)

### Bước 2 — Giải nén & cài dependencies
```bash
cd lich-noi-bo
npm install
```

### Bước 3 — Chạy thử local
```bash
npm start
# → Mở http://localhost:3000
```

### Bước 4 — Deploy Vercel
```bash
npm install -g vercel
vercel login          # đăng nhập / tạo tài khoản Vercel
vercel                # deploy lần đầu → làm theo hướng dẫn
```

Sau khi deploy, Vercel trả về link dạng:
`https://lich-noi-bo-xxx.vercel.app`

### Bước 5 — Deploy lại khi cập nhật code
```bash
vercel --prod
```

---

## 📊 Cấu trúc Google Sheet

Sheet cần **2 tab**:

### Tab `users` — Danh sách người dùng
| name | role | password |
|---|---|---|
| Nguyễn Văn A | admin | admin123 |
| Trần Thị B | member | 1234 |
| Dev Team | member | |

- `role`: `admin` hoặc `member`
- `password`: bỏ trống = không cần mật khẩu

### Tab `calendar` — Dữ liệu lịch
| date | title | startTime | endTime | description | category | assignee |
|---|---|---|---|---|---|---|
| 2026-03-15 | Họp Q1 | 09:00 | 10:00 | Nội dung | meeting | All Team |
| 2026-03-16 | 1-on-1 | 14:00 | 15:00 | Review | important | Nguyễn Văn A |

- `date`: định dạng YYYY-MM-DD
- `category`: meeting / important / deadline / event / routine / hr / training
- `assignee`: tên người dùng, nhiều người dùng dấu phẩy `"A, B"`, dùng `All Team` để tất cả đều thấy

### Bật public cho Sheet
**Share → Anyone with the link → Viewer**

---

## 🔑 Phân quyền

- **Admin**: thấy tất cả sự kiện + có nút ⚙ cấu hình Sheet
- **Member**: chỉ thấy sự kiện gắn tên mình hoặc `All Team`
- Config Sheet được lưu vào `localStorage` trình duyệt

---

## 🛠 Cấu trúc project

```
lich-noi-bo/
├── public/
│   └── index.html
├── src/
│   ├── index.js       ← entry point
│   └── App.js         ← toàn bộ app
├── package.json
├── vercel.json
└── README.md
```
