// CuDanDeals.vn – Mọi lệnh gọi Supabase của ba trang đối tác (B-03, B-04, B-05)
// Các trang chỉ gọi hàm trong file này, không gọi supabase trực tiếp.
import { supabase } from './supabase-config.js';
import { homNay } from './phien.js';

// Địa chỉ server Node.js trên Vercel (FR-5.1). Để trống khi chưa triển khai server:
// nút "Tự động điền form" sẽ báo chưa bật AI và đối tác vẫn nhập tay bình thường.
// Sau khi deploy thư mục server/ lên Vercel, dán địa chỉ vào đây,
// ví dụ: 'https://cudandeals-ai.vercel.app/api/goi-y-voucher'
export const AI_API_URL = 'https://cudandeals-ai.vercel.app/api/goi-y-voucher';

// ---------- Cửa hàng và danh mục ----------
// Cửa hàng của tài khoản đang đăng nhập. null nếu chưa có.
export async function layCuaHangCuaToi() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { data, error } = await supabase.from('cua_hang')
    .select('cua_hang_id, ten_cua_hang, dia_chi, nganh_hang_id, trang_thai_duyet, ly_do_tu_choi')
    .eq('chu_so_huu_id', session.user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}
export async function layKhuDanCu() {
  const { data, error } = await supabase.from('khu_dan_cu').select('khu_dan_cu_id, ten_khu').order('ten_khu');
  if (error) throw error;
  return data;
}
export async function layNganhHang() {
  const { data, error } = await supabase.from('nganh_hang').select('nganh_hang_id, ten_nganh').order('ten_nganh');
  if (error) throw error;
  return data;
}

// ---------- B-03: danh sách voucher ----------
/* Trả về voucher của cửa hàng mình, mỗi voucher có thêm:
     luot_con_lai – từ hàm luot_con_lai (BR-5)
     da_nhan      – số lượt đang bị chiếm = tối đa − còn lại (mã đã dùng + mã đang giữ còn hạn)
     da_dung      – số mã đã xác nhận tại quầy
     hien_thi     – trạng thái để hiển thị (xem trangThaiHienThi)
   Vẫn lọc theo cua_hang_id cho chắc: quy tắc phân quyền cho cư dân có thể cho mọi tài khoản
   đọc voucher đang chạy, khi đó đối tác sẽ thấy lẫn voucher của cửa hàng khác. */
export async function layVoucherCuaToi(cuaHangId) {
  const { data: ds, error } = await supabase.from('voucher')
    .select('*, khu_dan_cu(ten_khu), nganh_hang(ten_nganh)')
    .eq('cua_hang_id', cuaHangId)
    .order('ngay_tao', { ascending: false });
  if (error) throw error;
  if (!ds.length) return [];
  const ids = ds.map(v => v.voucher_id);

  const [luot, daDung] = await Promise.all([
    supabase.rpc('luot_con_lai', { p_voucher_ids: ids }),
    supabase.from('ma_uu_dai').select('voucher_id').eq('trang_thai', 'da_dung').in('voucher_id', ids),
  ]);
  if (luot.error) throw luot.error;
  if (daDung.error) throw daDung.error;

  const conLai = new Map(luot.data.map(r => [r.voucher_id, r.luot_con_lai]));
  const dem = new Map();
  daDung.data.forEach(m => dem.set(m.voucher_id, (dem.get(m.voucher_id) || 0) + 1));

  return ds.map(v => {
    const con = conLai.has(v.voucher_id) ? conLai.get(v.voucher_id) : v.so_luot_toi_da;
    const x = { ...v, luot_con_lai: con, da_nhan: v.so_luot_toi_da - con, da_dung: dem.get(v.voucher_id) || 0 };
    x.hien_thi = trangThaiHienThi(x);
    return x;
  });
}

/* Trạng thái hiển thị. Database không tự đổi dang_chay thành het_han / het_luot theo thời gian,
   nên voucher đang chạy mà đã qua ngày kết thúc hoặc hết lượt thì trang hiển thị đúng thực tế. */
export function trangThaiHienThi(v) {
  if (v.trang_thai === 'dang_chay') {
    if (v.ngay_ket_thuc && v.ngay_ket_thuc < homNay()) return 'het_han';
    if (v.luot_con_lai <= 0) return 'het_luot';
  }
  return v.trang_thai;
}

// Bật (dang_chay) hoặc tắt (tam_tat) voucher – FR-2.3. Đi qua hàm ở database để đối tác
// không tự chuyển voucher chờ duyệt sang đang chạy.
export async function batTatVoucher(voucherId, bat) {
  const { data, error } = await supabase.rpc('bat_tat_voucher', { p_voucher_id: voucherId, p_bat: bat });
  if (error) throw error;
  return data;
}

// ---------- B-04: tạo voucher ----------
/* v: { cua_hang_id, tieu_de, loai_uu_dai, gia_tri, nganh_hang_id, mo_ta, dieu_kien,
        ngay_bat_dau, ngay_ket_thuc (năm-tháng-ngày), so_luot_toi_da, thoi_han_giu_cho_gio,
        pham_vi ('cong_khai' | 'rieng_khu'), khu_dan_cu_id, dia_chi_chi_nhanh, tao_bang_ai }
   Voucher luôn được lưu ở trạng thái cho_duyet (FR-4.2); RLS từ chối mọi trạng thái khác. */
export async function taoVoucher(v) {
  const { data, error } = await supabase.from('voucher')
    .insert({
      ...v,
      khu_dan_cu_id: v.pham_vi === 'rieng_khu' ? v.khu_dan_cu_id : null,   // ràng buộc voucher_pham_vi_khu (BR-12)
      trang_thai: 'cho_duyet',
    })
    .select().single();
  if (error) throw error;
  return data;
}

/* Gọi server Node.js trên Vercel để AI tách thông tin từ mô tả (FR-5.1).
   Trình duyệt chỉ gửi văn bản và token đăng nhập; khóa API của AI nằm ở server (NFR-4, BR-16).
   Trả về { tieu_de, loai_uu_dai, gia_tri, ngay_bat_dau, ngay_ket_thuc, so_luot_toi_da, mo_ta, dieu_kien }
   (ngày dạng ngày/tháng/năm; ô AI không tìm thấy là null). */
export async function goiYVoucherBangAI(moTa) {
  if (!AI_API_URL) throw new Error('AI_CHUA_BAT');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Can dang nhap');
  const res = await fetch(AI_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
    body: JSON.stringify({ mo_ta: moTa }),
  });
  const kq = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(kq.loi || 'AI chưa xử lý được nội dung này.');
  return kq;
}

// ---------- B-05: xác nhận mã ----------
// Gọi hàm xac_nhan_ma (BR-8). Hai số tiền có thể để trống. Trả về dòng ma_uu_dai kèm tên voucher.
export async function xacNhanMa(maNhap, tongHoaDon, soTienTietKiem) {
  const { data, error } = await supabase.rpc('xac_nhan_ma', {
    p_ma_code: maNhap.trim(),
    p_tong_hoa_don: tongHoaDon || null,
    p_so_tien_tiet_kiem: soTienTietKiem || null,
  });
  if (error) throw error;
  const { data: v } = await supabase.from('voucher').select('tieu_de').eq('voucher_id', data.voucher_id).maybeSingle();
  return { ...data, tieu_de: v?.tieu_de || '' };
}

// Các mã cửa hàng mình đã xác nhận gần đây, và số lượt xác nhận trong ngày hôm nay
export async function layXacNhanGanDay(cuaHangId, soDong = 5) {
  const dauNgay = new Date(); dauNgay.setHours(0, 0, 0, 0);
  const [ganDay, trongNgay] = await Promise.all([
    supabase.from('ma_uu_dai')
      .select('ma_code, thoi_diem_dung, tong_hoa_don, so_tien_tiet_kiem, voucher!inner(tieu_de, cua_hang_id)')
      .eq('voucher.cua_hang_id', cuaHangId)
      .eq('trang_thai', 'da_dung').order('thoi_diem_dung', { ascending: false }).limit(soDong),
    supabase.from('ma_uu_dai').select('ma_uu_dai_id, voucher!inner(cua_hang_id)', { count: 'exact', head: true })
      .eq('voucher.cua_hang_id', cuaHangId)
      .eq('trang_thai', 'da_dung').gte('thoi_diem_dung', dauNgay.toISOString()),
  ]);
  if (ganDay.error) throw ganDay.error;
  return { danhSach: ganDay.data, homNay: trongNgay.count || 0 };
}

// ---------- B-06 và B-01: thống kê lượt nhận mã (FR-2.7) ----------
/* Mã ưu đãi của các voucher thuộc cửa hàng mình, nhận trong `soNgay` ngày gần đây (tính cả hôm nay).
   Quy tắc phân quyền cho phép đối tác đọc mã của voucher thuộc cửa hàng mình (04_rls.sql).
   Mỗi dòng ma_uu_dai là một lượt nhận mã, kể cả mã đã trả hoặc hết hạn giữ chỗ. */
export async function layMaDeThongKe(voucherIds, soNgay) {
  if (!voucherIds.length) return [];
  const { data, error } = await supabase.from('ma_uu_dai')
    .select('voucher_id, ngay_nhan, trang_thai')
    .in('voucher_id', voucherIds)
    .gte('ngay_nhan', dauKyThongKe(soNgay).toISOString());
  if (error) throw error;
  return data;
}

// 0 giờ của ngày đầu kỳ, kỳ gồm n ngày và kết thúc ở hôm nay
export function dauKyThongKe(n) {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (n - 1));
  return d;
}

// Nhãn dd/mm cho từng ngày trong kỳ, cũ nhất trước
export function nhanNgay(n) {
  return Array.from({ length: n }, (_, i) => {
    const d = dauKyThongKe(n); d.setDate(d.getDate() + i);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  });
}

/* Tổng hợp theo ngày nhận mã. voucherId = 'all' để gộp mọi voucher.
   nhan[i], dung[i]: số mã nhận trong ngày i và số mã trong đó đã được dùng.
   dangGiu: mã còn ở trạng thái chua_dung. */
export function tongHopMa(dsMa, n, voucherId = 'all') {
  const nhan = new Array(n).fill(0), dung = new Array(n).fill(0), goc = dauKyThongKe(n);
  let tongNhan = 0, tongDung = 0, dangGiu = 0;
  for (const m of dsMa) {
    if (voucherId !== 'all' && m.voucher_id !== voucherId) continue;
    const ngay = new Date(m.ngay_nhan); ngay.setHours(0, 0, 0, 0);
    const i = Math.round((ngay - goc) / 86400000);
    if (i < 0 || i >= n) continue;
    nhan[i]++; tongNhan++;
    if (m.trang_thai === 'da_dung') { dung[i]++; tongDung++; }
    if (m.trang_thai === 'chua_dung') dangGiu++;
  }
  return { nhan, dung, tongNhan, tongDung, dangGiu };
}

export const tyLeSuDung = (dung, nhan) => nhan ? Math.round(dung / nhan * 100) : 0;
