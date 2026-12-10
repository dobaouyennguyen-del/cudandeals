import {test,before,after} from 'node:test'
import a from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

// Kiểm thử phân quyền (RLS) tự động. Tương ứng 20 bài ở database/05_kiem_thu_rls.sql (Bảng 8.1) trên 6 tài khoản mẫu,
// thêm 2 bài về khóa tài khoản. PGlite là PostgreSQL thật nên chính sách RLS có hiệu lực khi chạy dưới vai trò authenticated.
// Không kết nối và không thay đổi dữ liệu trên Supabase.
const db=new PGlite()
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const U={hg:uid(1),mt:uid(2),th:uid(3),sc:uid(4),ab:uid(5),bql:uid(6)} // hoanggiang, minhtu, thanhha, sunrisecoffee, artisanbakery, bql.sunrise
const SC=uid(101),AB=uid(102)
const V=n=>uid(200+n)
const COMBO='Combo bánh + cà phê chỉ 59K'
const vi=(p,q)=>p.localeCompare(q,'vi')

before(async()=>{
  // Mô phỏng Supabase: auth.uid() đọc request.jwt.claims; đặc quyền mặc định cấp cho anon/authenticated trước khi nạp các tệp SQL của dự án.
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claims',true)::json->>'sub','')::uuid $$;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    grant usage on schema auth to anon, authenticated;`)
  for(const file of ['01_schema','02_ham_nhan_ma','03_ham_xac_nhan_ma_va_luot_con_lai','04_rls','06_rls_khu_nganh','08_thong_bao','11_quyen_doc_ma_ban_quan_ly'])
    await db.exec(readFileSync('database/'+file+'.sql','utf8'))
  const role={hg:'cu_dan',mt:'cu_dan',th:'cu_dan',sc:'doi_tac',ab:'doi_tac',bql:'ban_quan_ly'}
  const khu={hg:'sunrise',mt:'sunrise',th:'greenpark',bql:'sunrise'}
  await db.exec(`insert into khu_dan_cu(khu_dan_cu_id,ten_khu) values ('sunrise','Sunrise'),('greenpark','Green Park');
    insert into nganh_hang(nganh_hang_id,ten_nganh) values ('coffee','Cà phê')`)
  for(const k of Object.keys(U)){
    await db.exec(`insert into auth.users values ('${U[k]}','${k}@test.vn','{}')`)
    await db.query('insert into nguoi_dung(user_id,email,vai_tro,khu_dan_cu_id) values ($1,$2,$3,$4) on conflict (user_id) do update set vai_tro=$3,khu_dan_cu_id=$4,email=$2',[U[k],k+'@test.vn',role[k],khu[k]||null])
  }
  await db.exec(`insert into cua_hang(cua_hang_id,chu_so_huu_id,nganh_hang_id,ten_cua_hang,trang_thai_duyet) values
    ('${SC}','${U.sc}','coffee','Sunrise Coffee & Tea','da_duyet'),('${AB}','${U.ab}','coffee','Tiệm Bánh Mì Artisan','da_duyet')`)
  // 9 voucher: Sunrise Coffee 6 (3 đang hiện cho cư dân, 3 không), Artisan 3 (2 đang hiện, 1 tạm tắt); 1 voucher riêng khu Sunrise, 1 riêng khu Green Park
  const vs=[
    [1,SC,'Giảm 30% toàn menu đồ uống','rieng_khu','sunrise','dang_chay'],
    [2,SC,'Giảm 20% đồ uống cuối tuần','cong_khai',null,'dang_chay'],
    [3,SC,'Mua 1 tặng 1 Latte size M','cong_khai',null,'dang_chay'],
    [4,SC,COMBO,'cong_khai',null,'cho_duyet'],
    [5,SC,'Giảm 10% hạng mục cũ','cong_khai',null,'tam_tat'],
    [6,SC,'Voucher đã hết hạn','cong_khai',null,'het_han'],
    [7,AB,'Giảm 15% bánh mì buổi sáng','rieng_khu','greenpark','dang_chay'],
    [8,AB,'Tặng 1 bánh sừng bò','rieng_khu','sunrise','dang_chay'],
    [9,AB,'Tạm tắt combo bánh','cong_khai',null,'tam_tat']]
  for(const [n,shop,title,pv,khuid,tt] of vs)
    await db.query(`insert into voucher(voucher_id,cua_hang_id,nganh_hang_id,pham_vi,khu_dan_cu_id,tieu_de,loai_uu_dai,gia_tri,ngay_ket_thuc,so_luot_toi_da,trang_thai,ngay_duyet)
      values ($1,$2,'coffee',$3,$4,$5,'giam_phan_tram',10,'2099-12-31',50,$6,$7)`,[V(n),shop,pv,khuid,title,tt,tt==='cho_duyet'?null:new Date()])
  await db.exec(`insert into ma_uu_dai(ma_code,cu_dan_id,voucher_id,han_giu_cho) values
    ('CDD-HG2026-001','${U.hg}','${V(1)}',now()+interval '2 days'),
    ('CDD-TH2026-001','${U.th}','${V(7)}',now()+interval '2 days')`)
})
after(()=>db.close())

// Chạy một khối lệnh dưới danh tính một tài khoản, vai trò authenticated, rồi hoàn tác.
async function as(user,fn){
  await db.exec('begin')
  try{
    await db.exec(`set local request.jwt.claims = '{"sub":"${U[user]}","role":"authenticated"}'; set local role authenticated`)
    return await fn(db)
  }finally{await db.exec('rollback')}
}
const titles=r=>r.rows.map(x=>x.tieu_de).sort(vi)
const sel=user=>as(user,q=>q.query('select tieu_de,pham_vi,trang_thai from voucher order by tieu_de'))
const rlsError=/row-level security/
async function rejects(user,sql,pattern){
  await as(user,async q=>{
    await q.exec('savepoint s')
    await a.rejects(()=>q.query(sql),pattern)
    await q.exec('rollback to s')
  })
}
const insertVoucher=(shop,title,tt)=>`insert into voucher(cua_hang_id,tieu_de,loai_uu_dai,pham_vi,so_luot_toi_da,trang_thai) values ('${shop}','${title}','giam_phan_tram','cong_khai',10,'${tt}') returning voucher_id,tieu_de,trang_thai`

// 1. Xem voucher
test('RLS 1.1 Cư dân Sunrise chỉ thấy 4 voucher đang hiện (không thấy voucher chờ duyệt, tạm tắt, hết hạn)',async()=>{
  const r=await sel('hg')
  a.deepEqual(titles(r),['Giảm 20% đồ uống cuối tuần','Giảm 30% toàn menu đồ uống','Mua 1 tặng 1 Latte size M','Tặng 1 bánh sừng bò'].sort(vi))
  a.ok(r.rows.every(x=>x.trang_thai==='dang_chay'))
})
test('RLS 1.2 Cư dân cùng khu thấy giống nhau',async()=>{
  a.deepEqual(titles(await sel('mt')),titles(await sel('hg')))
})
test('RLS 1.3 Cư dân Green Park không thấy voucher riêng của khu Sunrise',async()=>{
  a.deepEqual(titles(await sel('th')),['Giảm 15% bánh mì buổi sáng','Giảm 20% đồ uống cuối tuần','Mua 1 tặng 1 Latte size M'].sort(vi))
})
test('RLS 1.4 Đối tác Sunrise Coffee thấy 6 voucher của mình, gồm cả chờ duyệt, tạm tắt, hết hạn',async()=>{
  const r=await sel('sc')
  a.equal(r.rows.length,6)
  a.ok(['cho_duyet','tam_tat','het_han'].every(t=>r.rows.some(x=>x.trang_thai===t)))
})
test('RLS 1.5 Đối tác Artisan chỉ thấy 3 voucher của mình',async()=>{
  a.equal((await sel('ab')).rows.length,3)
})
test('RLS 1.6 Ban quản lý thấy cả 9 voucher',async()=>{
  a.equal((await sel('bql')).rows.length,9)
})

// 2. Xem cửa hàng
for(const [id,user,who] of [['2.1','hg','Cư dân'],['2.2','sc','Đối tác'],['2.3','bql','Ban quản lý']])
  test(`RLS ${id} ${who} thấy 2 cửa hàng đã duyệt`,async()=>{
    const r=await as(user,q=>q.query('select ten_cua_hang,trang_thai_duyet from cua_hang'))
    a.equal(r.rows.length,2)
    a.ok(r.rows.every(x=>x.trang_thai_duyet==='da_duyet'))
  })

// 3. Xem mã ưu đãi
const codes=user=>as(user,q=>q.query('select ma_code from ma_uu_dai order by ma_code')).then(r=>r.rows.map(x=>x.ma_code))
test('RLS 3.1 Cư dân chỉ thấy mã của mình',async()=>a.deepEqual(await codes('hg'),['CDD-HG2026-001']))
test('RLS 3.2 Cư dân chưa có mã thấy 0 dòng',async()=>a.deepEqual(await codes('mt'),[]))
test('RLS 3.3 Cư dân khu khác chỉ thấy mã của mình',async()=>a.deepEqual(await codes('th'),['CDD-TH2026-001']))
test('RLS 3.4 Đối tác chỉ thấy mã thuộc voucher của cửa hàng mình',async()=>a.deepEqual(await codes('ab'),['CDD-TH2026-001']))

// 4. Thêm voucher của đối tác
test('RLS 4.1 Đối tác thêm voucher chờ duyệt cho cửa hàng của mình',async()=>{
  const r=await as('sc',q=>q.query(insertVoucher(SC,'Thu RLS','cho_duyet')))
  a.equal(r.rows.length,1)
  a.equal(r.rows[0].trang_thai,'cho_duyet')
})
test('RLS 4.2 Đối tác không tự thêm voucher đang chạy',()=>rejects('sc',insertVoucher(SC,'Thu RLS 2','dang_chay'),rlsError))
test('RLS 4.3 Đối tác không thêm voucher vào cửa hàng của người khác',()=>rejects('ab',insertVoucher(SC,'Thu RLS 3','cho_duyet'),rlsError))

// 5. Sửa voucher
const touch=title=>`update voucher set trang_thai=trang_thai where tieu_de='${title}' returning voucher_id`
test('RLS 5.1 Ban quản lý sửa được voucher',async()=>{
  a.equal((await as('bql',q=>q.query(touch(COMBO)))).rows.length,1)
})
test('RLS 5.2 Đối tác không sửa được voucher của cửa hàng khác',async()=>{
  a.equal((await as('ab',q=>q.query(touch(COMBO)))).rows.length,0)
})
test('RLS 5.3 Cư dân không sửa được voucher',async()=>{
  a.equal((await as('hg',q=>q.query(touch('Giảm 30% toàn menu đồ uống')))).rows.length,0)
})

// 6. Đối tác tự duyệt voucher
test('RLS 6.1 Đối tác không chuyển được voucher chờ duyệt sang đang chạy',()=>
  rejects('sc',`update voucher set trang_thai='dang_chay' where tieu_de='${COMBO}'`,/Doi tac chi duoc bat hoac tat voucher da duyet/))

// 7. Khóa tài khoản
test('RLS 7.1 Cư dân không gọi được hàm khóa tài khoản',async()=>{
  await rejects('hg',`select khoa_tai_khoan('${U.sc}',true)`,/Chi Ban quan ly/)
  const r=await db.query('select trang_thai from nguoi_dung where user_id=$1',[U.sc])
  a.equal(r.rows[0].trang_thai,'hoat_dong')
})
test('RLS 7.2 Đối tác bị khóa không thêm được voucher',async()=>{
  await as('bql',async q=>{ // Ban quản lý khóa đối tác, rồi cùng giao dịch đổi sang danh tính đối tác để thử
    await q.query('select khoa_tai_khoan($1,true)',[U.sc])
    await q.exec('reset role')
    const s=await q.query('select trang_thai from nguoi_dung where user_id=$1',[U.sc])
    a.equal(s.rows[0].trang_thai,'bi_khoa')
    await q.exec(`set local request.jwt.claims = '{"sub":"${U.sc}","role":"authenticated"}'; set local role authenticated`)
    await q.exec('savepoint s')
    await a.rejects(()=>q.query(insertVoucher(SC,'Thu khoa','cho_duyet')),/row-level security|bi khoa/)
    await q.exec('rollback to s')
  })
})
