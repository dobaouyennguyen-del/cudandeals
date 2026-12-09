// js/api-quan-tri-danh-muc.js
import { supabase } from './supabase-config.js';

// Kiểm tra quyền Ban quản lý: chưa đăng nhập → login.html; sai vai trò → index.html
export async function kiemTraQuyenAdmin() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) {
    location.href = '../../login.html';
    throw new Error('Chua dang nhap');
  }
  const { data: nd, error } = await supabase
    .from('nguoi_dung')
    .select('vai_tro')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (error || nd?.vai_tro !== 'ban_quan_ly') {
    location.href = '../../index.html';
    throw new Error('Khong co quyen quan tri');
  }
  return session.user;
}

// Kiểm tra số dòng bị tác động (tránh trường hợp RLS chặn âm thầm mà không báo lỗi)
function kiemTraDaTacDong(data) {
  if (!data || !data.length) {
    const e = new Error('Khong co quyen hoac khong tim thay du lieu');
    e.code = '42501';
    throw e;
  }
}

// Chuẩn hóa mã ID: chữ thường không dấu, chỉ gồm a-z, 0-9, gạch dưới
export function chuanHoaMa(str) {
  return String(str || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// Dịch lỗi Supabase sang tiếng Việt dễ hiểu
export function dichLoiDanhMuc(err) {
  const code = String((err && err.code) || '');
  const msg = String((err && err.message) || '');
  if (code === '23503' || /foreign key/i.test(msg)) {
    return 'Không xóa được vì đang có dữ liệu sử dụng';
  }
  if (code === '23505' || /duplicate key/i.test(msg)) {
    return 'Mã này đã tồn tại. Vui lòng nhập mã khác.';
  }
  if (code === '42501' || /row-level security/i.test(msg)) {
    return 'Bạn không có quyền thực hiện thao tác này (kiểm tra quy tắc RLS).';
  }
  return 'Có lỗi xảy ra. Vui lòng thử lại.';
}

/* ================= KHU DÂN CƯ (FR-4.3) ================= */

export async function layDanhSachKhu() {
  const [resKhu, resCuDan] = await Promise.all([
    supabase.from('khu_dan_cu').select('*').order('ten_khu'),
    supabase.from('nguoi_dung').select('user_id, khu_dan_cu_id').eq('vai_tro', 'cu_dan'),
  ]);
  if (resKhu.error) throw resKhu.error;
  if (resCuDan.error) throw resCuDan.error;

  const demCuDan = {};
  (resCuDan.data || []).forEach((u) => {
    if (u.khu_dan_cu_id) demCuDan[u.khu_dan_cu_id] = (demCuDan[u.khu_dan_cu_id] || 0) + 1;
  });

  return (resKhu.data || []).map((k) => ({
    id: k.khu_dan_cu_id,
    name: k.ten_khu || '',
    address: k.dia_chi || '',
    residents: demCuDan[k.khu_dan_cu_id] || 0,
  }));
}

export async function themKhu(ma, ten, diaChi) {
  const payload = { khu_dan_cu_id: ma, ten_khu: ten };
  if (diaChi !== undefined) payload.dia_chi = diaChi || null;
  const { error } = await supabase.from('khu_dan_cu').insert(payload);
  if (error) throw error;
}

export async function suaKhu(ma, ten, diaChi) {
  const { data, error } = await supabase
    .from('khu_dan_cu')
    .update({ ten_khu: ten, dia_chi: diaChi || null })
    .eq('khu_dan_cu_id', ma)
    .select('khu_dan_cu_id');
  if (error) throw error;
  kiemTraDaTacDong(data);
}

export async function xoaKhu(ma) {
  const { data, error } = await supabase
    .from('khu_dan_cu')
    .delete()
    .eq('khu_dan_cu_id', ma)
    .select('khu_dan_cu_id');
  if (error) throw error;
  kiemTraDaTacDong(data);
}

/* ================= NGÀNH HÀNG (FR-4.6) ================= */

export async function layDanhSachNganh() {
  const [resNganh, resCH, resVoucher] = await Promise.all([
    supabase.from('nganh_hang').select('*').order('ten_nganh'),
    supabase.from('cua_hang').select('cua_hang_id, nganh_hang_id'),
    supabase.from('voucher').select('voucher_id, nganh_hang_id, trang_thai'),
  ]);
  if (resNganh.error) throw resNganh.error;

  const demDoiTac = {};
  (resCH.data || []).forEach((ch) => {
    if (ch.nganh_hang_id) demDoiTac[ch.nganh_hang_id] = (demDoiTac[ch.nganh_hang_id] || 0) + 1;
  });

  const demVoucher = {};
  (resVoucher.data || []).forEach((v) => {
    if (v.nganh_hang_id && v.trang_thai === 'dang_chay') {
      demVoucher[v.nganh_hang_id] = (demVoucher[v.nganh_hang_id] || 0) + 1;
    }
  });

  return (resNganh.data || []).map((n) => ({
    id: n.nganh_hang_id,
    name: n.ten_nganh || '',
    icon: n.icon || 'bi-tag',
    partners: demDoiTac[n.nganh_hang_id] || 0,
    vouchers: demVoucher[n.nganh_hang_id] || 0,
  }));
}

export async function themNganh(ma, ten, icon) {
  const { error } = await supabase
    .from('nganh_hang')
    .insert({ nganh_hang_id: ma, ten_nganh: ten, icon });
  if (error) throw error;
}

export async function suaNganh(ma, ten, icon) {
  const { data, error } = await supabase
    .from('nganh_hang')
    .update({ ten_nganh: ten, icon })
    .eq('nganh_hang_id', ma)
    .select('nganh_hang_id');
  if (error) throw error;
  kiemTraDaTacDong(data);
}

export async function xoaNganh(ma) {
  const { data, error } = await supabase
    .from('nganh_hang')
    .delete()
    .eq('nganh_hang_id', ma)
    .select('nganh_hang_id');
  if (error) throw error;
  kiemTraDaTacDong(data);
}