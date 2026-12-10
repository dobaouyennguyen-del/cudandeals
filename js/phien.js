// CuDanDeals.vn – Phiên đăng nhập dùng chung cho các trang đã nối Supabase
// Cách dùng (trong <script type="module"> của trang):
//   import { yeuCauVaiTro } from '../../js/phien.js';
//   const hoSo = await yeuCauVaiTro('doi_tac');   // sai vai trò hoặc chưa đăng nhập thì tự chuyển trang
import { supabase } from './supabase-config.js';

const GOC = new URL('../', import.meta.url);                 // thư mục gốc của trang web
const trang = (duongDan) => new URL(duongDan, GOC).href;

// Trang mặc định của từng vai trò (quy tắc điều hướng ĐH-03)
export const TRANG_CHU_VAI_TRO = {
  cu_dan: 'pages/resident/explore.html',
  doi_tac: 'pages/partner/dashboard.html',
  ban_quan_ly: 'pages/admin/dashboard.html',
};

export async function dangXuat() {
  await supabase.auth.signOut();
  location.href = trang('login.html');
}

/* Trang dùng chung cho mọi vai trò (Hồ sơ, Chi tiết voucher): chỉ cần đăng nhập hợp lệ, không giới hạn vai trò.
   - Chưa đăng nhập                       → login.html?next=...
   - Không có hồ sơ hoặc tài khoản bị khóa → đăng xuất, về login.html (?locked=1 nếu bị khóa)
   - Truy vấn hồ sơ bị lỗi (mạng, tạm thời) → giữ nguyên phiên, không đăng xuất
   Trả về { session, hoSo }. Cũng chỉ là kiểm tra ở giao diện; quyền thật do RLS quyết định. */
export async function yeuCauDangNhap() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    location.replace(trang('login.html') + '?next=' + encodeURIComponent(location.pathname + location.search));
    return new Promise(() => {});          // dừng mã của trang trong lúc trình duyệt chuyển trang
  }
  const { data: hoSo, error } = await supabase.from('nguoi_dung')
    .select('user_id, vai_tro, trang_thai, khu_dan_cu_id').eq('user_id', session.user.id).maybeSingle();
  // Lỗi mạng hoặc lỗi tạm thời: không đăng xuất. Quyền thật vẫn do RLS ở database chặn.
  if (error) return { session, hoSo: null };
  if (!hoSo || hoSo.trang_thai === 'bi_khoa') {
    await supabase.auth.signOut();
    location.replace(trang('login.html') + (hoSo ? '?locked=1' : ''));
    return new Promise(() => {});
  }
  return { session, hoSo };
}

/* Kiểm tra người đang mở trang có đúng vai trò không (ĐH-01, ĐH-02, ĐH-04).
   - Chưa đăng nhập            → login.html?next=...
   - Tài khoản bị khóa         → đăng xuất, về login.html?locked=1
   - Đúng tài khoản, sai vai trò → về trang mặc định của vai trò đó
   Đây chỉ là kiểm tra ở giao diện để ẩn trang; quyền thật do RLS ở database quyết định. */
export async function yeuCauVaiTro(vaiTro) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    location.replace(trang('login.html') + '?next=' + encodeURIComponent(location.pathname + location.search));
    return new Promise(() => {});          // dừng mã của trang trong lúc trình duyệt chuyển trang
  }
  const { data: hoSo } = await supabase.from('nguoi_dung')
    .select('user_id, ho_ten, email, vai_tro, trang_thai, khu_dan_cu_id')
    .eq('user_id', session.user.id).maybeSingle();
  if (!hoSo || hoSo.trang_thai === 'bi_khoa') {
    await supabase.auth.signOut();
    location.replace(trang('login.html') + (hoSo ? '?locked=1' : ''));
    return new Promise(() => {});
  }
  if (hoSo.vai_tro !== vaiTro) {
    location.replace(trang(TRANG_CHU_VAI_TRO[hoSo.vai_tro] || 'index.html'));
    return new Promise(() => {});
  }
  // Nút Đăng xuất trên header phải xóa phiên thật, không chỉ chuyển trang
  document.querySelectorAll('.cdd-header a.dropdown-item.text-danger').forEach(a =>
    a.addEventListener('click', (e) => { e.preventDefault(); dangXuat(); }));
  return hoSo;
}

// Thay tên mẫu trên header (layout.js) bằng tên thật
export function hienNguoiDung(ten, moTa) {
  const u = document.querySelector('.cdd-header .cdd-user');
  if (!u || !ten) return;
  const chuCai = ten.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const av = u.querySelector('.cdd-avatar');
  if (!av.querySelector('img')) av.textContent = chuCai;   // đã có ảnh đại diện thì giữ ảnh
  u.querySelector('.name').textContent = ten;
  if (moTa) u.querySelector('.meta').textContent = moTa;
}

/* Dịch lỗi sang tiếng Việt có dấu.
   Hàm trong database báo lỗi bằng chữ không dấu (error.message); bảng dưới ghép đúng từng thông điệp. */
const LOI = {
  // xac_nhan_ma (03_ham_xac_nhan_ma_va_luot_con_lai.sql)
  'Can dang nhap de xac nhan ma': 'Bạn cần đăng nhập để xác nhận mã.',
  'Chi tai khoan doi tac moi xac nhan duoc ma': 'Chỉ tài khoản đối tác mới xác nhận được mã.',
  'Tai khoan dang bi khoa': 'Tài khoản đang bị khóa. Vui lòng liên hệ Ban quản lý.',
  'Cua hang chua duoc duyet': 'Cửa hàng đang chờ duyệt. Bạn dùng được chức năng này sau khi Ban quản lý duyệt hồ sơ.',
  'Tong hoa don khong hop le': 'Tổng hóa đơn không hợp lệ.',
  'So tien tiet kiem khong hop le': 'Số tiền tiết kiệm không hợp lệ.',
  'Khong tim thay ma': 'Không tìm thấy mã này. Vui lòng kiểm tra lại.',
  'Ma khong thuoc cua hang cua ban': 'Mã này không thuộc voucher của cửa hàng bạn.',
  'Ma da duoc su dung': 'Mã này đã được sử dụng trước đó, không dùng được lần hai.',
  'Ma khong con hieu luc': 'Mã không còn hiệu lực (đã hết hạn hoặc đã được cư dân trả lại).',
  'Ma da het han giu cho': 'Mã đã hết hạn giữ chỗ.',
  // bat_tat_voucher (database/04_rls.sql)
  'Can dang nhap': 'Bạn cần đăng nhập.',
  'Khong tim thay voucher': 'Không tìm thấy voucher.',
  'Chi bat tat duoc voucher dang chay hoac tam tat': 'Chỉ bật hoặc tắt được voucher đang chạy hoặc tạm tắt.',
};
const LOI_THEO_MA = {
  '42501': 'Bạn không có quyền thực hiện thao tác này.',          // RLS chặn
  '23514': 'Dữ liệu chưa hợp lệ (vi phạm ràng buộc của database). Vui lòng kiểm tra lại các ô.',
  '23503': 'Dữ liệu tham chiếu không tồn tại (khu dân cư hoặc ngành hàng).',
  '23502': 'Còn ô bắt buộc chưa nhập.',
  'PGRST202': 'Database chưa có hàm này. Hãy chạy các file SQL trong thư mục database.',
};
export function dichLoi(error) {
  if (!error) return '';
  const msg = error.message || String(error);
  if (LOI[msg]) return LOI[msg];
  if (LOI_THEO_MA[error.code]) return LOI_THEO_MA[error.code];
  if (/row-level security/i.test(msg)) return LOI_THEO_MA['42501'];
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng rồi thử lại.';
  return 'Có lỗi xảy ra: ' + msg;
}

// "31/10/2026" → "2026-10-31"; trả về null nếu không phải ngày hợp lệ
export function doiNgay(s) {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(s || '');
  if (!m) return null;
  const [d, mo, y] = [+m[1], +m[2], +m[3]];
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
// "2026-10-31" → "31/10/2026"
export const hienNgay = (iso) => iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—';
// Ngày hôm nay dạng năm-tháng-ngày theo giờ máy người dùng
export const homNay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Chống chèn mã HTML khi hiển thị chữ do người dùng nhập
export const anToan = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
