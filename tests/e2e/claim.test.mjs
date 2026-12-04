import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import path from 'node:path'
const env=process.env
const missing=['TEST_URL','TEST_PUBLISHABLE_KEY','TEST_EMAIL','TEST_PASSWORD','TEST_VOUCHER_ID'].filter(k=>!env[k])
test('TC-13 Nhận mã và mở Ví voucher',{skip:missing.length?'Thiếu '+missing.join(', '):false},async()=>{
  const target=new URL(env.TEST_URL).origin
  const config=readFileSync('js/supabase-config.js','utf8')
  assert.ok(!config.includes(target),'Chỉ dùng dự án Supabase test riêng')
  assert.ok(target.startsWith('https://') || target.startsWith('http://127.0.0.1:'))
  assert.match(env.TEST_PUBLISHABLE_KEY,/^sb_publishable_/)
  const client=config.match(/^import .*createClient.*$/m)[0]+
    '\nexport const supabase=createClient('+JSON.stringify(target)+','+JSON.stringify(env.TEST_PUBLISHABLE_KEY)+');'
  const browser=await chromium.launch({headless:env.SHOW_BROWSER!=='1'})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',serviceWorkers:'block'})
    const base='http://localhost:5500'
    // Phục vụ tệp thật ngay trong trình duyệt test. Chỉ thay cấu hình dự án test.
    await page.route(base+'/**',async route=>{
      const file=decodeURIComponent(new URL(route.request().url()).pathname).slice(1)
      if(file==='js/supabase-config.js')return route.fulfill({contentType:'text/javascript',body:client})
      if(!/^(login\.html$|(js|pages|css|assets)\/)/.test(file)||file.includes('..'))return route.abort()
      try{await route.fulfill({path:path.resolve(file)})}catch{await route.abort()}
    })
    await page.goto(base+'/login.html')
    await page.fill('#email',env.TEST_EMAIL)
    await page.fill('#pass',env.TEST_PASSWORD)
    await page.click('#loginForm button[type=submit]')
    await page.waitForURL('**/pages/resident/explore.html')
    await page.goto(base+'/pages/resident/voucher-detail.html?id='+encodeURIComponent(env.TEST_VOUCHER_ID))
    const received=page.waitForResponse(r=>r.url()===target+'/rest/v1/rpc/nhan_ma'&&r.request().method()==='POST',{timeout:20000})
    const [response]=await Promise.all([received,page.click('#codeBtn[data-code]')])
    assert.ok(response.ok(),'RPC nhận mã thất bại, kiểm tra dữ liệu test')
    const m=await response.json()
    try{
      assert.match(m.ma_code,/^CDD-[A-Z0-9]{8}$/)
      assert.equal(m.trang_thai,'chua_dung')
      await page.getByText('Đã nhận mã!',{exact:true}).waitFor()
      await page.waitForFunction(code=>document.querySelector('#claimOv .slot')?.textContent===code,m.ma_code)
      await page.getByRole('link',{name:'Xem trong Ví'}).click()
      await page.locator('.code-chip').filter({hasText:m.ma_code}).first().waitFor()
    }finally{
      // Hoàn lượt của đúng mã vừa tạo để có thể chạy lại.
      const status=await page.evaluate(async id=>{
        const api=await import('/js/api-cu-dan.js')
        return (await api.traMa(id)).trang_thai
      },m.ma_uu_dai_id)
      assert.equal(status,'da_tra')
    }
  }finally{await browser.close()}
})
