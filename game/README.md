# Mộng Huyễn Giang Hồ — Bản Gốc Offline Đầy Đủ (V4.0 · GitHub Pages & iPhone X)

Bộ mã nguồn hoàn chỉnh, **100% tĩnh (static HTML5/CSS/JS + WebGL)** kết hợp đầy đủ tài nguyên sạch đã kiểm duyệt từ cả **2 bản gốc (`mhgh-vc9.apk` + `MHGH.zip`)**, đóng gói sẵn để đẩy thẳng lên **GitHub Pages** và cài thành ứng dụng chơi **Offline hoàn toàn trên iPhone X** cũng như Windows.

## ✨ Điểm Nổi Bật Đầy Đủ Nhất (V4.0 Master)

| Hạng mục | Nội dung thực tế trong mã nguồn |
|---|---|
| **Võ Hiệp gốc có chuyển động 30fps** | **146 Võ Hiệp** (đủ 5 tướng khởi đầu + 50 tướng Tư Chất 16 UR như *(Chính) Lạc Long Quân, Phù Đổng Thiên Vương, Dương Quá, Kiều Phong, Độc Cô Cầu Bại...*) |
| **Thần Thú & Linh Thú** | **4 Thần Thú** (`Bạch Kỳ Lân` trắng-xanh `feiyunchedian1`, `Cửu Vĩ Hồ`, `Bạch Long`, `Long Quy`) + **20 Linh Thú** (`item_lingshou`) |
| **Chiến Dịch Giang Hồ** | **7 Chương Bản Đồ Vẽ Tay Tương Tác (`chapter1..7.webp`)** với **49 ải** đặt đúng tọa độ `(x, y)` từ `map_zhangjie.pak.txt`, đánh **Đa Đợt (`Đợt 1/2 → Cảnh Báo Boss → Đợt 2/2`)** |
| **Hiệu ứng & Âm thanh gốc** | **223 hệ thống `EazyParticles` WebGL**, **141 thư pháp `BigSkillName`**, **65 giọng tuyệt kỹ võ hiệp**, **40 BGM/SFX MP3 chuẩn iOS Safari** |
| **Đầy đủ 21 màn hình thật** | Login · Home Hoàng Cung · Bản Đồ Giang Hồ · Chiến Đấu 2ndGenUI (có icon Buff trên thẻ tướng + 6 Ngọc Nộ + Sát Thương kết trận) · Chi Tiết Tướng (Tranh Lớn + 30fps) · Trang Bị 3 Tab (Cường Hóa / Phụ Linh / Khảm Ngọc) · Bồi Dưỡng 4 Thanh · Đột Phá `+5%` · Thăng Cấp Kỹ Năng · Đội Ngũ & 268 Duyên Phận · Quản Lý Võ Hiệp · 32 Bảo Vật · Thần Thú/Linh Thú · Chiêu Mộ 3 Cửa + Thái Cực Mở Cửa · Kỳ Ngộ 6 Tab · Thương Hội Kệ Gỗ 3×3 · Túi Đồ 5 Cột · Đồ Giám 146 Tướng · PVE Hub · Danh Tướng Lầu · Hoa Sơn Luận Kiếm · Bang Hội · BẢNG GM (Lọc A–Z toàn bộ 146 tướng) · Cài Đặt (Chuyển Đổi 2 Giao Diện Hoàng Cung VC9 / Cổ Điển Ngọc Bích + Tải Offline 100%) |
| **An toàn & Offline 100%** | 0 file `.apk/.dex/.so/.exe`, 0 SDK quảng cáo, 0 API/CDN ngoài. Lưu tiến trình kép bằng `localStorage` + `IndexedDB`. |

## 📁 Cấu Trúc Mã Nguồn (Sẵn Sàng Push GitHub)

```text
├── .github/workflows/deploy-pages.yml   # Tự động xuất bản GitHub Pages khi push
├── .nojekyll                            # Bảo toàn toàn bộ thư mục tĩnh trên GitHub Pages
├── index.html                           # Giao diện 21 màn hình chuẩn iPhone X
├── manifest.webmanifest                 # Cấu hình PWA cài màn hình chính iPhone
├── sw.js                                # Service Worker thông minh (lõi + tải full 146 tướng)
├── Choi_Tren_Windows.bat                # Chạy offline 1-click trên máy tính Windows
├── css/                                 # theme.css, layout.css, screens.css, battle.css
├── js/
│   ├── core/                            # state.js, audio.js, pwa.js
│   ├── engine/                          # eazy-particles.js, sprite-engine.js, battle-engine.js
│   ├── ui/                              # helpers, header-home, heroes-screens, gear-inventory, world-screens, gm-settings
│   └── main.js                          # Khởi tạo song song & điều hướng
├── icons/                               # Biểu tượng iPhone (180/192/512px)
├── assets/                              # 1.918 tệp tài nguyên sạch (~105 MB, mọi tệp < 3.7 MB)
├── tools/                               # build_full_master.py, build_sw.py
└── docs/
    ├── HUONG_DAN_GITHUB_IPHONE.md       # Hướng dẫn từng bước đưa lên GitHub & cài vào iPhone X
    ├── SECURITY_AUDIT.md                # Báo cáo quét bảo mật 2 nguồn gốc
    └── TEST_REPORT_V4_FULL.md           # Báo cáo kiểm thử tự động Chromium, WebKit & Offline
```

## 🚀 Bắt Đầu Nhanh

- **Trên iPhone X (qua GitHub Pages — Khuyên dùng):** Xem hướng dẫn chi tiết từng bước tại [`docs/HUONG_DAN_GITHUB_IPHONE.md`](./docs/HUONG_DAN_GITHUB_IPHONE.md).
- **Trên Windows (Offline ngay lập tức):** Giải nén thư mục và bấm đúp vào `Choi_Tren_Windows.bat`.
