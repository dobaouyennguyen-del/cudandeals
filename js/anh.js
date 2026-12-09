// CuDanDeals.vn – Tải ảnh lên Supabase Storage (kho "anh", tạo bằng database/10_kho_anh.sql)
// Mỗi ảnh nằm trong thư mục mang mã tài khoản: anh/<user_id>/<loai>-<thời gian>-<ngẫu nhiên>.<đuôi>
import { supabase } from './supabase-config.js';

const KHO = 'anh';
const TOI_DA = 5 * 1024 * 1024;                                   // 5MB
const DUOI = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const laDuongDanAnh = (s) => /^https?:\/\//.test(s || '');

/* Tải một ảnh lên, trả về đường dẫn công khai. Ném Error với thông báo tiếng Việt để hiện cho người dùng. */
export async function taiAnhLen(file, loai) {
  if (!DUOI[file.type]) throw new Error('Chỉ nhận ảnh JPG, PNG hoặc WebP.');
  if (file.size > TOI_DA) throw new Error('Ảnh lớn hơn 5MB. Vui lòng chọn ảnh nhỏ hơn.');
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Vui lòng đăng nhập lại.');
  const duongDan = `${user.id}/${loai}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${DUOI[file.type]}`;
  const { error } = await supabase.storage.from(KHO).upload(duongDan, file, { contentType: file.type, cacheControl: '31536000' });
  if (error) { console.error(error); throw new Error('Không tải được ảnh lên. Vui lòng thử lại sau.'); }
  return supabase.storage.from(KHO).getPublicUrl(duongDan).data.publicUrl;
}

/* Xóa ảnh cũ trong kho khi đã thay bằng ảnh khác. Lỗi thì bỏ qua, không làm hỏng việc đang làm. */
export async function xoaAnh(url) {
  const m = String(url || '').match(/\/object\/public\/anh\/(.+)$/);
  if (!m) return;
  try { await supabase.storage.from(KHO).remove([decodeURIComponent(m[1])]); } catch (_) {}
}
