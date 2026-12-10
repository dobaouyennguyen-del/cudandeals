import {test,before,after} from 'node:test'
import a from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
const db=new PGlite()
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const resident=uid(1),partner=uid(2)
const one=async(sql,args=[]) => (await db.query(sql,args)).rows[0]
before(async()=>{
  // Chỉ mô phỏng danh tính trong PostgreSQL tạm, không kết nối Supabase.
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
    create table test_actor(id uuid);
    create function auth.uid() returns uuid language sql as 'select id from public.test_actor';`)
  for(const file of ['01_schema','02_ham_nhan_ma','03_ham_xac_nhan_ma_va_luot_con_lai','08_thong_bao'])
    await db.exec(readFileSync('database/'+file+'.sql','utf8'))
})
after(()=>db.close())
function scenario(name,fn){
  test(name,async()=>{
    await db.exec('begin')
    try{
      await db.exec(`insert into test_actor values ('${resident}');
        insert into auth.users values ('${resident}',null,'{}'),('${partner}',null,'{"vai_tro":"doi_tac"}');
        insert into cua_hang(cua_hang_id,chu_so_huu_id,ten_cua_hang,trang_thai_duyet)
        values ('${partner}','${partner}','Quán test','da_duyet')`)
      for(let n=10;n<=20;n++)await one("insert into voucher(voucher_id,cua_hang_id,tieu_de,so_luot_toi_da,trang_thai) values ($1,$2,'Test',1,'dang_chay')",[uid(n),partner])
      await fn()
    }finally{await db.exec('rollback')}
  })
}
const claim=(n=10)=>one('select * from nhan_ma($1)',[uid(n)])
const giveBack=m=>one('select * from tra_ma($1)',[m.ma_uu_dai_id])
const state=()=>one('select * from ma_uu_dai')
const left=async()=> (await one('select * from luot_con_lai(array[$1::uuid])',[uid(10)])).luot_con_lai
async function reject(action,pattern){
  await db.exec('savepoint expected_error')
  await a.rejects(action,pattern)
  await db.exec('rollback to expected_error')
}
scenario('TC-07 Nhận mã thứ 10 và từ chối mã thứ 11',async()=>{
  for(let n=10;n<20;n++)await claim(n)
  await reject(()=>claim(20),/toi da 10/)
  a.equal((await one("select count(*)::int n from ma_uu_dai where trang_thai='chua_dung'")).n,10)
})
scenario('TC-08 Trả mã hoàn lượt',async()=>{
  const m=await claim()
  a.equal(await left(),0)
  await giveBack(m)
  a.equal((await state()).trang_thai,'da_tra')
  a.equal(await left(),1)
})
scenario('TC-09 Đúng hạn giữ chỗ',async()=>{
  const m=await claim()
  await db.exec('update ma_uu_dai set han_giu_cho=now()')
  await reject(()=>giveBack(m),/het han giu cho/)
  a.notEqual((await state()).trang_thai,'da_tra')
  a.equal(await left(),1)
})
async function checkout(){
  const m=await claim()
  await one('update test_actor set id=$1',[partner])
  return total=>one('select * from xac_nhan_ma($1,$2,0)',[m.ma_code,total])
}
scenario('TC-10 Hóa đơn bằng 0',async()=>{
  const confirm=await checkout()
  await confirm(0)
  const m=await state()
  a.equal(m.trang_thai,'da_dung')
  a.equal(String(m.tong_hoa_don),'0')
  a.ok(m.thoi_diem_dung)
  a.equal(await left(),0)
})
scenario('TC-11 Hóa đơn âm',async()=>{
  const confirm=await checkout()
  await reject(()=>confirm(-1),/Tong hoa don khong hop le/)
  a.equal((await state()).trang_thai,'chua_dung')
})
scenario('TC-12 Không xác nhận hai lần',async()=>{
  const confirm=await checkout()
  await confirm(50000)
  await reject(()=>confirm(60000),/da duoc su dung/)
  const m=await state()
  a.equal(m.trang_thai,'da_dung')
  a.equal(String(m.tong_hoa_don),'50000')
})
// ---- FR-6.1: bốn loại thông báo (08_thong_bao.sql) ----
const bql=uid(3),bqlKhoa=uid(4),partner2=uid(5)
const tb=async(user,loai)=>(await db.query('select noi_dung,lien_ket from thong_bao where nguoi_nhan_id=$1 and loai=$2',[user,loai])).rows
async function themBanQuanLy(){
  await db.exec(`insert into auth.users values ('${bql}',null,'{}'),('${bqlKhoa}',null,'{}'),('${partner2}',null,'{"vai_tro":"doi_tac"}');
    update nguoi_dung set vai_tro='ban_quan_ly' where user_id in ('${bql}','${bqlKhoa}');
    update nguoi_dung set trang_thai='bi_khoa' where user_id='${bqlKhoa}'`)
}
scenario('TC-13 Hồ sơ đối tác mới báo Ban quản lý đang hoạt động',async()=>{
  await themBanQuanLy()
  await db.exec(`insert into cua_hang(cua_hang_id,chu_so_huu_id,ten_cua_hang) values ('${partner2}','${partner2}','Tiệm mới')`)
  const rows=await tb(bql,'ho_so_moi')
  a.equal(rows.length,1)
  a.match(rows[0].noi_dung,/Tiệm mới/)
  a.equal((await tb(bqlKhoa,'ho_so_moi')).length,0)
  a.equal((await tb(resident,'ho_so_moi')).length,0)
})
scenario('TC-14 Duyệt hoặc từ chối hồ sơ báo đúng chủ cửa hàng',async()=>{
  await themBanQuanLy()
  await db.exec(`insert into cua_hang(cua_hang_id,chu_so_huu_id,ten_cua_hang) values ('${partner2}','${partner2}','Tiệm mới')`)
  await db.exec(`update cua_hang set trang_thai_duyet='tu_choi', ly_do_tu_choi='Thiếu giấy phép' where cua_hang_id='${partner2}'`)
  let rows=await tb(partner2,'ho_so_duyet')
  a.equal(rows.length,1)
  a.match(rows[0].noi_dung,/từ chối.*Thiếu giấy phép/)
  await db.exec(`update cua_hang set trang_thai_duyet='da_duyet', ly_do_tu_choi=null where cua_hang_id='${partner2}'`)
  rows=await tb(partner2,'ho_so_duyet')
  a.equal(rows.length,2)
  // cập nhật khác (không đổi trạng thái duyệt) không sinh thêm thông báo
  await db.exec(`update cua_hang set hotline='0900000000' where cua_hang_id='${partner2}'`)
  a.equal((await tb(partner2,'ho_so_duyet')).length,2)
})
scenario('TC-15 Voucher đã lưu sắp hết hạn báo một lần',async()=>{
  const homNay="(now() at time zone 'Asia/Ho_Chi_Minh')::date"
  await db.exec(`update voucher set ngay_ket_thuc=${homNay}+2 where voucher_id='${uid(10)}';
    update voucher set ngay_ket_thuc=${homNay}+10 where voucher_id='${uid(11)}';
    update voucher set ngay_ket_thuc=${homNay}+1 where voucher_id='${uid(12)}';
    insert into voucher_da_luu(cu_dan_id,voucher_id) values ('${resident}','${uid(10)}'),('${resident}','${uid(11)}')`)
  a.equal((await one('select tao_thong_bao_sap_het_han() n')).n,1)
  a.equal((await tb(resident,'sap_het_han')).length,1)
  a.equal((await one('select tao_thong_bao_sap_het_han() n')).n,0)   // gọi lại không tạo trùng
  a.equal((await tb(resident,'sap_het_han')).length,1)
})
scenario('TC-16 Hàm sắp hết hạn chỉ dành cho cư dân đang hoạt động',async()=>{
  await db.exec(`update voucher set ngay_ket_thuc=(now() at time zone 'Asia/Ho_Chi_Minh')::date where voucher_id='${uid(10)}';
    insert into voucher_da_luu(cu_dan_id,voucher_id) values ('${resident}','${uid(10)}');
    update nguoi_dung set trang_thai='bi_khoa' where user_id='${resident}'`)
  a.equal((await one('select tao_thong_bao_sap_het_han() n')).n,0)
  await db.exec(`delete from test_actor`)
  await reject(()=>one('select tao_thong_bao_sap_het_han() n'),/Can dang nhap/)
})
