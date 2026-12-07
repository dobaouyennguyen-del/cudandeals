import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const code=readFileSync('js/analytics.js','utf8')

function chay(hostname){
  const scripts=[]
  const handlers={}
  const win={
    location:{hostname,pathname:'/pages/resident/wallet.html'},
    document:{head:{appendChild:s=>scripts.push(s)},createElement:()=>({})},
    addEventListener:(ten,fn)=>{handlers[ten]=fn},
    Date
  }
  win.window=win
  vm.createContext(win)
  vm.runInContext(code,win)
  return {win,scripts,handlers}
}

const sukien=win=>[...win.dataLayer].map(a=>[...a]).filter(a=>a[0]==='event')

test('TC-14 Production nạp Google Analytics',()=>{
  const {win,scripts}=chay('cudandeals.vercel.app')
  assert.equal(win.CDD_ANALYTICS,true)
  assert.equal(scripts.length,1)
  assert.match(scripts[0].src,/googletagmanager\.com\/gtag\/js\?id=G-NGHZGENQK2$/)
})

test('TC-15 Staging và localhost không gửi dữ liệu',()=>{
  for(const host of ['cudandeals-90engkgnv-viec-hoc.vercel.app','localhost','dobaouyennguyen-del.github.io']){
    const {win,scripts}=chay(host)
    assert.equal(win.CDD_ANALYTICS,false,host)
    assert.equal(scripts.length,0,host)
    assert.equal(win.dataLayer,undefined,host)
  }
})

test('TC-16 Lỗi chưa bắt được gửi sự kiện app_error',()=>{
  const {win,handlers}=chay('cudandeals.vercel.app')
  handlers.error({message:'x is not defined',filename:'https://cudandeals.vercel.app/js/api-cu-dan.js?v=2',lineno:230})
  const [loi]=sukien(win)
  assert.equal(loi[1],'app_error')
  assert.deepEqual({...loi[2]},{
    error_where:'window.onerror',
    error_message:'x is not defined',
    error_file:'api-cu-dan.js',
    error_line:230,
    page_path:'/pages/resident/wallet.html'
  })
})

test('TC-17 Mỗi trang chỉ gửi tối đa 5 sự kiện app_error',()=>{
  const {win}=chay('cudandeals.vercel.app')
  for(let i=0;i<20;i++)win.cddBaoLoi('taiVi',new Error('loi '+i))
  assert.equal(sukien(win).length,5)
})

test('TC-18 Bỏ qua lỗi do tiện ích trình duyệt gây ra',()=>{
  const {win,handlers}=chay('cudandeals.vercel.app')
  handlers.error({message:'Unexpected token',filename:'chrome-extension://abcdef/content.js',lineno:1})
  handlers.error({message:'Unexpected token',filename:'moz-extension://abcdef/content.js',lineno:1})
  handlers.unhandledrejection({reason:{message:'Loi tien ich',stack:'Error: Loi tien ich\n    at chrome-extension://abcdef/onboarding.js:48:5'}})
  assert.equal(sukien(win).length,0)
})

test('TC-19 Bỏ qua promise bị từ chối không có nội dung',()=>{
  const {win,handlers}=chay('cudandeals.vercel.app')
  handlers.unhandledrejection({reason:undefined})
  handlers.unhandledrejection({reason:null})
  assert.equal(sukien(win).length,0)
  handlers.unhandledrejection({reason:new Error('Loi that cua ung dung')})
  assert.equal(sukien(win).length,1)
})
