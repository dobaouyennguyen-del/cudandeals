/* ==========================================================
   CuDanDeals.vn – Google Analytics 4 và ghi nhận lỗi (app_error)
   - Chỉ gửi dữ liệu khi trang chạy trên domain Production.
     Staging, localhost và bản sao khác không gửi, để số liệu
     chỉ gồm người dùng thật.
   - Được nạp từ js/layout.js nên mọi trang đều có.
   - Bỏ qua lỗi do tiện ích trình duyệt của người dùng gây ra
     (đường dẫn chrome-extension://...) và lỗi không có nội dung.
   - Gọi window.cddBaoLoi('ten_noi_xay_ra', loi) để báo lỗi đã bắt
     bằng try/catch. Lỗi chưa bắt được ghi nhận tự động.
   ========================================================== */
(function () {
  const MA_DO = 'G-NGHZGENQK2';
  const DOMAIN_PRODUCTION = 'cudandeals.vercel.app';
  const TOI_DA_LOI_MOI_TRANG = 5;

  const bat = location.hostname === DOMAIN_PRODUCTION;
  window.CDD_ANALYTICS = bat;

  if (!bat) {
    window.gtag = function () {};
    window.cddBaoLoi = function () {};
    return;
  }

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', MA_DO);

  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + MA_DO;
  document.head.appendChild(s);

  const TU_TIEN_ICH = /(chrome|moz|safari|safari-web)-extension:\/\//;

  let daBao = 0;
  function guiLoi(noiXayRa, thongBao, tep, dong) {
    if (daBao >= TOI_DA_LOI_MOI_TRANG) return;
    daBao++;
    gtag('event', 'app_error', {
      error_where: String(noiXayRa || '').slice(0, 100),
      error_message: String(thongBao || '').slice(0, 100),
      error_file: String(tep || '').split('/').pop().split('?')[0].slice(0, 100),
      error_line: dong || 0,
      page_path: location.pathname
    });
  }

  window.cddBaoLoi = function (noiXayRa, loi) {
    guiLoi(noiXayRa, loi && loi.message ? loi.message : loi);
  };

  window.addEventListener('error', function (e) {
    if (!e.message) return;
    if (TU_TIEN_ICH.test(e.filename || '')) return;
    guiLoi('window.onerror', e.message, e.filename, e.lineno);
  });

  window.addEventListener('unhandledrejection', function (e) {
    const r = e.reason;
    if (r === undefined || r === null || r === '') return;
    if (TU_TIEN_ICH.test((r && r.stack) || '')) return;
    guiLoi('unhandledrejection', r && r.message ? r.message : r);
  });
})();
