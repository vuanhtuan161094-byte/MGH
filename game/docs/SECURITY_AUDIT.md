# BÁO CÁO KIỂM TRA BẢO MẬT & NGUỒN TÀI NGUYÊN (V4.0 MASTER)

## 1. Nguồn Dữ Liệu Được Kiểm Duyệt
1. **`mhgh-vc9.apk`** (`vc9-5e6ca05e`, 650,2 MB): Giải nén `rk/obb.bin` (528,8 MB — gói giao diện Hoàng Cung VC9 & toàn bộ 741 thư mục nhân vật) và `rk/server.zip` (toàn bộ bảng dữ liệu cấu hình giải mã `*.pak.txt`).
2. **`MHGH.zip`** (592,8 MB): Đối chiếu bổ sung ảnh giao diện gốc, bản đồ 7 chương, giọng nói nhân vật, âm thanh nền/kỹ năng và tệp VFX `particle1..6.fx`.

## 2. Những Thành Phần Nguy Cơ Đã Loại Bỏ Hoàn Toàn
Khi phân tích 2 gói nguồn gốc Android, hệ thống phát hiện và **LOẠI BỎ 100%** các thành phần không an toàn hoặc không cần thiết trước khi đóng gói vào bộ source V4.0:
- ❌ Toàn bộ mã thực thi nhị phân Android/Windows: `.apk`, `.dex`, `.so` (`libTTMX.so`), `.jar`, `.exe`, `.dll`, `.bat` gốc, máy chủ Python/MySQL server.
- ❌ Toàn bộ SDK bên thứ 3 trong APK gốc: SDK quảng cáo/theo dõi, cổng thanh toán IAP, thư viện mạng kết nối máy chủ từ xa (IP/domain server lậu cũ).
- ❌ Toàn bộ tệp chứng chỉ/khóa ký APK (`META-INF/*.RSA`, `*.SF`).

## 3. Thành Phần Sạch Được Trích Xuất Vào Bộ Source V4.0
Chỉ trích xuất **thuần dữ liệu tĩnh (ảnh WebP nén sạch, âm thanh MP3 chuẩn iOS Safari, tệp JSON cấu hình)** và tái tạo toàn bộ engine chạy 100% cục bộ bằng HTML5 + Canvas 2D + WebGL1:
- ✅ **1.918 tệp tài nguyên sạch** (`.webp`, `.mp3`, `.json`, `.png`), tổng dung lượng **~105,3 MB**, không có tệp nào vượt 3,7 MB.
- ✅ **0 URL bên ngoài / 0 CDN / 0 lệnh gọi API mạng ngoài** trong toàn bộ mã nguồn `index.html`, `css/*.css`, `js/**/*.js`, `sw.js`.
- ✅ **Lưu dữ liệu thuần cục bộ** (`localStorage` + `IndexedDB`) trên thiết bị người dùng, không gửi dữ liệu ra ngoài.
