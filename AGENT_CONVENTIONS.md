# Quy ước dự án cho agent – DeskHub Booking (Đề 13)

Tệp này là quy ước bắt buộc khi giao việc cho agent. Mọi thay đổi phải kiểm chứng được bằng mã nguồn, lệnh chạy và kết quả trả về.

## 1. Phạm vi và kiến trúc

- Ứng dụng gồm 3 phần, phải sửa đồng bộ: Backend Java 17 + Spring Boot 3 (`deskhub-booking/backend`), MySQL 8 (`deskhub-booking/database/init.sql` và bảng lịch sử do JPA tạo), Frontend React + Vite (`deskhub-booking/frontend`).
- Giữ nguyên cấu trúc package hiện có:
  - `controller`: chỉ nhận tham số, gọi service, trả JSON/HTTP status. Không đặt quy tắc nghiệp vụ ở controller.
  - `service`: chứa toàn bộ quy tắc nghiệp vụ, kiểm tra dữ liệu và ném `ApiException`. Các thao tác ghi nhiều bảng (gia hạn + ghi lịch sử) phải có `@Transactional`.
  - `repository`: chỉ truy vấn dữ liệu bằng Spring Data JPA.
  - `model`: ánh xạ đúng bảng/cột trong MySQL.
  - `dto`: kiểu dữ liệu request body. Với trường cần kiểm tra kiểu JSON nghiêm ngặt (`extraDays`, `cardReturned`), dùng `JsonNode` để không bị Jackson tự động ép kiểu.
- Không thêm thư viện mới nếu không thực sự cần; ưu tiên thư viện đã có trong `build.gradle` và `package.json`.

## 2. Đặt tên và định dạng

- Mọi tên tệp, lớp, biến, hàm, bảng, cột mới đặt bằng tiếng Anh có nghĩa (camelCase cho Java/JS, snake_case cho SQL).
- Theo đúng phong cách mã hiện có: Java thụt 2 dấu cách, dùng `getter/setter` thủ công, không Lombok; React dùng function component + hook, gọi API qua `frontend/src/api/bookingsApi.js`.
- API đặt dưới `/api/...`; lỗi luôn có dạng `{ "error": "..." }` với đúng mã:
  - `400`: dữ liệu sai định dạng/kiểu/giá trị.
  - `404`: không tìm thấy tài nguyên.
  - `409`: vi phạm trạng thái hoặc quy tắc nghiệp vụ.
- Không trả stack trace hay thông báo nội bộ của Spring ra client.

## 3. Quy tắc ngày, tiền và dữ liệu

- Ngày hiện tại của hệ thống LUÔN lấy từ `BookingService.getToday()` (đọc `DESKHUB_TODAY`, mặc định `2026-12-15`). Không dùng `LocalDate.now()` trong nghiệp vụ.
- Kỳ thuê tính cả `startDate` và `endDate`; số ngày = `ChronoUnit.DAYS.between(startDate, endDate) + 1`.
- Tiền là số nguyên VND; phép nhân tỉ lệ phần trăm làm tròn đến đồng bằng `Math.round`.
- Không được thay đổi `Zone.dailyRate` (hay bất kỳ trường cấu hình khu nào) trong lúc tính phí gia hạn.
- Cùng khách = cùng `customerName` so khớp chính xác (không trim/không đổi hoa thường khi so khớp hạn mức).
- Chỉ đơn `RESERVED` và `ACTIVE` giữ chỗ. `CANCELLED` và `COMPLETED` không giữ chỗ, không tính vào hạn mức 20 ngày, không được check-in/gia hạn/trả chỗ.
- Không viết cứng id, tên khách, ngày, số tiền hay tên khu của dữ liệu mẫu trong mã nguồn. Mọi giá trị phải đọc từ DB/cấu hình để chạy đúng trên bộ dữ liệu khác của giảng viên.

## 4. Kiểm tra dữ liệu đầu vào

- Tham số boolean (`cardReturned`) chỉ chấp nhận JSON boolean `true`/`false`; thiếu, `null`, chuỗi `"true"`, số `1`/`0` đều trả `400`.
- Tham số số nguyên (`extraDays`) chỉ chấp nhận JSON integer từ 1 đến 10; thiếu, chuỗi, số thập phân (`2.5`, `3.0`), boolean, `null`, ngoài khoảng đều trả `400`.
- Tham số lọc `zoneType` chỉ nhận đúng `OPEN`, `QUIET`, `PRIVATE` (phân biệt hoa thường); giá trị khác (kể cả chuỗi rỗng có chủ đích khác tham số vắng mặt) trả `400`.
- Tham số `month` của báo cáo phải đúng dạng `YYYY-MM` và là tháng hợp lệ; thiếu hoặc sai trả `400`.
- Từ khoá tìm tên `q`: cắt khoảng trắng hai đầu, so khớp không phân biệt hoa thường bằng `toLowerCase(Locale.ROOT)`; rỗng hoặc toàn khoảng trắng thì bỏ lọc tên.

## 5. Cơ sở dữ liệu

- Giữ nguyên cấu trúc bảng `zones`, `bookings` và 22 đơn mẫu trong `init.sql`.
- Bảng lịch sử gia hạn tên `extension_logs`, do entity `ExtensionLog` ánh xạ (`spring.jpa.hibernate.ddl-auto=update` tự tạo nếu chưa có). `init.sql` cũng khai báo bảng này để chạy lại CSDL là có ngay.
- Cột bảng `extension_logs`: `id`, `booking_id`, `old_end_date`, `new_end_date`, `extra_days`, `fee`, `created_at` (ngày gia hạn = TODAY).
- Không sửa giá trị `DESKHUB_TODAY` trong `.env`.

## 6. Frontend

- Mọi thao tác phải gọi API thật, không giữ trạng thái nghiệp vụ chỉ trong state React; tải lại trang phải thấy dữ liệu mới từ MySQL.
- Lỗi API hiển thị ở banner lỗi; thành công hiển thị banner thành công.
- Không để lỗi đỏ trên Console trình duyệt; `npm run build` trong `frontend/` phải thành công.
- Không phá các chức năng sẵn có: tạo đơn, lọc trạng thái, danh sách khu.

## 7. Giới hạn được phép sửa

- Được sửa/thêm trong: `deskhub-booking/backend/src`, `deskhub-booking/database/init.sql`, `deskhub-booking/frontend/src`, các tệp tài liệu ở thư mục gốc repo, `submission.md`.
- KHÔNG sửa `sample-agent.diff`.
- KHÔNG commit `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`, `frontend/dist/`.
- KHÔNG tự ý đổi cổng, đổi tên endpoint cũ, đổi cấu trúc response cũ (chỉ được thêm trường mới như `zoneType` trong danh sách đơn).

## 8. Git và bàn giao

- Commit đầu tiên là starter-kit chưa sửa (đã có).
- Mỗi bước công việc có ít nhất một commit riêng, thông điệp rõ ràng; sau khi xong phải `git status` sạch.
- Trước khi kết thúc: chạy `npm run build`, chạy lại backend với `init.sql` gốc, ghi kết quả chạy thật vào `submission.md`, ghi `git log --oneline`, `git diff --stat <commit đầu> HEAD`, `git status`.
- Không chép lời agent mô tả; bằng chứng phải là lệnh và kết quả thực tế chạy được.
