# PHIẾU NỘP BÀI – HACKATHON 01

- **Mã đề:** 13
- **Họ và tên:**
- **Lớp:** HN-KS24-CNTT3
- **Link repository GitHub:** https://github.com/DungVPNN/HN-KS24-CNTT3_AIDD_Hackathon13
- **Hệ điều hành:** Windows 11
- **Phiên bản Java, Node.js:** Java 17.0.18 (Microsoft Build), Node.js v22.20.0, MySQL 8.0.44

---

## 1. Tài liệu chuẩn bị trước khi giao việc cho agent (mục 4.5)

Ghi đường dẫn các tệp quy ước dự án, đặc tả và kế hoạch trong repository (giảng viên chấm trực tiếp trên các tệp này). Ghi rõ tệp và mục chứa quyết định của bạn về trường hợp gia hạn khi khu đã hết chỗ (mục 4.3):

```text
- Quy ước dự án cho agent: AGENT_CONVENTIONS.md
  (mục 1 kiến trúc/phân lớp, mục 2 đặt tên và định dạng lỗi, mục 3 ngày/tiền/dữ liệu,
   mục 4 kiểm tra đầu vào nghiêm ngặt, mục 5 CSDL và bảng extension_logs, mục 6 frontend,
   mục 7 phạm vi được sửa, mục 8 git và bàn giao).
- Đặc tả: SPEC.md
  (mục 2 thiết kế API; mục 3–5 quy tắc, ví dụ và trường hợp biên của 4.1, 4.2, 4.3;
   mục 7 bảng extension_logs; mục 8 phạm vi KHÔNG làm; mục 9 tiêu chí nghiệm thu).
- Kế hoạch chia việc: PLAN.md
  (bước 0 chuẩn bị môi trường; bước 1 tài liệu; bước 2 backend 4.1; bước 3 backend 4.2;
   bước 4 backend 4.3; bước 5 frontend; bước 6 phản biện sample-agent.diff;
   bước 7 bằng chứng, git, bàn giao; mỗi bước đều có cách kiểm chứng bằng lệnh chạy thật).
- Quyết định trường hợp gia hạn khi khu đã hết chỗ (mục 4.3): ghi tại SPEC.md
  MỤC 6 – "Quy tắc tự quyết – Gia hạn khi khu đã hết chỗ (mục 4.3)".
  Quyết định: KHÔNG cho gia hạn; nếu có bất kỳ ngày nào trong các ngày thêm
  (endDate+1 .. newEndDate) đã đủ seatCount đơn RESERVED/ACTIVE khác của cùng khu thì
  trả 409 "The zone has no free seat on at least one added day", giữ nguyên đơn và
  không ghi lịch sử/không tính phí; nếu mọi ngày thêm còn chỗ thì cho gia hạn và tính
  phí bình thường. Lý do và ca kiểm (#3 thêm 2 ngày → 409; #3 thêm 1 ngày → 200, phí
  300.000) ghi trong cùng mục 6 của SPEC.md. Mã thực hiện:
  BookingService.isZoneFullForExtensionDays() và lời gọi trong BookingService.extendBooking().
```

---

## 2. Bằng chứng chạy thật – mục 4.1 (Tìm tên khách, lọc loại khu, check-in)

CSDL được nạp lại từ `database/init.sql` gốc, backend chạy bằng `.\gradlew.bat bootRun` (Java 17). Các lệnh dưới đây chạy thật bằng PowerShell/curl.exe; kết quả là tóm tắt các trường chính parsed từ JSON trả về (riêng lỗi giữ nguyên `error`).

```shell
curl.exe -s "http://localhost:8080/api/bookings?q=bui"
curl.exe -s "http://localhost:8080/api/bookings?q=%20Ly"
curl.exe -s "http://localhost:8080/api/bookings?q=%20%20%20"
curl.exe -s "http://localhost:8080/api/bookings?q=BUi&status=COMPLETED"
curl.exe -s "http://localhost:8080/api/bookings?zoneType=QUIET&status=ACTIVE"
curl.exe -s "http://localhost:8080/api/bookings?zoneType=QUIET&q=bui"
curl.exe -s "http://localhost:8080/api/bookings?zoneType=VIP"
curl.exe -s -X POST "http://localhost:8080/api/bookings/1/check-in"
curl.exe -s -X POST "http://localhost:8080/api/bookings/1/check-in"
curl.exe -s -X POST "http://localhost:8080/api/bookings/4/check-in"
curl.exe -s -X POST "http://localhost:8080/api/bookings/21/check-in"
curl.exe -s -X POST "http://localhost:8080/api/bookings/999/check-in"
```

```text
q=bui                          -> HTTP 200 | count=2 ids=[8,22]
q=' Ly' (URL ?q=%20Ly)         -> HTTP 200 | count=2 ids=[11,12]
q='   ' (URL ?q=%20%20%20)     -> HTTP 200 | count=22 ids=[1..22] (không lọc tên)
q=BUi&status=COMPLETED         -> HTTP 200 | count=1 ids=[22]
zoneType=QUIET&status=ACTIVE   -> HTTP 200 | count=2 ids=[6,8]
zoneType=QUIET&q=bui           -> HTTP 200 | count=1 ids=[8]
zoneType=VIP                   -> HTTP 400 | error="Invalid zoneType filter"
POST /api/bookings/1/check-in  -> HTTP 200 | booking=#1 customer=Nguyen Minh Anh status=ACTIVE start=2026-12-15 end=2026-12-19
POST /api/bookings/1/check-in  -> HTTP 409 | error="Only RESERVED bookings can be checked in"
POST /api/bookings/4/check-in  -> HTTP 409 | error="Check-in is only allowed during the booking period"
POST /api/bookings/21/check-in -> HTTP 409 | error="Check-in is only allowed during the booking period"
POST /api/bookings/999/check-in-> HTTP 404 | error="Booking not found"
```

---

## 3. Bằng chứng chạy thật – mục 4.2 (Gia hạn và lịch sử)

```shell
curl.exe -s -X POST "http://localhost:8080/api/bookings/2/extend" -H "Content-Type: application/json" -d '{\"extraDays\":3}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/10/extend" -H "Content-Type: application/json" -d '{\"extraDays\":8}'
curl.exe -s "http://localhost:8080/api/zones"
curl.exe -s "http://localhost:8080/api/bookings/10"
curl.exe -s -X POST "http://localhost:8080/api/bookings/1/extend" -H "Content-Type: application/json" -d '{\"extraDays\":6}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/1/extend" -H "Content-Type: application/json" -d '{\"extraDays\":5}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/11/extend" -H "Content-Type: application/json" -d '{\"extraDays\":8}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/9/extend" -H "Content-Type: application/json" -d '{\"extraDays\":1}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/5/extend" -H "Content-Type: application/json" -d '{\"extraDays\":1}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/13/extend" -H "Content-Type: application/json" -d '{\"extraDays\":1}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/12/extend" -H "Content-Type: application/json" -d '{\"extraDays\":1}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/999/extend" -H "Content-Type: application/json" -d '{\"extraDays\":1}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/2/extend"
curl.exe -s -X POST "http://localhost:8080/api/bookings/2/extend" -H "Content-Type: application/json" -d '{}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/2/extend" -H "Content-Type: application/json" -d '{\"extraDays\":\"3\"}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/2/extend" -H "Content-Type: application/json" -d '{\"extraDays\":2.5}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/2/extend" -H "Content-Type: application/json" -d '{\"extraDays\":3.0}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/2/extend" -H "Content-Type: application/json" -d '{\"extraDays\":0}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/2/extend" -H "Content-Type: application/json" -d '{\"extraDays\":11}'
```

```text
#2 thêm 3 ngày (150.000/ngày):
HTTP 200 | booking=#2 Tran Quoc Bao status=RESERVED end=2026-12-23 extCount=1 extFee=450000 fee=450000
           historyCount=1 [old=2026-12-20,new=2026-12-23,days=3,fee=450000,at=2026-12-15]

#10 thêm 8 ngày (Open Hall B 100.000/ngày):
HTTP 200 | booking=#10 Ngo Bao Chau status=ACTIVE end=2026-12-28 extCount=1 extFee=710000 fee=710000
           historyCount=1 [old=2026-12-20,new=2026-12-28,days=8,fee=710000,at=2026-12-15]

GET /api/zones sau gia hạn #10:
HTTP 200 | 1:Open Hall A=120000; 2:Open Hall B=100000; 3:Quiet Room 1=150000;
           4:Quiet Room 2=180000; 5:Private Booth 1=300000; 6:Private Booth 2=250000
           (giá ngày khu 2 vẫn 100.000, không bị thay đổi)

GET /api/bookings/10 (lịch sử đọc từ MySQL):
HTTP 200 | booking=#10 Ngo Bao Chau end=2026-12-28 extCount=1 extFee=710000
           historyCount=1 [old=2026-12-20,new=2026-12-28,days=8,fee=710000,at=2026-12-15]

#1 (Nguyen Minh Anh) thêm 6 ngày: 11 + 10 = 21 > 20
HTTP 409 | error="Customer would hold more than 20 days of bookings"

#1 thêm 5 ngày: 10 + 10 = 20 (đúng hạn mức vẫn được)
HTTP 200 | booking=#1 Nguyen Minh Anh status=ACTIVE end=2026-12-24 extCount=1 extFee=600000 fee=600000
           historyCount=1 [old=2026-12-19,new=2026-12-24,days=5,fee=600000,at=2026-12-15]

#11 (Ly Hoang Yen, có #12 đã CANCELLED) thêm 8 ngày: chỉ tính 4+8=12
HTTP 200 | booking=#11 Ly Hoang Yen status=RESERVED end=2026-12-27 extCount=1 extFee=1278000 fee=1278000
           historyCount=1 [old=2026-12-19,new=2026-12-27,days=8,fee=1278000,at=2026-12-15]

#9 (đã gia hạn 3 lần) thêm 1 ngày -> lần thứ 4
HTTP 409 | error="Maximum extension limit (3) reached"

#5 quá hạn (endDate 2026-12-14 < TODAY 2026-12-15)
HTTP 409 | error="Booking is overdue; check it out instead of extending"

#13 COMPLETED
HTTP 409 | error="Only RESERVED or ACTIVE bookings can be extended"

#12 CANCELLED
HTTP 409 | error="Only RESERVED or ACTIVE bookings can be extended"

#999 không tồn tại
HTTP 404 | error="Booking not found"

Thiếu body                                   -> HTTP 400 | error="extraDays must be a whole number from 1 to 10"
Thiếu extraDays (body {})                    -> HTTP 400 | error="extraDays must be a whole number from 1 to 10"
extraDays="3" (chuỗi)                        -> HTTP 400 | error="extraDays must be a whole number from 1 to 10"
extraDays=2.5                                -> HTTP 400 | error="extraDays must be a whole number from 1 to 10"
extraDays=3.0                                -> HTTP 400 | error="extraDays must be a whole number from 1 to 10"
extraDays=0                                  -> HTTP 400 | error="extraDays must be a whole number from 1 to 10"
extraDays=11                                 -> HTTP 400 | error="extraDays must be a whole number from 1 to 10"
```

Kiểm tra trực tiếp MySQL sau khi chạy (bảng lịch sử lưu thật, giá khu không đổi):

```text
mysql> SELECT id,name,daily_rate FROM zones;
1 Open Hall A 120000 | 2 Open Hall B 100000 | 3 Quiet Room 1 150000
4 Quiet Room 2 180000 | 5 Private Booth 1 300000 | 6 Private Booth 2 250000

mysql> SELECT id,booking_id,old_end_date,new_end_date,extra_days,fee,created_at FROM extension_logs ORDER BY id;
1 2  2026-12-20 2026-12-23 3 450000 2026-12-15
2 10 2026-12-20 2026-12-28 8 710000 2026-12-15
3 1  2026-12-19 2026-12-24 5 600000 2026-12-15
4 11 2026-12-19 2026-12-27 8 1278000 2026-12-15
5 3  2026-12-16 2026-12-17 1 300000 2026-12-15   (dòng của ca khu hết chỗ ở mục 4)
```

---

## 4. Bằng chứng chạy thật – mục 4.3 (Trả chỗ và báo cáo)

```shell
# Quy tắc tự quyết: gia hạn khi khu đã hết chỗ (#3 Private Booth 1, seatCount=1; #4 giữ 12-18..12-22)
curl.exe -s -X POST "http://localhost:8080/api/bookings/3/extend" -H "Content-Type: application/json" -d '{\"extraDays\":2}'
curl.exe -s "http://localhost:8080/api/bookings/3"
curl.exe -s -X POST "http://localhost:8080/api/bookings/3/extend" -H "Content-Type: application/json" -d '{\"extraDays\":1}'

# Trả chỗ: thiếu/sai cardReturned, sai trạng thái, không tồn tại
curl.exe -s -X POST "http://localhost:8080/api/bookings/5/check-out"
curl.exe -s -X POST "http://localhost:8080/api/bookings/5/check-out" -H "Content-Type: application/json" -d '{}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/5/check-out" -H "Content-Type: application/json" -d '{\"cardReturned\":\"abc\"}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/5/check-out" -H "Content-Type: application/json" -d '{\"cardReturned\":\"true\"}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/4/check-out" -H "Content-Type: application/json" -d '{\"cardReturned\":true}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/999/check-out" -H "Content-Type: application/json" -d '{\"cardReturned\":true}'

# Các ca tính tiền trả chỗ
curl.exe -s -X POST "http://localhost:8080/api/bookings/5/check-out" -H "Content-Type: application/json" -d '{\"cardReturned\":true}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/6/check-out" -H "Content-Type: application/json" -d '{\"cardReturned\":false}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/8/check-out" -H "Content-Type: application/json" -d '{\"cardReturned\":true}'
curl.exe -s -X POST "http://localhost:8080/api/bookings/3/check-out" -H "Content-Type: application/json" -d '{\"cardReturned\":false}'

# Sau COMPLETED không check-in / gia hạn được
curl.exe -s -X POST "http://localhost:8080/api/bookings/5/check-in"
curl.exe -s -X POST "http://localhost:8080/api/bookings/5/extend" -H "Content-Type: application/json" -d '{\"extraDays\":1}'

# Báo cáo tháng
curl.exe -s "http://localhost:8080/api/reports/monthly?month=2026-11"
curl.exe -s "http://localhost:8080/api/reports/monthly?month=2026-12"
curl.exe -s "http://localhost:8080/api/reports/monthly"
curl.exe -s "http://localhost:8080/api/reports/monthly?month=2026-13"
curl.exe -s "http://localhost:8080/api/reports/monthly?month=2026-1"
```

```text
#3 thêm 2 ngày (12-18 đã kín bởi #4) -> HTTP 409
error="The zone has no free seat on at least one added day"
GET /api/bookings/3 sau khi bị từ chối -> HTTP 200
booking=#3 Pham Gia Huy status=ACTIVE end=2026-12-16 extCount=0 extFee=0 historyCount=0 []
#3 thêm 1 ngày (12-17 còn trống) -> HTTP 200
booking=#3 Pham Gia Huy status=ACTIVE end=2026-12-17 extCount=1 extFee=300000 fee=300000
historyCount=1 [old=2026-12-16,new=2026-12-17,days=1,fee=300000,at=2026-12-15]

Tra cho thieu body                    -> HTTP 400 | error="cardReturned is required and must be true or false"
Tra cho thieu cardReturned ({})       -> HTTP 400 | error="cardReturned is required and must be true or false"
cardReturned="abc"                    -> HTTP 400 | error="cardReturned is required and must be true or false"
cardReturned="true" (chuỗi)           -> HTTP 400 | error="cardReturned is required and must be true or false"
#4 (RESERVED, chưa check-in)          -> HTTP 409 | error="Only ACTIVE bookings can be checked out"
#999 không tồn tại                    -> HTTP 404 | error="Booking not found"

#5 quá hạn 1 ngày (end 12-14, TODAY 12-15; 100.000/ngày, cọc 200.000), trả thẻ:
HTTP 200 | booking=#5 Vo Lan Chi status=COMPLETED overstayFee=100000 cardFee=0
           refund=100000 extraCharge=0 checkoutDate=2026-12-15

#6 quá hạn 5 ngày (chỉ tính tối đa 3 ngày; 180.000/ngày, cọc 500.000), mất thẻ:
HTTP 200 | booking=#6 Hoang Duc Anh status=COMPLETED overstayFee=540000 cardFee=200000
           refund=0 extraCharge=240000 checkoutDate=2026-12-15

#8 đúng hạn (end 12-15, cọc 400.000), trả thẻ:
HTTP 200 | booking=#8 Bui Thanh Mai status=COMPLETED overstayFee=0 cardFee=0
           refund=400000 extraCharge=0 checkoutDate=2026-12-15

#3 trả trước endDate (end 12-17), mất thẻ (cọc 800.000):
HTTP 200 | booking=#3 Pham Gia Huy status=COMPLETED end=2026-12-17 extCount=1 extFee=300000
           overstayFee=0 cardFee=200000 refund=600000 extraCharge=0 checkoutDate=2026-12-15

#5 sau COMPLETED check-in -> HTTP 409 | error="Only RESERVED bookings can be checked in"
#5 sau COMPLETED gia hạn   -> HTTP 409 | error="Only RESERVED or ACTIVE bookings can be extended"

Báo cáo month=2026-11 -> HTTP 200
{"month":"2026-11","byZoneType":{"OPEN":{"bookingCount":2,"revenue":1340000},
 "QUIET":{"bookingCount":1,"revenue":750000},"PRIVATE":{"bookingCount":1,"revenue":2100000}},
 "totalBookings":4,"totalRevenue":4190000}

Báo cáo month=2026-12 (sau các lần trả chỗ hôm nay 12-15) -> HTTP 200
{"month":"2026-12","byZoneType":{"OPEN":{"bookingCount":2,"revenue":1300000},
 "QUIET":{"bookingCount":3,"revenue":4190000},"PRIVATE":{"bookingCount":2,"revenue":4600000}},
 "totalBookings":7,"totalRevenue":10090000}

Thiếu month        -> HTTP 400 | error="month must be in YYYY-MM format"
month=2026-13      -> HTTP 400 | error="month is not a valid calendar month"
month=2026-1       -> HTTP 400 | error="month must be in YYYY-MM format"
```

Đối chiếu MySQL sau khi trả chỗ:

```text
id end_date   extension_count extension_fee status    overstay_fee card_fee refund_amount extra_charge checkout_date
1  2026-12-24 1               600000        ACTIVE    0            0        0             0            NULL
2  2026-12-23 1               450000        RESERVED  0            0        0             0            NULL
3  2026-12-17 1               300000        COMPLETED 0            200000   600000        0            2026-12-15
5  2026-12-14 0               0             COMPLETED 100000       0        100000        0            2026-12-15
6  2026-12-10 0               0             COMPLETED 540000       200000   0             240000      2026-12-15
8  2026-12-15 0               0             COMPLETED 0            0        400000        0            2026-12-15
10 2026-12-28 1               710000        ACTIVE    0            0        0             0            NULL
11 2026-12-27 1               1278000       RESERVED  0            0        0             0            NULL
```

---

## 5. Phản biện mã agent – mục 4.4 (`sample-agent.diff`)

| STT | Đoạn mã lỗi | Hậu quả khi chạy thật (ví dụ bằng dữ liệu mẫu) | Cách sửa đúng |
|---|---|---|---|
| 1 | Trong `BookingService.calculateExtensionFee`: `zone.setDailyRate((int) Math.round(zone.getDailyRate() * 0.7));` | Làm thay đổi `dailyRate` của entity `Zone` đang được quản lý trong transaction nên bị ghi xuống bảng `zones`, vi phạm quy tắc "Gia hạn không được làm thay đổi giá ngày của khu". VD #10 Open Hall B 100.000/ngày thêm 8 ngày: lần này tính đúng 710.000 nhưng sau đó `zones.daily_rate` của khu 2 bị đổi thành 70.000; lần gia hạn sau chỉ còn 5×70.000 + 3×49.000, tạo đơn mới tính `bookingFee` theo 70.000 và trả chỗ tính `overstayFee` theo 70.000 (sai toàn bộ các giao dịch sau). | Không gọi setter trên `zone`; dùng biến cục bộ: `int discountedRate = (int) Math.round(dailyRate * 0.7); fee += discountedRate * (extraDays - 5);` với `dailyRate = zone.getDailyRate()` lấy một lần. (Đã làm đúng trong `BookingService.calculateExtensionFee`.) |
| 2 | Trong `BookingService.heldDaysOfOtherBookings`: `bookingRepository.findByCustomerNameAndStatusNot(booking.getCustomerName(), BookingStatus.COMPLETED)` | Query chỉ loại `COMPLETED` nên vẫn cộng cả đơn `CANCELLED` vào hạn mức 20 ngày, trái quy tắc "Đơn CANCELLED, COMPLETED không cộng vào". VD Ly Hoang Yen có #11 (4 ngày, RESERVED) và #12 (12 ngày, CANCELLED). Gia hạn #11 thêm 8 ngày đúng phải tính 4+8=12 ≤ 20 và được phép; mã agent cộng thêm 12 ngày của #12 nên ra 4+12+12=28 > 20 và trả 409 oan. | Đổi sang chỉ lấy đơn đang giữ chỗ: `findByCustomerNameAndStatusIn(customerName, List.of(BookingStatus.RESERVED, BookingStatus.ACTIVE))` (dùng `ACTIVE_STATUSES`), bỏ hoàn toàn `CANCELLED` và `COMPLETED`. |
| 3 | Trong `BookingService.extendBooking`: `heldDaysOfOtherBookings(booking)` không loại trừ chính đơn đang gia hạn, rồi lại cộng `lengthOf(booking.getStartDate(), newEndDate)`; kèm theo query `findByCustomerNameAndStatusNot(..., COMPLETED)` vẫn trả về chính đơn đó vì nó đang RESERVED/ACTIVE. | Đơn đang gia hạn bị tính hai lần: một lần theo kỳ cũ trong tổng các đơn, một lần theo kỳ mới sau đó. VD Nguyen Minh Anh có #1 (5 ngày) và #7 (10 ngày). #1 thêm 5 ngày đúng phải là 10+10=20 (được phép); mã agent tính 5 (kỳ cũ #1) + 10 (#7) + 10 (kỳ mới #1) = 25 > 20 nên trả 409 oan. Thậm chí #1 thêm 1 ngày cũng thành 5+10+6=21 nên mọi lần gia hạn của #1 đều bị chặn. | Loại chính đơn đang gia hạn khỏi tổng các đơn khác: `.filter(other -> !Objects.equals(other.getId(), booking.getId()))`, rồi mới cộng `lengthOf(booking.getStartDate(), newEndDate)` đúng một lần. (Đã làm trong `heldDaysWithNewPeriod`.) |

---

## 6. Git, phạm vi sửa và build (mục 4.5)

Các lệnh dưới đây chạy trên repo `starter-kit` tại commit `cd28aca` (ngay trước các commit tài liệu cuối chỉ bổ sung nội dung `submission.md` và điền link repository; các commit này không sửa mã nguồn nên danh sách tệp/phạm vi không đổi):

```shell
git log --oneline
git diff --stat 73ba35a HEAD
git status
cd deskhub-booking/frontend && npm run build
```

```text
$ git log --oneline
cd28aca fix(frontend): add inline favicon to avoid console 404
00453ca feat(frontend): add zone filter, booking actions, history and monthly report
94ceffe feat(backend): add checkout and monthly revenue report
eb158fa feat(backend): add booking extension with fee and history log
8075218 feat(backend): fix search, add zone type filter and check-in
80e6f31 docs: add agent conventions, spec and implementation plan
73ba35a chore: initial starter-kit (unmodified)

$ git diff --stat 73ba35a HEAD
 AGENT_CONVENTIONS.md                               |  70 +++++
 PLAN.md                                            |  72 +++++
 SPEC.md                                            | 177 ++++++++++++
 .../com/deskhub/controller/BookingController.java  |  31 +-
 .../com/deskhub/controller/ReportController.java   |  23 ++
 .../main/java/com/deskhub/dto/CheckoutRequest.java |  23 ++
 .../java/com/deskhub/dto/ExtendBookingRequest.java |  23 ++
 .../main/java/com/deskhub/model/ExtensionLog.java  |  51 ++++
 .../com/deskhub/repository/BookingRepository.java  |   6 +
 .../deskhub/repository/ExtensionLogRepository.java  |   9 +
 .../java/com/deskhub/service/BookingService.java   | 168 ++++++++++-
 .../java/com/deskhub/service/ReportService.java    |  74 +++++
 deskhub-booking/database/init.sql                  |  11 +
 deskhub-booking/frontend/index.html                |   1 +
 deskhub-booking/frontend/src/App.jsx               | 316 ++++++++++++++++++++-
 deskhub-booking/frontend/src/api/bookingsApi.js    |  36 ++-
 deskhub-booking/frontend/src/styles.css            |  24 +-
 17 files changed, 1103 insertions(+), 12 deletions(-)

$ git status
On branch main
nothing to commit, working tree clean

$ cd deskhub-booking/frontend && npm run build
vite v5.4.21 building for production...
✓ 32 modules transformed.
dist/index.html                   0.71 kB │ gzip:  0.47 kB
dist/assets/index-B-fTDJgW.css    1.52 kB │ gzip:  0.68 kB
dist/assets/index-jSfzf4dJ.js   152.63 kB │ gzip: 48.88 kB
✓ built in 616ms
```

Kiểm tra thêm trên giao diện thật (Vite dev server + Chrome headless): trang hiển thị 22 đơn, có ô chọn loại khu và các nút Check-in/Gia hạn/Trả chỗ/Lịch sử; gõ `bui` còn 2 dòng (#8, #22); lọc `QUIET` còn 8 dòng; bấm Lịch sử đơn #10 hiển thị dòng lịch sử `2026-12-15 | 2026-12-20 | 2026-12-28 | 8 | 710.000 VND`; chọn tháng `2026-11` hiển thị OPEN 2/1.340.000, QUIET 1/750.000, PRIVATE 1/2.100.000, tổng 4/4.190.000; Console không có lỗi đỏ.

Nhận xét phạm vi sửa: chỉ sửa các tệp thuộc phạm vi cho phép — backend (`controller`, `dto`, `model`, `repository`, `service`), `database/init.sql` (thêm bảng `extension_logs`, giữ nguyên dữ liệu mẫu), frontend (`src`, `index.html` thêm favicon inline) và 3 tệp tài liệu + `submission.md`. Không sửa `sample-agent.diff`, không đổi cấu trúc bảng cũ, không commit `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`, `frontend/dist/`.
