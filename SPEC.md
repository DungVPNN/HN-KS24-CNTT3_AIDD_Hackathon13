# Đặc tả chức năng – DeskHub Booking (Đề 13)

Tài liệu này mô tả chính xác các quy tắc nghiệp vụ, trường hợp biên, phạm vi không làm và quy tắc tự quyết ở mục 4.3.

## 1. Quy ước chung

- Ngày hệ thống `TODAY = 2026-12-15` lấy từ `DESKHUB_TODAY` qua `BookingService.getToday()`.
- Kỳ thuê tính cả hai đầu: `days(start, end) = end - start + 1`.
- Đơn giữ chỗ khi trạng thái là `RESERVED` hoặc `ACTIVE`.
- Một ngày của khu hết chỗ khi số đơn giữ chỗ có kỳ thuê chứa ngày đó `>= seatCount` của khu.
- Lỗi trả `{ "error": "..." }`: `400` dữ liệu sai, `404` không tìm thấy, `409` vi phạm trạng thái/quy tắc.

## 2. Thiết kế API

| Chức năng | Method & đường dẫn | Request | Response thành công |
|---|---|---|---|
| Danh sách đơn (mở rộng) | `GET /api/bookings?status=&zoneType=&q=` | Query tuỳ chọn | `200 { "bookings": [...] }` |
| Chi tiết đơn + lịch sử | `GET /api/bookings/{id}` | – | `200 { "booking": {...}, "history": [...] }` |
| Tạo đơn (đã có) | `POST /api/bookings` | `CreateBookingRequest` | `201 { "booking": {...} }` |
| Check-in | `POST /api/bookings/{id}/check-in` | không cần body | `200 { "booking": {...} }` |
| Gia hạn | `POST /api/bookings/{id}/extend` | `{ "extraDays": <integer 1..10> }` | `200 { "booking": {...}, "fee": <int>, "history": [...] }` |
| Trả chỗ | `POST /api/bookings/{id}/check-out` | `{ "cardReturned": true\|false }` | `200 { "booking": {...} }` |
| Báo cáo tháng | `GET /api/reports/monthly?month=YYYY-MM` | Query bắt buộc | `200` cấu trúc bên dưới |

Cấu trúc báo cáo tháng:

```json
{
  "month": "2026-11",
  "byZoneType": {
    "OPEN": { "bookingCount": 2, "revenue": 1340000 },
    "QUIET": { "bookingCount": 1, "revenue": 750000 },
    "PRIVATE": { "bookingCount": 1, "revenue": 2100000 }
  },
  "totalBookings": 4,
  "totalRevenue": 4190000
}
```

## 3. Mục 4.1 – Tìm tên khách, lọc loại khu, check-in

### 3.1. Sửa ô tìm tên khách (`q`)

- Cắt khoảng trắng ở hai đầu từ khoá: `q.trim()`.
- So khớp không phân biệt chữ hoa/thường: `customerName.toLowerCase(Locale.ROOT).contains(keyword)`.
- Từ khoá rỗng hoặc toàn dấu cách: không lọc theo tên, trả mọi đơn (vẫn áp dụng `status`/`zoneType` nếu có).
- Ghép được với `status` và `zoneType` (giao của các điều kiện).
- Ví dụ: `q=bui` ra #8, #22; `q= Ly` (có dấu cách đầu) ra #11, #12; `q=   ` ra toàn bộ đơn.

### 3.2. Lọc loại khu (`zoneType`)

- Vắng tham số hoặc chuỗi rỗng `zoneType=`: không lọc theo loại khu.
- Chỉ chấp nhận đúng một trong `OPEN`, `QUIET`, `PRIVATE` (phân biệt hoa thường).
- Giá trị khác (ví dụ `VIP`, `quiet`, `OPEN `) → `400`.
- Ghép được với `status` và `q`.
- Ví dụ: `zoneType=QUIET&status=ACTIVE` ra #6, #8.

### 3.3. Check-in `POST /api/bookings/{id}/check-in`

| Điều kiện | Kết quả |
|---|---|
| Không có đơn `{id}` | `404` |
| Trạng thái đơn khác `RESERVED` (ACTIVE, COMPLETED, CANCELLED) | `409` |
| `TODAY < startDate` hoặc `TODAY > endDate` (không tính hai đầu) | `409` |
| `RESERVED` và `startDate <= TODAY <= endDate` | `200`, trạng thái đổi thành `ACTIVE` |

- Ví dụ: #1 (12-15 → 12-19) check-in được; #4 (bắt đầu 12-18) và #21 (kết thúc 12-13) → `409`; #5 (đang ACTIVE) → `409`; id 999 → `404`.
- Giao diện: đơn `RESERVED` có nút **Check-in**.

## 4. Mục 4.2 – Gia hạn và lịch sử

### 4.1. Kiểm tra `extraDays`

- Request body phải là JSON object có trường `extraDays` là JSON integer (không phải chuỗi, không phải số thập phân kể cả `3.0`, không phải boolean/array/null).
- Giá trị phải từ `1` đến `10` (bao gồm hai đầu).
- Thiếu body, thiếu trường, sai kiểu, `< 1`, `> 10` → `400`.
- Không áp dụng giới hạn 14 ngày khi gia hạn; `newEndDate = endDate + extraDays` ngày.

### 4.2. Điều kiện áp dụng (theo thứ tự kiểm tra trong service)

1. `extraDays` hợp lệ (nếu không → `400`).
2. Không có đơn → `404`.
3. Trạng thái phải là `RESERVED` hoặc `ACTIVE`; `COMPLETED`/`CANCELLED` → `409`.
4. `endDate < TODAY` (đã quá hạn) → `409`; `endDate == TODAY` vẫn được gia hạn.
5. `extensionCount >= 3` (đã gia hạn đủ 3 lần, lần thứ 4) → `409`.
6. Hạn mức 20 ngày của khách (mục 4.3).
7. Khu hết chỗ ở ngày thêm (quy tắc tự quyết, mục 6).

### 4.3. Hạn mức 20 ngày của khách

- Tổng = số ngày của tất cả đơn `RESERVED`/`ACTIVE` cùng `customerName` (so khớp chính xác), trong đó đơn đang gia hạn được tính theo kỳ mới `[startDate, newEndDate]`, các đơn khác tính theo kỳ hiện tại của chúng.
- Không tính đơn `CANCELLED`, `COMPLETED`; không tính trùng đơn đang gia hạn (đơn đang gia hạn chỉ được tính một lần theo kỳ mới).
- Nếu tổng `> 20` → `409`; tổng `== 20` vẫn được phép.
- Ví dụ: Nguyen Minh Anh có #1 (5 ngày) và #7 (10 ngày). #1 thêm 5 ngày: `10 + 10 = 20` → được; #1 thêm 6 ngày: `11 + 10 = 21` → `409`.
- Ví dụ: Ly Hoang Yen có #11 (4 ngày, RESERVED) và #12 (CANCELLED, không tính). #11 thêm 8 ngày: `4 + 8 = 12 <= 20` → được.

### 4.4. Phí gia hạn

- Tính trên giá ngày hiện tại của khu, KHÔNG sửa `zone.dailyRate`:
  - `min(extraDays, 5)` ngày đầu: mỗi ngày `100% * dailyRate`.
  - Phần ngày thêm thứ 6 trở đi: mỗi ngày `round(dailyRate * 0.7)`.
- Công thức: `fee = dailyRate * min(extraDays, 5) + (extraDays > 5 ? round(dailyRate * 0.7) * (extraDays - 5) : 0)`.
- Ví dụ: #10 Open Hall B (100.000/ngày) thêm 8 ngày: `5 * 100.000 + 3 * 70.000 = 710.000`; sau khi gia hạn giá ngày của khu vẫn là `100.000`.

### 4.5. Cập nhật dữ liệu và trả về

- Cập nhật đơn: `endDate = newEndDate`, `extensionCount += 1`, `extensionFee += fee`.
- Ghi một dòng `extension_logs`: `bookingId`, `oldEndDate`, `newEndDate`, `extraDays`, `fee`, `createdAt = TODAY`.
- Trả về `booking` sau khi cập nhật, `fee` của lần này, `history` là mảng toàn bộ dòng lịch sử của đơn theo thứ tự tăng dần `id`.
- Nếu bất kỳ kiểm tra nào thất bại: không thay đổi đơn, không ghi lịch sử (rollback).
- Giao diện: nút **Gia hạn**, nhập số ngày; nút **Lịch sử** xem lịch sử của từng đơn đọc từ MySQL nên tải lại trang vẫn còn.

## 5. Mục 4.3 – Trả chỗ và báo cáo tháng

### 5.1. Trả chỗ `POST /api/bookings/{id}/check-out`

- Request body: `{ "cardReturned": true }` hoặc `{ "cardReturned": false }`.
- Thiếu body, thiếu `cardReturned`, `null`, chuỗi `"abc"`/`"true"`, số `1`/`0` → `400`.
- Không có đơn → `404`.
- Trạng thái khác `ACTIVE` (RESERVED, COMPLETED, CANCELLED) → `409`.
- Số ngày quá hạn `overstayDays = max(0, TODAY - endDate)`; trả trước `endDate` thì quá hạn 0 ngày và không hoàn tiền ngày chưa ngồi.
- `overstayFee = dailyRate * min(overstayDays, 3)` (tối đa tính 3 ngày).
- `cardFee = cardReturned == false ? 200000 : 0`.
- `T = overstayFee + cardFee`; `deposit` là cọc của đơn:
  - Nếu `deposit >= T`: `refundAmount = deposit - T`, `extraCharge = 0`.
  - Nếu `deposit < T`: `extraCharge = T - deposit`, `refundAmount = 0`.
- Cập nhật đơn: `overstayFee`, `cardFee`, `refundAmount`, `extraCharge`, `status = COMPLETED`, `checkoutDate = TODAY`. Trả `{ "booking": {...} }`.
- Ví dụ: #5 (Open Hall B, 100.000/ngày, cọc 200.000, hết kỳ 12-14, quá hạn 1 ngày) trả thẻ: `overstayFee=100.000`, `cardFee=0`, hoàn `100.000`, thu thêm `0`. #6 (180.000/ngày, cọc 500.000, quá hạn 5 ngày) mất thẻ: `overstayFee = 3 * 180.000 = 540.000` (chạm trần 3 ngày), `cardFee=200.000`, `T=740.000`, thu thêm `240.000`, hoàn `0`. #8 (hết kỳ 12-15, quá hạn 0 ngày) trả thẻ: `overstayFee=0`, hoàn đủ cọc 400.000.
- Đơn đã `COMPLETED` không check-in, không gia hạn, không trả chỗ lần nữa → `409`.

### 5.2. Báo cáo tháng `GET /api/reports/monthly?month=YYYY-MM`

- Thiếu `month`, sai định dạng (không đúng `^\d{4}-\d{2}$`), tháng không tồn tại (ví dụ `2026-13`, `2026-00`) → `400`.
- Chỉ lấy đơn `COMPLETED` có `checkoutDate` nằm trong tháng đó (từ ngày 1 đến ngày cuối tháng, không xét ngày thuê).
- Luôn trả đủ ba nhóm `OPEN`, `QUIET`, `PRIVATE`; nhóm không có đơn có `bookingCount = 0`, `revenue = 0`.
- Doanh thu một đơn = `bookingFee + extensionFee + overstayFee + cardFee`.
- Có `totalBookings` = tổng số đơn, `totalRevenue` = tổng doanh thu.
- Ví dụ `month=2026-11`: OPEN 2 đơn / 1.340.000; QUIET 1 đơn / 750.000; PRIVATE 1 đơn / 2.100.000; tổng 4 đơn / 4.190.000.
- Giao diện: chọn tháng và bấm xem báo cáo, hiển thị bảng 3 loại khu + tổng.

## 6. Quy tắc tự quyết – Gia hạn khi khu đã hết chỗ (mục 4.3)

- **Câu hỏi:** Khi các ngày được thêm của một lần gia hạn rơi vào ngày mà khu đã hết chỗ (đủ `seatCount` chỗ đang bị các đơn `RESERVED`/`ACTIVE` khác giữ), có cho phép gia hạn không? Nếu cho thì xử lý chỗ ngồi và tiền ra sao?
- **Quyết định:** **Không cho phép gia hạn.** Kiểm tra từng ngày mới từ `endDate + 1` đến `newEndDate`: nếu tồn tại bất kỳ ngày nào có số đơn `RESERVED`/`ACTIVE` khác trong cùng khu phủ ngày đó `>= seatCount` thì trả `409` với thông báo `"The zone has no free seat on at least one added day"`. Khi bị từ chối: đơn giữ nguyên `endDate`, `extensionCount`, `extensionFee`; không ghi `extension_logs`; không tính phí. Nếu mọi ngày thêm đều còn chỗ: cho phép gia hạn và tính phí theo đúng mục 4.4 (tính theo giá ngày của khu, không phụ thuộc số chỗ còn lại).
- **Lý do:** Nhất quán với quy tắc chặn khu hết chỗ khi tạo đơn, bảo đảm không bán quá số chỗ thực tế (`seatCount` là ràng buộc cứng), tránh tranh chấp chỗ ngồi và dễ kiểm chứng trên mọi bộ dữ liệu.
- **Ca kiểm:** #3 ở Private Booth 1 (`seatCount = 1`, `endDate = 2026-12-16`), #4 đang giữ chỗ `2026-12-18 → 2026-12-22` cùng khu.
  - Gia hạn #3 thêm 2 ngày → ngày thêm `12-17`, `12-18`; ngày `12-18` đã kín bởi #4 → `409`, #3 vẫn `endDate=2026-12-16`, `extensionCount=0`, `extensionFee=0`, không có dòng lịch sử.
  - Gia hạn #3 thêm 1 ngày → ngày thêm `12-17` còn trống → `200`, `endDate=2026-12-17`, `extensionCount=1`, phí `300.000`, có 1 dòng lịch sử.

## 7. Thiết kế bảng `extension_logs`

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | BIGINT AUTO_INCREMENT PK | Khóa chính |
| `booking_id` | BIGINT NOT NULL | FK tới `bookings.id` |
| `old_end_date` | DATE NOT NULL | `endDate` trước gia hạn |
| `new_end_date` | DATE NOT NULL | `endDate` sau gia hạn |
| `extra_days` | INT NOT NULL | Số ngày thêm |
| `fee` | INT NOT NULL | Phí của lần gia hạn này (VND) |
| `created_at` | DATE NOT NULL | Ngày gia hạn (`TODAY`) |

## 8. Phạm vi KHÔNG làm

- Không sửa quy tắc tạo đơn hiện có (giới hạn 14 ngày, kiểm tra ngày, tính `bookingFee`, cọc, chặn hết chỗ).
- Không thêm chức năng huỷ đơn, xoá đơn, sửa đơn, phân quyền/đăng nhập, phân trang, tìm theo trường khác.
- Không đổi / xoá các endpoint `GET /api/zones`, `GET /api/health`, `GET /api/bookings` (chỉ thêm tham số `zoneType`), `POST /api/bookings`; không đổi cấu trúc response cũ.
- Không sửa `sample-agent.diff`.
- Không sửa giá trị `DESKHUB_TODAY`, không đổi cổng 8080/5173, không đổi cấu trúc bảng `zones`, `bookings`, không sửa dữ liệu mẫu trong `init.sql`.
- Không viết cứng id/tên khách/ngày/số tiền của bộ dữ liệu mẫu.
- Không thêm thư viện ngoài nếu không cần thiết.

## 9. Tiêu chí nghiệm thu

- Tất cả endpoint mục 2 trả đúng mã và dữ liệu cho các ca trong mục 3–6.
- Chạy lại `init.sql` rồi khởi động backend: bảng `extension_logs` tồn tại; tạo/gia hạn/trả chỗ phản ánh đúng trong MySQL.
- Frontend build thành công, thao tác được đầy đủ trên giao diện và dữ liệu còn sau khi tải lại trang.
- Các chức năng cũ (tạo đơn, lọc trạng thái, chặn hết chỗ) vẫn hoạt động.
