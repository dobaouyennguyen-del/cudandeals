import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
// Thay riêng kết nối mạng. Các hàm chuyển dữ liệu và lập ví đều lấy từ dự án.
globalThis.window={}
let rows=[]
globalThis.fakeDB={from(table){
  const result={data:table==='ma_uu_dai'?rows:[]}
  return {select:()=>({...result,order:()=>result})}
}}
registerHooks({resolve(name,ctx,next){
  if(name.endsWith('/supabase-config.js'))return {shortCircuit:true,url:'data:text/javascript,export const supabase=globalThis.fakeDB'}
  return next(name,ctx)
}})
const {dichLoi,chuyenVoucher,taiVi}=await import('../../js/api-cu-dan.js')
test('TC-01 Hết lượt',()=>assert.equal(dichLoi({message:'Voucher da het luot'}),'Voucher đã hết lượt nhận.'))
test('TC-02 Đã giữ mã',()=>assert.equal(dichLoi({message:'Ban da giu ma cua voucher nay'}),'Bạn đã giữ mã của voucher này. Xem trong Ví voucher.'))
test('TC-03 Giới hạn 10',()=>assert.equal(dichLoi({message:'Ban dang giu toi da 10 ma chua dung'}),'Bạn đang giữ tối đa 10 mã chưa dùng. Hãy dùng hoặc trả bớt mã.'))
test('TC-04 Còn đúng 0 lượt',()=>assert.equal(chuyenVoucher({},0).left,0))
async function wallet(row){
  window.CDD_DATA={}
  rows=[{voucher_id:'v',ma_code:'CDD-12345678',...row}]
  return taiVi()
}
test('TC-05 Mã đã trả biến mất khỏi ví',async()=>{
  const w=await wallet({trang_thai:'da_tra'})
  assert.deepEqual([w.unused,w.used,w.expired],[[],[],[]])
})
test('TC-06 Ví hiển thị giờ sử dụng',async()=>{
  const w=await wallet({trang_thai:'da_dung',thoi_diem_dung:'2026-10-18T14:30:00+07:00'})
  assert.equal(w.used[0].usedAt,'14:30 · 18/10/2026')
})
