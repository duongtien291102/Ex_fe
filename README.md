# Ex_fe — Frontend React + TypeScript cho BáoGiá AI

Giao diện web **React + TypeScript (Vite)** kết nối với Backend FastAPI (`Ex_be`):
- Đăng nhập phân quyền (**Admin tổng** & **Nhân viên / Khách**).
- **3 luồng nhập liệu**: Dán tin nhắn số lượng, tải sơ đồ nguyên lý, hoặc chụp ảnh giấy tờ ngoài trực tiếp bằng camera.
- **Đa sheet (Multi-Sheet)**: quản lý nhiều sheet trong một bảng báo giá, chọn nhiều sheet khi import kho bảng giá, và đổ dữ liệu trực tiếp vào file `.xlsx` nhiều sheet có sẵn.
- **Khu vực Quản trị Admin tổng**: sửa trực tiếp mọi báo giá khi nhập sai, duyệt khóa sổ / yêu cầu sửa, quản lý tài khoản và xem Nhật ký kiểm soát (Audit Log).

## Cài đặt & chạy cục bộ

```bash
npm install
cp .env.example .env        # Chỉnh VITE_API_BASE_URL nếu BE chạy ở host/port khác
npm run dev
```

- Giao diện mặc định: `http://localhost:5173`
- Backend repository: https://github.com/duongtien291102/Ex_be
