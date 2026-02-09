# Hướng Dẫn Sử Dụng Bot Telegram Quản Lý Nạp Tiền & Đơn Hàng (Node.js)

## 1. Giới Thiệu

Bot Telegram này được phát triển bằng Node.js để tự động hóa quy trình quản lý nạp tiền và đơn hàng cho các sản phẩm dạng tài khoản (acc) và mã nguồn (code). Bot cung cấp các chức năng chính sau:

*   **Nạp tiền thủ công:** Người dùng gửi yêu cầu nạp tiền, Admin duyệt thủ công.
*   **Mua sản phẩm:** Người dùng duyệt danh sách sản phẩm (acc/code) và mua.
*   **Duyệt đơn hàng:** Admin duyệt đơn hàng và gửi thông tin sản phẩm cho người mua.
*   **Lịch sử giao dịch:** Người dùng có thể xem lại lịch sử nạp tiền và mua hàng.

## 2. Cài Đặt và Cấu Hình

### 2.1. Yêu Cầu

*   Node.js (phiên bản 16 trở lên)
*   Trình quản lý gói `pnpm` (hoặc `npm`, `yarn`)

### 2.2. Cài Đặt Dependencies

Truy cập vào thư mục `telegram-bot-js` và cài đặt các gói cần thiết:

```bash
cd /home/ubuntu/telegram-bot-js
pnpm install telegraf sequelize sqlite3
```

### 2.3. Cấu Hình Bot

Bạn cần thay đổi các thông tin sau trong file `bot.js`:

*   `TOKEN`: Token của bot Telegram của bạn. Lấy từ BotFather.
*   `ADMIN_ID`: Chat ID của tài khoản Admin. Đây là ID của người sẽ duyệt các giao dịch nạp tiền và đơn hàng. Bạn có thể lấy Chat ID bằng cách gửi tin nhắn cho bot và dùng một bot khác như `@userinfobot` để lấy ID của bạn.
*   `BANK_INFO`: Thông tin ngân hàng nhận tiền. Ví dụ: `Vietcombank 7773280093 - LAM PHU QUY`.

### 2.4. Chạy Bot

Trong thư mục `telegram-bot-js`, chạy lệnh sau:

```bash
node bot.js
```

## 3. Các Lệnh Dành Cho Người Dùng

*   `/start`: Bắt đầu tương tác với bot và xem thông tin chào mừng, số dư hiện tại.
*   `/nap`: Hiển thị thông tin ngân hàng để nạp tiền và nút "Gửi yêu cầu duyệt". Sau khi chuyển khoản, người dùng nhấn nút và nhập số tiền đã nạp để gửi yêu cầu cho Admin.
*   `/mua`: Hiển thị danh sách các sản phẩm (acc/code) hiện có để người dùng lựa chọn mua.
*   `/lichsu`: Xem lịch sử 5 giao dịch nạp tiền và 5 đơn hàng gần nhất.

## 4. Các Lệnh và Quy Trình Dành Cho Admin

### 4.1. Thêm Sản Phẩm

Admin có thể thêm sản phẩm mới bằng lệnh:

```
/add [tên sản phẩm] [giá] [loại (acc/code)]
```

**Ví dụ:** `/add Tài khoản Netflix 1 tháng 50000 acc`

### 4.2. Duyệt Nạp Tiền

Khi người dùng gửi yêu cầu nạp tiền, bot sẽ gửi một thông báo đến Admin với các nút "Duyệt ✅" và "Từ chối ❌". Admin chỉ cần nhấn vào nút tương ứng để xử lý yêu cầu.

### 4.3. Duyệt Đơn Hàng

Khi người dùng mua sản phẩm, bot sẽ gửi thông báo đến Admin về đơn hàng mới. Admin sẽ nhận được yêu cầu nhập nội dung sản phẩm (tài khoản, mã code,...) để gửi cho người mua. Sau khi Admin nhập nội dung, bot sẽ tự động trừ tiền của người mua và gửi thông tin sản phẩm cho họ.

## 5. Cấu Trúc Cơ Sở Dữ Liệu

Bot sử dụng SQLite để lưu trữ dữ liệu với các bảng chính:

*   **Users:** Lưu trữ thông tin người dùng Telegram (ID, username, số dư).
*   **Products:** Lưu trữ thông tin sản phẩm (tên, giá, loại).
*   **Transactions:** Lưu trữ lịch sử nạp tiền và mua hàng của người dùng.
*   **Orders:** Lưu trữ thông tin các đơn hàng, bao gồm trạng thái và chi tiết sản phẩm đã giao.
