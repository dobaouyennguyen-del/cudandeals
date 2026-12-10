import {test,before,after} from 'node:test'
import a from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
// FR-7.3: điểm đánh giá thật (database/12_diem_danh_gia.sql). Chỉ mô phỏng trong PostgreSQL tạm, không kết nối Supabase.
const db=new PGlite()
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const partner=uid(2),other=uid(3),admin=uid(4),V=uid(10),V2=uid(11),VCHO=uid(12),VKHU=uid(13)
const rows=async(sql,args=[])=>(await db.query(sql,args)).rows
const one=async(sql,args=[])=>(await rows(sql,args))[0]
const as=async user=>{await db.exec(`delete from test_actor; insert into test_actor values ('${user}')`)}
let seq=100
// Thêm một cư dân đã dùng mã voucher và đánh giá; trả về id đánh giá
async function danhGia(voucher,sao,noiDung,hoTen,khu){
  const u=uid(seq++),m=uid(seq++)
  await db.exec(`insert into auth.users values ('${u}',null,'${JSON.stringify({ho_ten:hoTen,khu_dan_cu_id:khu||null})}')`)
  await db.exec(`insert into ma_uu_dai(ma_uu_dai_id,ma_code,cu_dan_id,voucher_id,trang_thai,han_giu_cho)
    values ('${m}','C${seq}','${u}','${voucher}','da_dung',now()+interval '1 day')`)
  await db.exec(`insert into danh_gia(ma_uu_dai_id,so_sao,noi_dung,ngay_danh_gia) values ('${m}',${sao},$$${noiDung}$$,now()+interval '${seq} minutes')`)
  return u
}
before(async()=>{
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
    create table test_actor(id uuid);
    create function auth.uid() returns uuid language sql as 'select id from public.test_actor';`)
  for(const f of ['01_schema','02_ham_nhan_ma','03_ham_xac_nhan_ma_va_luot_con_lai','04_rls','12_diem_danh_gia'])
    await db.exec(readFileSync('database/'+f+'.sql','utf8'))
})
after(()=>db.close())
function scenario(name,fn){
  test(name,async()=>{
    await db.exec('begin')
    try{
      await db.exec(`insert into khu_dan_cu(khu_dan_cu_id,ten_khu) values ('a','Khu A'),('b','Khu B');
        insert into auth.users values ('${partner}',null,'{"vai_tro":"doi_tac"}'),('${other}',null,'{"vai_tro":"doi_tac"}'),('${admin}',null,'{}');
        update nguoi_dung set vai_tro='ban_quan_ly' where user_id='${admin}';
        insert into cua_hang(cua_hang_id,chu_so_huu_id,ten_cua_hang,trang_thai_duyet) values ('${partner}','${partner}','Quán test','da_duyet'),('${other}','${other}','Quán khác','da_duyet');
        insert into voucher(voucher_id,cua_hang_id,tieu_de,so_luot_toi_da,trang_thai,pham_vi,khu_dan_cu_id) values
          ('${V}','${partner}','V1',9,'dang_chay','cong_khai',null),
          ('${V2}','${partner}','V2',9,'dang_chay','cong_khai',null),
          ('${VCHO}','${partner}','Chờ duyệt',9,'cho_duyet','cong_khai',null),
          ('${VKHU}','${partner}','Riêng khu B',9,'dang_chay','rieng_khu','b')`)
      await fn()
    }finally{await db.exec('rollback')}
  })
}
const diem=async ids=>rows('select * from diem_danh_gia_voucher($1::uuid[]) order by voucher_id',[ids])
const chiTiet=async(id,gh)=>(await one('select chi_tiet_danh_gia_voucher($1,$2) j',[id,gh??20])).j
scenario('TC-17 Voucher chưa có đánh giá không hiện 0 sao',async()=>{
  const u=await danhGia(V2,5,'tốt','Lê An','a'); await as(u)
  const [r]=await diem([V])
  a.equal(r.so_danh_gia,0)
  a.equal(r.diem_trung_binh,null)
  const j=await chiTiet(V)
  a.equal(j.so_danh_gia,0); a.equal(j.diem_trung_binh,null); a.deepEqual(j.danh_sach,[])
  a.deepEqual(j.phan_bo,{5:0,4:0,3:0,2:0,1:0})
})
scenario('TC-18 Một đánh giá 5 sao',async()=>{
  const u=await danhGia(V,5,'rất tốt','Nguyễn Văn Giang','a'); await as(u)
  const [r]=await diem([V])
  a.equal(r.so_danh_gia,1); a.equal(Number(r.diem_trung_binh),5)
  const j=await chiTiet(V)
  a.equal(j.so_danh_gia,1); a.equal(j.phan_bo[5],1); a.equal(j.danh_sach.length,1)
})
scenario('TC-19 Nhiều đánh giá: điểm làm tròn, phân bố, mới nhất trước',async()=>{
  await danhGia(V,5,'một','An Bình','a'); await danhGia(V,4,'hai','Chi Dũng','a')
  const u=await danhGia(V,4,'ba','Em Giang','a'); await as(u)
  const [r]=await diem([V])
  a.equal(r.so_danh_gia,3); a.equal(Number(r.diem_trung_binh),4.3)
  const j=await chiTiet(V)
  a.deepEqual(j.phan_bo,{5:1,4:2,3:0,2:0,1:0})
  a.deepEqual(j.danh_sach.map(x=>x.noi_dung),['ba','hai','một'])
  a.equal(Number((await diem([V])).at(0).diem_trung_binh),4.3)
})
scenario('TC-20 Không lộ dữ liệu nhạy cảm',async()=>{
  const u=await danhGia(V,5,'ok','Trần Thị Mai','a'); await as(u)
  await db.exec(`update nguoi_dung set email='mai@example.com', so_dien_thoai='0900000000' where user_id='${u}'`)
  const chuoi=JSON.stringify(await chiTiet(V))+JSON.stringify(await diem([V]))
  for(const cam of [u,'mai@example.com','0900000000','"ma_code"','ma_uu_dai_id','danh_gia_id','user_id','cu_dan_id'])
    a.ok(!chuoi.includes(cam),'lộ: '+cam)
})
scenario('TC-21 Tên rút gọn',async()=>{
  const u=await danhGia(V,5,'1','Nguyễn Văn Giang','a'); await danhGia(V,5,'2','Giang','a'); await danhGia(V,5,'3','','a'); await danhGia(V,5,'4','  Lê   Hoa  ','a')
  await as(u)
  const ten=(await chiTiet(V)).danh_sach.map(x=>x.ten_hien_thi).sort()
  a.deepEqual(ten,['Cư dân','Cư dân G.','Lê H.','Nguyễn G.'].sort())
})
scenario('TC-22 Phản hồi của cửa hàng hiện đúng đánh giá',async()=>{
  const u=await danhGia(V,3,'tạm','Hà Linh','a')
  await as(partner)
  await db.exec(`update danh_gia set phan_hoi='Cảm ơn bạn', ngay_phan_hoi=now()`)
  await as(u)
  const [d]=(await chiTiet(V)).danh_sach
  a.equal(d.phan_hoi,'Cảm ơn bạn'); a.ok(d.ngay_phan_hoi)
})
scenario('TC-23 Chỉ trả dữ liệu của voucher được xem',async()=>{
  const u=await danhGia(V,5,'ok','Hà Linh','a')
  await danhGia(VCHO,5,'x','Bạn B','a'); await danhGia(VKHU,5,'y','Bạn C','b')
  await as(u)                                    // cư dân khu A
  a.equal(await chiTiet(VCHO),null)              // voucher chờ duyệt
  a.equal(await chiTiet(VKHU),null)              // voucher riêng khu B
  a.deepEqual((await diem([V,VCHO,VKHU])).map(r=>r.voucher_id),[V])
  await as(partner)                              // chủ cửa hàng thấy voucher chờ duyệt của mình
  a.equal((await chiTiet(VCHO)).so_danh_gia,1)
  await as(other)                                // đối tác khác thì không
  a.equal(await chiTiet(VCHO),null)
  await as(admin)                                // Ban quản lý thấy tất cả
  a.equal((await chiTiet(VKHU)).so_danh_gia,1)
  await db.exec(`delete from test_actor`)        // chưa đăng nhập
  a.equal(await chiTiet(V),null)
})
scenario('TC-24 Giới hạn danh sách bình luận',async()=>{
  for(let i=0;i<3;i++)await danhGia(V,5,'n'+i,'Bạn '+i,'a')
  const u=await danhGia(V,5,'n3','Bạn 3','a'); await as(u)
  let j=await chiTiet(V,2); a.equal(j.danh_sach.length,2); a.equal(j.so_danh_gia,4)
  j=await chiTiet(V,0); a.equal(j.danh_sach.length,1)
})
scenario('TC-25 Quyền gọi hàm',async()=>{
  const can=(vaiTro,f)=>one('select has_function_privilege($1,$2,$3) ok',[vaiTro,f,'execute']).then(r=>r.ok)
  a.equal(await can('anon','public.diem_danh_gia_voucher(uuid[])'),false)
  a.equal(await can('anon','public.chi_tiet_danh_gia_voucher(uuid,integer)'),false)
  a.equal(await can('authenticated','public.diem_danh_gia_voucher(uuid[])'),true)
  a.equal(await can('authenticated','public.chi_tiet_danh_gia_voucher(uuid,integer)'),true)
  a.equal(await can('authenticated','public.xem_duoc_voucher(uuid)'),false)
})
