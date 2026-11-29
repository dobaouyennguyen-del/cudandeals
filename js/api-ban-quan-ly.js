// CuDanDeals.vn – Mọi lệnh gọi Supabase của trang A-04 (duyệt voucher và cửa hàng)
import { supabase } from './supabase-config.js';

/* Cập nhật bị RLS chặn KHÔNG báo lỗi mà chỉ sửa 0 dòng. Vì vậy mọi lệnh update ở đây
   đều thêm .select() rồi kiểm tra số dòng trả về, để trang không báo "Đã duyệt" khi thật ra chưa sửa được. */
function kiemTraDaSua(data) {
  if (!data || !data.length) {
    const e = new Error('Khong co quyen hoac khong tim thay dong can sua');
    e.code = '42501';
    throw e;
  }
}

// ---------- Voucher (FR-4.2) ----------
// Voucher ở bốn trạng thái mà trang A-04 hiển thị, kèm tên cửa hàng, ngành hàng, khu dân cư
export async function layVoucherDeDuyet() {
  const { data, error } = await supabase.from('voucher')
    .select('*, cua_hang(ten_cua_hang, trang_thai_duyet), nganh_hang(ten_nganh), khu_dan_cu(ten_khu)')
    .in('trang_thai', ['cho_duyet', 'dang_chay', 'tu_choi', 'bi_go'])
    .order('ngay_tao', { ascending: false });
  if (error) throw error;
  return data;
}

// Chỉ danh sách chờ duyệt (dùng khi chỉ cần đếm, ví dụ ở trang Tổng quan)
export async function layVoucherChoDuyet() {
  const { data, error } = await supabase.from('voucher')
    .select('*, cua_hang(ten_cua_hang)')
    .eq('trang_thai', 'cho_duyet');
  if (error) throw error;
  return data;
}

// Duyệt: 'dang_chay' (ghi thêm ngay_duyet) · Từ chối: 'tu_choi' · Gỡ: 'bi_go'
export async function doiTrangThaiVoucher(id, trangThai) {
  const sua = { trang_thai: trangThai };
  if (trangThai === 'dang_chay') sua.ngay_duyet = new Date().toISOString();
  const { data, error } = await supabase.from('voucher')
    .update(sua).eq('voucher_id', id).select('voucher_id');
  if (error) throw error;
  kiemTraDaSua(data);
}

// ---------- Cửa hàng (FR-4.1) ----------
export async function layCuaHangChoDuyet() {
  const { data, error } = await supabase.from('cua_hang')
    .select('cua_hang_id, ten_cua_hang, dia_chi, hotline, ten_nguoi_dai_dien, sdt_nguoi_dai_dien, ngay_dang_ky, nganh_hang(ten_nganh)')
    .eq('trang_thai_duyet', 'cho_duyet')
    .order('ngay_dang_ky');
  if (error) throw error;
  return data;
}

// Duyệt: 'da_duyet' · Từ chối: 'tu_choi' kèm lý do (cột ly_do_tu_choi)
export async function doiTrangThaiCuaHang(id, trangThai, lyDo = null) {
  const { data, error } = await supabase.from('cua_hang')
    .update({ trang_thai_duyet: trangThai, ly_do_tu_choi: trangThai === 'tu_choi' ? lyDo : null })
    .eq('cua_hang_id', id).select('cua_hang_id');
  if (error) throw error;
  kiemTraDaSua(data);
}
