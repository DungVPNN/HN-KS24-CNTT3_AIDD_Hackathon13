import { useEffect, useState } from "react";
import {
  checkInBooking,
  checkoutBooking,
  createBooking,
  extendBooking,
  fetchBookingDetail,
  fetchBookings,
  fetchHealth,
  fetchMonthlyReport,
  fetchZones,
} from "./api/bookingsApi";

const INITIAL_FORM = {
  zoneId: "1",
  customerName: "",
  startDate: "2026-12-20",
  endDate: "2026-12-21",
};

const STATUS_LABELS = {
  RESERVED: "Đã đặt",
  ACTIVE: "Đang ngồi",
  COMPLETED: "Đã trả chỗ",
  CANCELLED: "Đã huỷ",
};

const ZONE_TYPE_LABELS = {
  OPEN: "Khu mở",
  QUIET: "Khu yên tĩnh",
  PRIVATE: "Phòng riêng",
};

const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")} VND`;

export default function App() {
  const [today, setToday] = useState("...");
  const [zones, setZones] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [filters, setFilters] = useState({ status: "", zoneType: "", q: "" });
  const [banner, setBanner] = useState(null);

  const [extendTarget, setExtendTarget] = useState(null);
  const [extendDays, setExtendDays] = useState("1");
  const [checkoutTarget, setCheckoutTarget] = useState(null);
  const [cardReturned, setCardReturned] = useState(true);
  const [detail, setDetail] = useState(null);

  const [reportMonth, setReportMonth] = useState("");
  const [report, setReport] = useState(null);

  async function refreshList(nextFilters = filters) {
    try {
      const [healthData, bookingsData] = await Promise.all([fetchHealth(), fetchBookings(nextFilters)]);
      setToday(healthData.today);
      setBookings(bookingsData.bookings);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function loadDetail(id) {
    try {
      const data = await fetchBookingDetail(id);
      setDetail(data);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  useEffect(() => {
    refreshList();
    fetchZones()
      .then((data) => setZones(data.zones))
      .catch((err) => setBanner({ type: "err", text: err.message }));
  }, []);

  useEffect(() => {
    if (today !== "..." && !reportMonth) {
      setReportMonth(today.slice(0, 7));
    }
  }, [today, reportMonth]);

  useEffect(() => {
    if (!reportMonth) {
      setReport(null);
      return;
    }
    let cancelled = false;
    fetchMonthlyReport(reportMonth)
      .then((data) => {
        if (!cancelled) setReport(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setReport(null);
          setBanner({ type: "err", text: err.message });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reportMonth]);

  async function handleCreate(event) {
    event.preventDefault();
    try {
      const data = await createBooking({ ...form, zoneId: Number(form.zoneId) });
      setBanner({ type: "ok", text: `Đã tạo đơn #${data.booking.id}` });
      setForm(INITIAL_FORM);
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function changeFilter(field, value) {
    const next = { ...filters, [field]: value };
    setFilters(next);
    refreshList(next);
  }

  async function handleCheckIn(booking) {
    try {
      await checkInBooking(booking.id);
      setBanner({ type: "ok", text: `Đã check-in đơn #${booking.id}` });
      await refreshList();
      if (detail?.booking.id === booking.id) await loadDetail(booking.id);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function openExtend(booking) {
    setExtendTarget(booking);
    setExtendDays("1");
    setCheckoutTarget(null);
  }

  async function handleExtend(event) {
    event.preventDefault();
    if (!extendTarget) return;
    try {
      const data = await extendBooking(extendTarget.id, Number(extendDays));
      setBanner({
        type: "ok",
        text: `Đã gia hạn đơn #${extendTarget.id} thêm ${extendDays} ngày, phí ${money(data.fee)}, kết thúc mới ${data.booking.endDate}`,
      });
      const id = extendTarget.id;
      setExtendTarget(null);
      await refreshList();
      if (detail?.booking.id === id) await loadDetail(id);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function openCheckout(booking) {
    setCheckoutTarget(booking);
    setCardReturned(true);
    setExtendTarget(null);
  }

  async function handleCheckout(event) {
    event.preventDefault();
    if (!checkoutTarget) return;
    try {
      const data = await checkoutBooking(checkoutTarget.id, cardReturned);
      const b = data.booking;
      setBanner({
        type: "ok",
        text: `Đã trả chỗ đơn #${b.id}: hoàn cọc ${money(b.refundAmount)}, thu thêm ${money(b.extraCharge)}`,
      });
      const id = checkoutTarget.id;
      setCheckoutTarget(null);
      await refreshList();
      if (detail?.booking.id === id) await loadDetail(id);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  return (
    <div>
      <h1>DeskHub</h1>
      <div className="meta">Quản lý thuê chỗ ngồi co-working · Ngày hệ thống: {today}</div>

      {banner && <div className={`banner ${banner.type}`}>{banner.text}</div>}

      <div className="card">
        <h3>Tạo đơn thuê chỗ</h3>
        <form className="form-grid" onSubmit={handleCreate}>
          <select value={form.zoneId} onChange={(e) => setForm({ ...form, zoneId: e.target.value })}>
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name} ({money(zone.dailyRate)}/ngày, {zone.seatCount} chỗ)
              </option>
            ))}
          </select>
          <input
            placeholder="Tên khách"
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
          />
          <span />
          <label>
            Từ ngày <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </label>
          <label>
            Đến ngày <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </label>
          <button type="submit">Tạo đơn</button>
        </form>
      </div>

      {extendTarget && (
        <div className="card action-panel">
          <h3>
            Gia hạn đơn #{extendTarget.id} – {extendTarget.customerName}
          </h3>
          <p className="muted">
            Khu {extendTarget.zone?.name} · Kết thúc hiện tại: {extendTarget.endDate} · Đã gia hạn {extendTarget.extensionCount} lần
          </p>
          <form className="inline-form" onSubmit={handleExtend}>
            <label>
              Số ngày thêm (1–10){" "}
              <input
                type="number"
                min="1"
                max="10"
                step="1"
                value={extendDays}
                onChange={(e) => setExtendDays(e.target.value)}
              />
            </label>
            <button type="submit">Xác nhận gia hạn</button>
            <button type="button" className="secondary" onClick={() => setExtendTarget(null)}>
              Huỷ
            </button>
          </form>
        </div>
      )}

      {checkoutTarget && (
        <div className="card action-panel">
          <h3>
            Trả chỗ đơn #{checkoutTarget.id} – {checkoutTarget.customerName}
          </h3>
          <p className="muted">
            Khu {checkoutTarget.zone?.name} · Kết thúc: {checkoutTarget.endDate} · Cọc: {money(checkoutTarget.deposit)}
          </p>
          <form className="inline-form" onSubmit={handleCheckout}>
            <label>
              <input
                type="checkbox"
                checked={cardReturned}
                onChange={(e) => setCardReturned(e.target.checked)}
              />{" "}
              Khách đã trả thẻ (bỏ chọn nếu mất thẻ)
            </label>
            <button type="submit">Xác nhận trả chỗ</button>
            <button type="button" className="secondary" onClick={() => setCheckoutTarget(null)}>
              Huỷ
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="filter-row">
          <select value={filters.status} onChange={(e) => changeFilter("status", e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select value={filters.zoneType} onChange={(e) => changeFilter("zoneType", e.target.value)}>
            <option value="">Tất cả loại khu</option>
            {Object.entries(ZONE_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <input placeholder="Tìm tên khách" value={filters.q} onChange={(e) => changeFilter("q", e.target.value)} />
        </div>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Khu</th>
              <th>Khách</th>
              <th>Thời gian</th>
              <th>Tiền thuê</th>
              <th>Cọc</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr key={booking.id}>
                <td>{booking.id}</td>
                <td>
                  {booking.zone?.name}
                  <div className="zone-type">{ZONE_TYPE_LABELS[booking.zone?.zoneType] || booking.zone?.zoneType}</div>
                </td>
                <td>{booking.customerName}</td>
                <td>
                  {booking.startDate} → {booking.endDate}
                </td>
                <td>{money(booking.bookingFee + booking.extensionFee)}</td>
                <td>{money(booking.deposit)}</td>
                <td>{STATUS_LABELS[booking.status] || booking.status}</td>
                <td className="actions">
                  {booking.status === "RESERVED" && (
                    <button type="button" onClick={() => handleCheckIn(booking)}>
                      Check-in
                    </button>
                  )}
                  {(booking.status === "RESERVED" || booking.status === "ACTIVE") && (
                    <button type="button" className="secondary" onClick={() => openExtend(booking)}>
                      Gia hạn
                    </button>
                  )}
                  {booking.status === "ACTIVE" && (
                    <button type="button" className="secondary" onClick={() => openCheckout(booking)}>
                      Trả chỗ
                    </button>
                  )}
                  <button type="button" className="secondary" onClick={() => loadDetail(booking.id)}>
                    Lịch sử
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="card">
          <div className="panel-head">
            <h3>
              Lịch sử gia hạn đơn #{detail.booking.id} – {detail.booking.customerName}
            </h3>
            <button type="button" className="secondary" onClick={() => setDetail(null)}>
              Đóng
            </button>
          </div>
          <p className="muted">
            Khu {detail.booking.zone?.name} · {STATUS_LABELS[detail.booking.status] || detail.booking.status} ·{" "}
            {detail.booking.startDate} → {detail.booking.endDate} · Đã gia hạn {detail.booking.extensionCount} lần · Tổng phí
            gia hạn {money(detail.booking.extensionFee)}
          </p>
          {detail.history.length === 0 ? (
            <p className="muted">Đơn này chưa có lần gia hạn nào.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>STT</th>
                  <th>Ngày gia hạn</th>
                  <th>Kết thúc trước</th>
                  <th>Kết thúc sau</th>
                  <th>Số ngày thêm</th>
                  <th>Phí</th>
                </tr>
              </thead>
              <tbody>
                {detail.history.map((log, index) => (
                  <tr key={log.id}>
                    <td>{index + 1}</td>
                    <td>{log.createdAt}</td>
                    <td>{log.oldEndDate}</td>
                    <td>{log.newEndDate}</td>
                    <td>{log.extraDays}</td>
                    <td>{money(log.fee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="card">
        <div className="panel-head">
          <h3>Báo cáo doanh thu theo tháng</h3>
          <label>
            Tháng{" "}
            <input type="month" value={reportMonth} onChange={(e) => setReportMonth(e.target.value)} />
          </label>
        </div>
        {report ? (
          <table>
            <thead>
              <tr>
                <th>Loại khu</th>
                <th>Số đơn</th>
                <th>Doanh thu</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(ZONE_TYPE_LABELS).map(([type, label]) => {
                const group = report.byZoneType?.[type] || { bookingCount: 0, revenue: 0 };
                return (
                  <tr key={type}>
                    <td>
                      {label} ({type})
                    </td>
                    <td>{group.bookingCount}</td>
                    <td>{money(group.revenue)}</td>
                  </tr>
                );
              })}
              <tr className="total-row">
                <td>Tổng cộng</td>
                <td>{report.totalBookings}</td>
                <td>{money(report.totalRevenue)}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <p className="muted">Chọn tháng để xem báo cáo.</p>
        )}
      </div>
    </div>
  );
}
