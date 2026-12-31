# BÁO CÁO KIỂM THỬ TOÀN DIỆN — MỘNG HUYỄN GIANG HỒ V4.0 MASTER

**Ngày kiểm thử:** 2026-12-26  
**Phiên bản:** V4.0 Master — Full 146 Võ Hiệp · 4 Thần Thú · 7 Chương Bản Đồ Tương Tác · GitHub Pages & iPhone X Offline

---

## 1. Tóm Tắt Kết Quả Kiểm Thử Tự Động

| Hạng mục kiểm thử | Môi trường kiểm thử | Kết quả | Ghi chú chi tiết |
|---|---|---|---|
| **Cú pháp JS & Tham chiếu tài nguyên** | Node.js 22 + Python audit | ✅ **PASS** | 13/13 file JS không lỗi; 112/112 đường dẫn tĩnh & 100% dữ liệu JSON (146 tướng, 268 duyên phận, 49 ải, 223 hệ thống VFX) không thiếu 1 tệp nào |
| **iPhone X Viewport (375×812, DPR 2x)** | Playwright Chromium (mô phỏng mobile) | ✅ **PASS** | Đã chụp & đối chiếu trực quan toàn bộ **29 màn hình**, `0` Console Error, `0` lỗi 404/Failed Request, `hasOverflowX: false` |
| **Chiến Đấu Đa Đợt & VFX WebGL** | Playwright Chromium + SwiftShader WebGL | ✅ **PASS** | Xác nhận Đợt 1/2 → Cảnh Báo Boss (`⚠ CẢNH BÁO BOSS! ⚠`) → Đợt 2/2 (Boss Ngao Bái) → VFX WebGL 3D (Bàn cờ vây + Thái Cực Vô Nhai Tử không hộp đen) → Icon Buff trên 5 thẻ tướng → Bạch Kỳ Lân ô 6 → 6 Ngọc Nộ → Bảng Chiến Thắng 3 Sao & Thống Kê Sát Thương (`maxStage` mở sang Ải 2) |
| **Bảng GM & Đổi 2 Giao Diện** | Playwright Chromium | ✅ **PASS** | Tìm kiếm & mở khóa UR Tư chất 16 *(Chính) Lạc Long Quân*, đưa ra Đội Trưởng, chuyển đổi mượt giữa Hoàng Cung VC9 và Cổ Điển Ngọc Bích |
| **Chế Độ Máy Bay (Offline Reload)** | Playwright `setOffline(true)` + SW `mhgh-master-v4.0` | ✅ **PASS** | Service Worker hoạt động (`swActive: true`), tải lại toàn trang khi mất mạng hoàn toàn giữ nguyên đủ 146 tướng và dữ liệu lưu *(Chính) Lạc Long Quân* |
| **WebKit Safari (iOS Engine)** | Playwright WebKit 2388 (`375×812`) | ✅ **PASS** | `0` lỗi trang, hiển thị chuẩn Trang Chủ & Bản Đồ Giang Hồ, `heroes: 146`, `overflowX: false` |
| **Windows Desktop Viewport** | Playwright Chromium (`1280×800`) | ✅ **PASS** | `0` lỗi, khung dọc căn giữa sắc nét |
| **Thiết bị vật lý iPhone X & Windows thật** | Chưa có thiết bị vật lý tại máy chủ build | ⚠️ **CHƯA KIỂM CHỨNG TRỰC TIẾP** | Mọi kiểm thử ở trên thực hiện qua môi trường mô phỏng Playwright Chromium & WebKit trên Linux |

---

## 2. Lỗi Phát Hiện Trong Quá Trình QA & Đã Khắc Phục 100%

1. **Chữ lặp trên icon OBB gốc ở Trang Chủ & Thanh Dock:** Đã ẩn `<span>` thừa và giữ nguyên văn bản tiếng Việt sắc nét nằm sẵn trong ảnh OBB; khôi phục logo rồng gốc ở màn hình Đăng Nhập.
2. **Vùng bấm node bản đồ Giang Hồ:** Cố định `.map-nodes-layer` và loại bỏ rung `transform: scale` khi phát sáng để cảm ứng chạm & Playwright click ổn định 100%.
3. **2.093 đường dẫn texture hiệu ứng trong `particles.json` trỏ `.png` gốc (404):** Đã chuẩn hóa toàn bộ sang `assets/particles/*.webp` → giảm số lỗi 404 từ 75 xuống **0** và kích hoạt trọn vẹn hiệu ứng bàn cờ vây 3D + Thái Cực + cầu năng lượng WebGL.
4. **Tràn viền nhẹ lưới 4–5 cột trên màn hình `375px`:** Đã áp dụng `minmax(0, 1fr)`, `min-width: 0` cho `.search-input`, `.roster-grid`, `.form-cols` → `overflowX: false` trên mọi màn hình.
5. **Rơi nhịp sát thương khi `ear_table` kích buff trước frame sát thương:** Đã bổ sung fallback bảo đảm 100% đòn đánh thường và tuyệt kỹ gây sát thương đều tính đúng sát thương khi kết thúc animation.
