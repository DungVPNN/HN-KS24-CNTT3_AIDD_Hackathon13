# Kế hoạch chia việc cho agent – DeskHub Booking (Đề 13)

Mỗi bước nhỏ đều có cách kiểm chứng bằng lệnh chạy thật. Không chuyển bước khi bước trước chưa đạt.

## Bước 0. Chuẩn bị môi trường

- Việc làm: cập nhật `deskhub-booking/.env` (`DB_PASSWORD` của MySQL local), nạp `database/init.sql`, xác nhận Java 17 cho `gradlew`.
- Kiểm chứng: `mysql ... -e "USE deskhub_db; SELECT COUNT(*) FROM bookings;"` ra 22; `GET /api/health` ra `"today":"2026-12-15"`; `GET /api/zones` ra 6 khu.

## Bước 1. Tài liệu trước khi giao việc

- Việc làm: tạo `AGENT_CONVENTIONS.md`, `SPEC.md` (gồm quy tắc tự quyết mục 6), `PLAN.md`; commit riêng.
- Kiểm chứng: `git show --stat HEAD` chỉ gồm 3 tệp tài liệu; `SPEC.md` có đủ câu hỏi, quyết định, lý do, ca kiểm cho gia hạn khi khu hết chỗ.

## Bước 2. Backend mục 4.1

- Việc làm:
  - Sửa `listBookings`: chuẩn hoá `q` (trim + lowercase), thêm lọc `zoneType` hợp lệ/`400`.
  - Thêm `POST /api/bookings/{id}/check-in` và `GET /api/bookings/{id}`.
- Kiểm chứng (curl):
  - `q=bui` ra #8, #22; `q=%20Ly` ra #11, #12; `q=%20%20` ra 22 đơn; `q=bui&status=COMPLETED` ra #22.
  - `zoneType=QUIET&status=ACTIVE` ra #6, #8; `zoneType=VIP` → 400.
  - Check-in #1 → 200 ACTIVE; #1 lần 2 → 409; #4, #21 → 409; #999 → 404.
- Commit: `feat(backend): fix search, add zone type filter and check-in`.

## Bước 3. Backend mục 4.2

- Việc làm:
  - Thêm entity/repository `ExtensionLog` ánh xạ `extension_logs`; khai báo bảng trong `init.sql`.
  - Thêm `POST /api/bookings/{id}/extend`: kiểm tra `extraDays` nghiêm ngặt bằng `JsonNode`, trạng thái, quá hạn, số lần, hạn mức 20 ngày, khu hết chỗ theo quy tắc tự quyết; tính phí không đổi `dailyRate`; ghi log trong transaction; trả `booking`, `fee`, `history`.
- Kiểm chứng (curl + MySQL):
  - #10 thêm 8 ngày → phí 710.000, endDate 2026-12-28, `zones.daily_rate` của khu 2 vẫn 100000.
  - #1 thêm 5 ngày → 200 (tổng 20); reset, #1 thêm 6 ngày → 409.
  - #11 thêm 8 ngày → 200 (bỏ qua #12 CANCELLED).
  - #9 (đã 3 lần) thêm 1 ngày → 409; #5 (quá hạn 12-14) → 409; #13 (COMPLETED) → 409; #999 → 404.
  - `extraDays` thiếu/`"3"`/`2.5`/`0`/`11` → 400.
  - #3 thêm 2 ngày → 409 (12-18 kín bởi #4), không đổi đơn/không có log; #3 thêm 1 ngày → 200, phí 300.000.
  - Kiểm tra bảng `extension_logs` có dòng tương ứng; `GET /api/bookings/{id}` trả lịch sử sau khi gọi lại.
- Commit: `feat(backend): add booking extension with fee and history log`.

## Bước 4. Backend mục 4.3

- Việc làm:
  - Thêm `CheckoutRequest` (JsonNode boolean), `POST /api/bookings/{id}/check-out` tính quá hạn (trần 3 ngày), phí thẻ, hoàn cọc/thu thêm, cập nhật COMPLETED + `checkoutDate`.
  - Thêm `ReportController` + service báo cáo tháng, kiểm tra `month`, gom theo `ZoneType`, doanh thu 4 khoản.
- Kiểm chứng (curl + MySQL):
  - #5 `cardReturned=true` → quá hạn 1 ngày, hoàn 100.000; #6 `false` → quá hạn 5 ngày tính 3 ngày 540.000 + thẻ 200.000, thu thêm 240.000; #8 `true` → quá hạn 0, hoàn 400.000.
  - Thiếu `cardReturned`, `"abc"`, `1` → 400; #1 (RESERVED) → 409; #999 → 404; sau COMPLETED check-in/gia hạn/trả chỗ lại → 409.
  - `month=2026-11` → OPEN 2/1.340.000, QUIET 1/750.000, PRIVATE 1/2.100.000, tổng 4/4.190.000; `month=2026-13`, thiếu month, `2026-1` → 400.
- Commit: `feat(backend): add checkout and monthly revenue report`.

## Bước 5. Frontend

- Việc làm:
  - Mở rộng `bookingsApi.js`: `zoneType`, check-in, extend, checkout, chi tiết lịch sử, báo cáo tháng.
  - `App.jsx`: ô chọn loại khu; nút Check-in (RESERVED), Gia hạn + nhập số ngày, Trả chỗ + chọn đã trả thẻ/mất thẻ, xem lịch sử từng đơn; thẻ báo cáo tháng; banner kết quả/lỗi.
  - `styles.css`: bố cục gọn cho các nút/khối mới.
- Kiểm chứng: `npm run build` không lỗi; chạy `npm run dev` cùng backend, thao tác thử các nút và tải lại trang dữ liệu vẫn còn; không có lỗi đỏ Console.
- Commit: `feat(frontend): add zone filter, booking actions, history and monthly report`.

## Bước 6. Phản biện mã agent (mục 4.4)

- Việc làm: điền bảng mục 5 `submission.md` với đúng 3 lỗi trong `sample-agent.diff`: đoạn mã lỗi, hậu quả + ví dụ dữ liệu mẫu, cách sửa.
- Kiểm chứng: đối chiếu từng dòng diff; không sửa `sample-agent.diff`.

## Bước 7. Bằng chứng, git và bàn giao (mục 4.5)

- Việc làm:
  - Chạy lại `init.sql` gốc, khởi động backend, chạy lại toàn bộ ca kiểm chứng thật và dán nguyên lệnh + kết quả vào mục 2–4 `submission.md`.
  - Điền mục 1 (đường dẫn tài liệu + mục quy tắc tự quyết), mục 6 (`git log --oneline`, `git diff --stat <commit đầu> HEAD`, `git status`, `npm run build`, nhận xét phạm vi sửa).
- Kiểm chứng cuối: `npm run build` thành công; `git status` sạch; không có `.env`, `build/`, `.gradle/`, `node_modules/` trong lịch sử commit; ít nhất 3 commit sau commit starter-kit.
- Commit cuối: `docs: complete submission with real run evidence`.
