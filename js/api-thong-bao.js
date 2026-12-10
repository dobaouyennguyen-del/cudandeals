
import { supabase } from './supabase-config.js';

// Lay danh sach thong bao cua nguoi dang dang nhap
export async function layThongBao() {
  const { data, error } = await supabase
    .from('thong_bao')
    .select('thong_bao_id, loai, noi_dung, lien_ket, da_doc, thoi_gian')
    .order('thoi_gian', { ascending: false })
    .limit(50);

  if (error) throw error;
  return data;
}

// Danh dau mot thong bao da doc
export async function danhDauDaDoc(id) {
  const { error } = await supabase
    .from('thong_bao')
    .update({ da_doc: true })
    .eq('thong_bao_id', id);

  if (error) throw error;
}

// Danh dau tat ca thong bao chua doc
export async function danhDauTatCaDaDoc() {
  const { error } = await supabase
    .from('thong_bao')
    .update({ da_doc: true })
    .eq('da_doc', false);

  if (error) throw error;
}

// Cu dan mo trang Thong bao: server tu tao thong bao cho voucher da luu sap het han (FR-6.1).
// Ham chi tao khi chua co thong bao cho voucher do. Loi o buoc nay khong duoc chan viec xem thong bao.
export async function capNhatThongBaoSapHetHan() {
  const { error } = await supabase.rpc('tao_thong_bao_sap_het_han');
  if (error) console.warn('Chua cap nhat duoc thong bao sap het han:', error.message);
}
