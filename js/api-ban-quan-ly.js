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

// ---------- Tổng quan, Quản lý đối tác, Báo cáo (A-01, A-03, A-05) ----------
const doc = (p) => p.then(({ data, error }) => { if (error) throw error; return data; });
const dauNgayCuaKy = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (n - 1)); return d; };

/* Toàn bộ số liệu thô của hệ thống cho Ban quản lý. Mã ưu đãi chỉ lấy `soNgay` ngày gần đây.
   Bảng ma_uu_dai cần quy tắc "ban quan ly doc ma uu dai" (database/11_quyen_doc_ma_ban_quan_ly.sql). */
export async function layDuLieuHeThong(soNgay = 90) {
  const [nguoiDung, cuaHang, voucher, ma, khu, nganh, danhGia] = await Promise.all([
    doc(supabase.from('nguoi_dung').select('user_id, ho_ten, email, vai_tro, trang_thai, khu_dan_cu_id, ngay_tao')),
    doc(supabase.from('cua_hang').select('cua_hang_id, chu_so_huu_id, ten_cua_hang, dia_chi, hotline, ten_nguoi_dai_dien, sdt_nguoi_dai_dien, mo_ta, anh, trang_thai_duyet, ly_do_tu_choi, ngay_dang_ky, nganh_hang(ten_nganh)')),
    doc(supabase.from('voucher').select('voucher_id, cua_hang_id, tieu_de, trang_thai, ngay_tao, ngay_ket_thuc, nganh_hang(ten_nganh)')),
    doc(supabase.from('ma_uu_dai').select('voucher_id, ngay_nhan, trang_thai, thoi_diem_dung').gte('ngay_nhan', dauNgayCuaKy(soNgay).toISOString())),
    doc(supabase.from('khu_dan_cu').select('khu_dan_cu_id, ten_khu')),
    doc(supabase.from('nganh_hang').select('nganh_hang_id')),
    doc(supabase.from('danh_gia').select('so_sao, ma_uu_dai(voucher_id)')),
  ]);
  return { nguoiDung, cuaHang, voucher, ma, khu, nganh, danhGia };
}

// Trạng thái hiển thị của một cửa hàng: pending | approved | locked | rejected
export function trangThaiDoiTac(ch, chuSoHuu) {
  if (ch.trang_thai_duyet === 'cho_duyet') return 'pending';
  if (ch.trang_thai_duyet === 'tu_choi') return 'rejected';
  return chuSoHuu && chuSoHuu.trang_thai === 'bi_khoa' ? 'locked' : 'approved';
}

// Điểm trung bình theo cửa hàng: Map(cua_hang_id -> { tb, n })
export function diemTheoCuaHang(dl) {
  const chCuaVoucher = new Map(dl.voucher.map(v => [v.voucher_id, v.cua_hang_id]));
  const gom = new Map();
  for (const d of dl.danhGia) {
    const ch = chCuaVoucher.get(d.ma_uu_dai?.voucher_id);
    if (!ch) continue;
    const g = gom.get(ch) || { tong: 0, n: 0 }; g.tong += d.so_sao; g.n++; gom.set(ch, g);
  }
  return new Map([...gom].map(([k, g]) => [k, { tb: g.tong / g.n, n: g.n }]));
}

/* Số liệu tổng hợp cho trang Tổng quan và Báo cáo. `soNgay` là kỳ thống kê (7, 30 hoặc 90 ngày). */
export function tongHopHeThong(dl, soNgay = 30) {
  const dau = dauNgayCuaKy(soNgay), homNay = new Date(); homNay.setHours(0, 0, 0, 0);
  const vMap = new Map(dl.voucher.map(v => [v.voucher_id, v]));
  const trongKy = dl.ma.filter(m => new Date(m.ngay_nhan) >= dau);
  const nhan = trongKy.length, dung = trongKy.filter(m => m.trang_thai === 'da_dung').length;

  // 8 tuần gần nhất, tuần cuối kết thúc hôm nay
  const tuanNhan = new Array(8).fill(0), tuanDung = new Array(8).fill(0);
  for (const m of dl.ma) {
    const ngay = new Date(m.ngay_nhan); ngay.setHours(0, 0, 0, 0);
    const i = 7 - Math.floor(Math.round((homNay - ngay) / 86400000) / 7);
    if (i < 0 || i > 7) continue;
    tuanNhan[i]++; if (m.trang_thai === 'da_dung') tuanDung[i]++;
  }
  const tuan = Array.from({ length: 8 }, (_, i) => { const d = new Date(homNay); d.setDate(d.getDate() - (7 - i) * 7 + 1);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); });

  const theoNganh = new Map();
  for (const m of trongKy) if (m.trang_thai === 'da_dung') {
    const ten = vMap.get(m.voucher_id)?.nganh_hang?.ten_nganh || 'Khác';
    theoNganh.set(ten, (theoNganh.get(ten) || 0) + 1);
  }

  const diem = diemTheoCuaHang(dl), thongKeCH = new Map();
  for (const m of trongKy) {
    const ch = vMap.get(m.voucher_id)?.cua_hang_id; if (!ch) continue;
    const t = thongKeCH.get(ch) || { nhan: 0, dung: 0 }; t.nhan++; if (m.trang_thai === 'da_dung') t.dung++; thongKeCH.set(ch, t);
  }
  const top = dl.cuaHang.filter(c => c.trang_thai_duyet === 'da_duyet')
    .map(c => ({ ten: c.ten_cua_hang, nhan: thongKeCH.get(c.cua_hang_id)?.nhan || 0, dung: thongKeCH.get(c.cua_hang_id)?.dung || 0, sao: diem.get(c.cua_hang_id)?.tb || 0 }))
    .sort((a, b) => b.dung - a.dung || b.nhan - a.nhan).slice(0, 5);

  const cuDan = dl.nguoiDung.filter(u => u.vai_tro === 'cu_dan');
  const cuDanTheoKhu = dl.khu.map(k => [k.ten_khu, cuDan.filter(u => u.khu_dan_cu_id === k.khu_dan_cu_id).length]);
  const tatCaSao = dl.danhGia.map(d => d.so_sao);
  const ngayDangKyMoi = (iso) => new Date(iso) >= dau;
  const homNayVN = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });   // yyyy-mm-dd, giờ Việt Nam
  return {
    cuDan: cuDan.length, cuDanMoi: cuDan.filter(u => ngayDangKyMoi(u.ngay_tao)).length, cuDanTheoKhu,
    doiTacHoatDong: dl.cuaHang.filter(c => trangThaiDoiTac(c, dl.nguoiDung.find(u => u.user_id === c.chu_so_huu_id)) === 'approved').length,
    hoSoChoDuyet: dl.cuaHang.filter(c => c.trang_thai_duyet === 'cho_duyet').length,
    voucherChay: dl.voucher.filter(v => v.trang_thai === 'dang_chay' && (!v.ngay_ket_thuc || v.ngay_ket_thuc >= homNayVN)).length,   // database không tự đổi dang_chay khi hết hạn
    voucherCho: dl.voucher.filter(v => v.trang_thai === 'cho_duyet').length,
    nhan, dung, tiLe: nhan ? Math.round(dung / nhan * 100) : 0,
    tuan, tuanNhan, tuanDung,
    theoNganh: [...theoNganh].sort((a, b) => b[1] - a[1]),
    top, soDanhGia: tatCaSao.length, saoTB: tatCaSao.length ? tatCaSao.reduce((a, b) => a + b, 0) / tatCaSao.length : 0,
  };
}

// Khóa hoặc mở khóa tài khoản (hàm khoa_tai_khoan ở database, FR-4.4)
export async function khoaTaiKhoan(userId, khoa) {
  const { error } = await supabase.rpc('khoa_tai_khoan', { p_user_id: userId, p_khoa: khoa });
  if (error) throw error;
}
