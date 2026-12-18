package com.deskhub.service;

import com.deskhub.exception.ApiException;
import com.deskhub.model.Booking;
import com.deskhub.model.BookingStatus;
import com.deskhub.model.ZoneType;
import com.deskhub.repository.BookingRepository;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ReportService {
  private final BookingRepository bookingRepository;

  public ReportService(BookingRepository bookingRepository) {
    this.bookingRepository = bookingRepository;
  }

  public Map<String, Object> monthlyReport(String rawMonth) {
    if (rawMonth == null || !rawMonth.matches("^\\d{4}-\\d{2}$")) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "month must be in YYYY-MM format");
    }
    YearMonth month;
    try {
      month = YearMonth.parse(rawMonth);
    } catch (DateTimeParseException ex) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "month is not a valid calendar month");
    }

    List<Booking> completed = bookingRepository.findByStatusAndCheckoutDateBetween(
        BookingStatus.COMPLETED, month.atDay(1), month.atEndOfMonth());

    Map<ZoneType, long[]> stats = new EnumMap<>(ZoneType.class);
    for (ZoneType type : ZoneType.values()) {
      stats.put(type, new long[2]);
    }
    for (Booking booking : completed) {
      ZoneType type = booking.getZone().getZoneType();
      long revenue = (long) booking.getBookingFee()
          + booking.getExtensionFee()
          + booking.getOverstayFee()
          + booking.getCardFee();
      long[] values = stats.get(type);
      values[0] += 1;
      values[1] += revenue;
    }

    Map<String, Object> byZoneType = new LinkedHashMap<>();
    long totalBookings = 0;
    long totalRevenue = 0;
    for (ZoneType type : ZoneType.values()) {
      long[] values = stats.get(type);
      totalBookings += values[0];
      totalRevenue += values[1];
      Map<String, Object> group = new LinkedHashMap<>();
      group.put("bookingCount", values[0]);
      group.put("revenue", values[1]);
      byZoneType.put(type.name(), group);
    }

    Map<String, Object> result = new LinkedHashMap<>();
    result.put("month", month.toString());
    result.put("byZoneType", byZoneType);
    result.put("totalBookings", totalBookings);
    result.put("totalRevenue", totalRevenue);
    return result;
  }
}
