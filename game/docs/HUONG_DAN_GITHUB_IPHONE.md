# HƯỚNG DẪN ĐÓNG GÓI LÊN GITHUB & CÀI CHƠI OFFLINE 100% TRÊN IPHONE X

Bộ mã nguồn này có tổng dung lượng ~**105 MB**, tệp lớn nhất chỉ **3,64 MB** (nhỏ hơn rất nhiều so với giới hạn 100 MB/tệp và 1 GB/trang của GitHub Pages), đã cấu hình sẵn `.nojekyll`, `manifest.webmanifest`, `sw.js` thông minh và `.github/workflows/deploy-pages.yml` nên bạn chỉ cần đưa lên GitHub là chạy ngay trên iPhone X!

---

## PHẦN 1: ĐƯA SOURCE GAME LÊN GITHUB & BẬT GITHUB PAGES

### Cách A — Dùng dòng lệnh `git` (Nhanh & Ổn định nhất cho 1.900 tệp)

1. **Giải nén file ZIP** ra một thư mục trên máy tính (ví dụ: `D:\mhgh-master-github`).
2. Đăng nhập [https://github.com](https://github.com) → bấm dấu **`+`** góc phải → chọn **New repository**.
   - **Repository name:** đặt là `mong-huyen-giang-ho` (không dấu).
   - Chọn **Public** *(GitHub Pages miễn phí yêu cầu Public; nếu bạn có GitHub Pro có thể chọn Private)*.
   - **Không** tick *Add a README file* → bấm **Create repository**.
3. Mở **Command Prompt / PowerShell / Terminal** ngay trong thư mục vừa giải nén (`D:\mhgh-master-github`) và chạy lần lượt các lệnh sau *(thay `TEN_GITHUB_CUA_BAN` bằng tên tài khoản GitHub của bạn)*:

```bash
git init
git branch -M main
git add .
git commit -m "Release Mong Huyen Giang Ho V4.0 Full 146 Heroes Offline"
git remote add origin https://github.com/TEN_GITHUB_CUA_BAN/mong-huyen-giang-ho.git
git push -u origin main
```

### Cách B — Dùng phần mềm GitHub Desktop (Không cần gõ lệnh)

1. Tải và cài **GitHub Desktop** tại `desktop.github.com`, đăng nhập tài khoản GitHub.
2. Chọn **File → Add Local Repository...** → chọn thư mục đã giải nén (`mhgh-master-github`) → nếu hỏi tạo repo mới thì bấm **create a repository** (giữ nguyên đường dẫn).
3. Gõ mô tả `Upload MHGH V4` → bấm **Commit to main**.
4. Bấm **Publish repository** (bỏ tick *Keep this code private* để dùng GitHub Pages miễn phí) → chờ tải lên hoàn tất.

### Kích hoạt GitHub Pages (Bắt buộc — 30 giây)

1. Vào trang kho GitHub của bạn → bấm tab **Settings** (bánh răng) → chọn mục **Pages** ở cột trái.
2. Tại mục **Build and deployment → Source**:
   - Chọn **GitHub Actions** *(vì bộ source đã có sẵn workflow `.github/workflows/deploy-pages.yml`)*;
   - **HOẶC** chọn **Deploy from a branch** → Branch: **`main`**, Folder: **`/ (root)`** → bấm **Save**.
3. Chờ khoảng **1–3 phút** (xem tiến trình xanh lá tại tab **Actions**). Khi xong, GitHub sẽ hiện đường link HTTPS chính thức của game:
   ```
   https://TEN_GITHUB_CUA_BAN.github.io/mong-huyen-giang-ho/
   ```

---

## PHẦN 2: CÀI ĐẶT & CHƠI OFFLINE 100% TRÊN IPHONE X

> **LƯU Ý QUAN TRỌNG:** Trên iPhone, **BẮT BUỘC mở bằng trình duyệt Safari mặc định** (không mở bên trong Zalo, Messenger hay Chrome vì iOS chỉ cho phép Safari cài PWA màn hình chính và giữ bộ nhớ đệm offline!).

1. Mở **Safari** trên iPhone X và truy cập đường link GitHub Pages của bạn:
   `https://TEN_GITHUB_CUA_BAN.github.io/mong-huyen-giang-ho/`
2. Chờ thanh tải hoàn tất → bấm **Vào Game**. Lúc này lõi game (giao diện, âm thanh, 5 tướng khởi đầu, Chương 1) đã tự động lưu vào bộ nhớ máy.
3. **Tải toàn bộ 146 tướng về máy (để chơi ngoại tuyến mọi tướng):**
   - Trên màn hình chính, bấm nút **Cài Đặt** (biểu tượng bánh răng góc phải).
   - Bấm nút vàng **📥 Tải Toàn Bộ 146 Tướng Về Máy (Offline 100%)**.
   - Giữ màn hình sáng khoảng 20–45 giây cho tới khi thanh tiến trình báo **✅ Đã tải 100% toàn bộ tài nguyên offline**!
4. **Thêm ra Màn hình chính như app cài đặt:**
   - Bấm nút **Chia sẻ (Share — ô vuông có mũi tên hướng lên)** ở thanh dưới Safari.
   - Vuốt xuống và chọn **Thêm vào MH chính (Add to Home Screen)**.
   - Đặt tên **`Mộng Huyễn GH`** → bấm **Thêm (Add)**.
5. **Kiểm tra chế độ Máy Bay (Offline 100%):**
   - Đóng hẳn Safari → **Bật Chế độ Máy Bay (Tắt Wi-Fi + 4G/5G)**.
   - Mở biểu tượng **Mộng Huyễn GH** ngay trên Màn hình chính iPhone X.
   - Game chạy toàn màn hình tràn viền tai thỏ, có đầy đủ 146 võ hiệp, 4 Thần Thú, 7 Chương bản đồ, âm thanh, VFX WebGL và tự động lưu tiến trình!

---

## PHẦN 3: MẸO TRẢI NGHIỆM NHANH TRÊN IPHONE X

- **Nút `(GM)` nổi bên trái màn hình:** Bấm vào để mở **BẢNG GM** — tìm A–Z hoặc mở khóa ngay toàn bộ **146 Võ Hiệp gốc** (như *Lạc Long Quân, Phù Đổng Thiên Vương, Kiều Phong, Dương Quá, Độc Cô Cầu Bại...*), nhận tài nguyên hoặc thử Giftcode `GM`.
- **Chuyển đổi 2 Giao Diện:** Vào **Cài Đặt** để đổi qua lại giữa **Hoàng Cung VC9 (Đỏ-Vàng)** và **Cổ Điển Ngọc Bích (Xanh Ngọc)**.
- **Tiết kiệm pin trên iPhone X:** Nếu chơi lâu thấy ấm máy, vào **Cài Đặt → VFX: Tiết Kiệm Pin**.
- **Chơi trên máy tính Windows:** Giải nén và bấm đúp **`Choi_Tren_Windows.bat`** (không cần Internet, không cần cài thêm gì nếu máy có Python hoặc Node.js).
