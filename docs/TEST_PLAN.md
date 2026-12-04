# IE104 · Nhóm 13 · Kế hoạch kiểm thử CuDanDeals

**Phạm vi.** Theo dõi một lượt ưu đãi từ lúc cư dân nhận mã đến khi trả lại hoặc được cửa hàng xác nhận. Trả mã phải hoàn lượt. Dùng mã phải giữ nguyên số lượt còn lại và ghi nhận thời điểm dùng.

| Chức năng | Tần suất | Thiệt hại | Tích | Mức và lý do |
|---|---:|---:|---:|---|
| Nhận mã | 3 | 3 | 9 | Unit kiểm tra hiển thị, Integration kiểm tra giới hạn 10, E2E đối chiếu mã trong Ví |
| Trả mã | 2 | 2 | 4 | Unit kiểm tra ẩn mã, Integration kiểm tra hoàn lượt và hạn giữ |
| Xác nhận mã | 2 | 3 | 6 | Unit kiểm tra giờ dùng trong Ví, Integration kiểm tra hóa đơn và trạng thái dùng một lần |

Điểm là ước lượng đề xuất theo thang 1–3. Nhận mã mở đầu mọi giao dịch. Xác nhận sai ảnh hưởng quyền lợi tại quầy. Trả sai làm mất cơ hội nhận của cư dân khác. Chọn một E2E cho luồng có điểm cao nhất để kịp demo.

**Môi trường.** Node 24, node:test, PostgreSQL tạm bằng PGlite, Playwright Chromium và Supabase test riêng. Chạy `npm test` ở thư mục gốc. Mỗi ca SQL có giao dịch riêng. Danh tính được mô phỏng cục bộ. TC-13 dùng tài khoản thử qua giao diện thật.

**Ngoài phạm vi.** Duyệt cửa hàng, AI, báo cáo, tải đồng thời và kiểm thử nhiều trình duyệt được để lại do giới hạn 90 phút. Integration gọi hàm SQL trực tiếp, chưa kiểm tra lớp HTTP Supabase. Không dùng database dev.

**Phân công đề xuất.** Uyên tổng hợp và demo. Ba thành viên còn lại lần lượt phụ trách Unit, Integration và E2E. Cả nhóm cùng đối chiếu kết quả và ôn vấn đáp.
