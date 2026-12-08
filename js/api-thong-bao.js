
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
