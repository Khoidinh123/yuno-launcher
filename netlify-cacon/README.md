# Website tài khoản Cá Con

Website riêng theo bố cục đăng nhập tham khảo, dùng logo Cá Con và giao diện xanh dương. Có đăng ký bằng tên tài khoản + mật khẩu, đăng nhập, xem hồ sơ và đăng xuất. Không cần cấu hình Supabase hay máy chủ riêng: dữ liệu nằm trong Netlify Blobs; API chạy bằng Netlify Functions.

## Đưa lên Netlify

Cách dùng Git:
1. Giải nén ZIP, đưa toàn bộ thư mục này lên repository của bạn, gồm package.json, package-lock.json, netlify.toml, public, server và netlify.
2. Trong Netlify, chọn Add new project > Import an existing project và chọn repository.
3. Base directory: thư mục chứa netlify.toml. Build command: npm run build. Publish directory: dist. Functions directory: netlify/functions. Node: 24. Các giá trị đã có trong netlify.toml.
4. Deploy bản production. Mở /auth/sign-up để tạo tài khoản thử, đăng xuất rồi đăng nhập lại.

Cách dùng Netlify CLI từ thư mục đã giải nén:

    npm ci
    npx netlify-cli login
    npm run build
    npx netlify-cli deploy --no-build --dir dist --functions netlify/functions --prod

Website có API phía máy chủ. Kéo riêng dist lên Netlify Drop chỉ đưa được giao diện; hãy dùng Git hoặc CLI để triển khai cả Functions.

## Kiểm tra và phát triển

    npm ci
    npm test
    npm run build
    npx netlify-cli dev

Kiểm tra tự động dùng kho dữ liệu riêng trong bộ nhớ và không chạm tài khoản production. Chạy Netlify Dev để thử với môi trường Blobs local.

## Dữ liệu và phiên đăng nhập

- Tên tài khoản 3–16 ký tự A–Z, a–z, 0–9 hoặc dấu gạch dưới; không phân biệt hoa/thường khi đăng nhập và kiểm tra trùng tên.
- Mật khẩu đăng ký 12–128 ký tự; lưu scrypt N=131072/r=8/p=1 với salt ngẫu nhiên riêng.
- Cookie HttpOnly, Secure trên HTTPS, SameSite=Lax; token ngẫu nhiên 256 bit, phía server chỉ lưu SHA-256. Phiên hết hạn sau 7 ngày và bị thu hồi khi đăng xuất.
- Yêu cầu thay đổi dữ liệu phải là JSON và cùng origin. Có hạn chế yêu cầu ở Netlify và bộ đếm dùng conditional writes trong Blobs.
- Kho production dùng tên ổn định cacon-accounts-v1-production, giữ dữ liệu qua các lần deploy. Deploy Preview dùng kho riêng theo deploy ID.
- Tác vụ cleanup hằng ngày xóa các bản ghi session/rate-limit/device/presence đã hết hạn hơn 24 giờ. Không xóa tài khoản người dùng.
- Chưa có email, khôi phục mật khẩu qua email hoặc đăng nhập Discord/Microsoft. Liên hệ https://discord.gg/cacontaydu để hỗ trợ.
- Launcher cacon.5 đăng nhập bằng website Cá Con qua mã xác nhận và bằng chứng SHA-256 riêng cho từng lần mở đăng nhập. Người dùng phải đối chiếu mã và bấm Cho phép launcher. Yêu cầu hết hạn sau 10 phút và chỉ đổi lấy phiên một lần. Phiên launcher tối đa 30 ngày; token giữ phía Rust và được mã hóa bằng Windows DPAPI.
- Bạn bè Cá Con dùng tên tài khoản Cá Con, có lời mời đến/đã gửi, chấp nhận, từ chối và xóa. Trạng thái trực tuyến chỉ hiện giữa những người đã kết bạn. Danh sách có trên website và launcher.
- Tài khoản chơi Minecraft (Microsoft hoặc offline) vẫn được chọn riêng trong thẻ tài khoản Minecraft. Tài khoản cộng đồng Cá Con không thay thế giấy phép hay phiên Microsoft.

API: POST /api/auth/register, POST /api/auth/login, GET /api/auth/me, POST /api/auth/logout. POST dùng Content-Type application/json và Origin cùng website.

Không đưa token Netlify, khóa dịch vụ hoặc mật khẩu vào public/. SDK Blobs nhận thông tin kết nối ở phía Functions.

Tài liệu triển khai: https://docs.netlify.com/deploy/create-deploys/
Tài liệu Blobs: https://docs.netlify.com/build/data-and-storage/netlify-blobs/

Tham khảo cấu hình scrypt: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

## Website đã triển khai

URL: https://cacontaydu-accounts.netlify.app
Trang quản lý: https://app.netlify.com/projects/cacontaydu-accounts
Project ID: 2469f4cf-9568-4631-afb0-159782bde800

Đã kiểm tra đăng ký, đăng nhập, hồ sơ và đăng xuất trực tiếp trên production. Cấu hình Functions dùng RAM mặc định của Netlify để tương thích gói tài khoản hiện tại.

## API cộng đồng

POST device-start {challenge}, GET device-info?device=..., POST device-approve/device-deny {deviceId}, POST device-poll {deviceId,verifier}. Các route ở dưới /api/auth/. Bearer token của launcher chỉ được cấp sau khi chủ tài khoản duyệt trên web.

GET friends; POST friend-send {username}; POST friend-accept/friend-reject/friend-remove {userId}. Backend kiểm tra người gửi/người nhận, dùng conditional writes để cập nhật một quan hệ bạn bè chung, và không dùng API bạn bè Modrinth.

## Huy hiệu TAB Yuno

Fabric 1.21.4, từ Yuno 8: launcher tự nạp .yuno/client-support.jar bằng fabric.addMods khi bấm Chơi; không thêm huy hiệu vào thư mục mods. Đăng nhập Cá Con trước khi chơi. Hai người cùng bản mod vào cùng địa chỉ máy chủ sẽ thấy logo Cá Con sau tên trong TAB sau khoảng 20–40 giây.

Mod chỉ nhận vé riêng cho huy hiệu (12 giờ, gắn tên Minecraft), không nhận token đăng nhập tài khoản. Vé chuyển qua .yuno/tab-badge.json và được mod đọc rồi xóa; tệp chỉ được nhận trong 10 phút sau khi launcher tạo. Presence hết hạn sau 65 giây không cập nhật; nếu mất mạng icon tự ẩn sau 45 giây. Thành phần được quản lý nội bộ bởi launcher.

Người dùng Minecraft/launcher khác không có mod này sẽ thấy TAB bình thường. Huy hiệu là nhận diện client, không phải xác thực chống giả mạo tài khoản Minecraft; máy chủ offline cho phép chọn tên tùy ý.
