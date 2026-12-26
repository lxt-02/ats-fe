# ATS Frontend

Giao diện web cho [ats-microservices](https://github.com/lxt-02/ats-microservices): React 19, TypeScript, Vite.

## Chạy

Cần Node.js 22.22.2 trở lên (hoặc 24.15 trở lên).

```powershell
npm install
npm run dev:mock   # xem giao diện với dữ liệu mẫu, không cần backend
npm run dev:local  # gọi backend thật trên máy này, đăng nhập theo vai trò (không cần Google)
npm run dev        # gọi backend thật, nhân viên đăng nhập bằng tài khoản công ty (SSO)
```

Mở http://localhost:3000. Cổng này trùng với link trong email của backend (`ATS_PORTAL_URL`), và cũng trùng với
Grafana khi backend chạy `--profile monitoring`; muốn chạy cả hai thì đổi cổng một bên.

| Lệnh | Việc |
|---|---|
| `npm run build` | Kiểm tra kiểu và build ra `dist/` |
| `npm run lint` | oxlint |
| `npm test` | Vitest, gọi API giả bằng MSW |

## Chạy thử cả luồng với backend trên máy

1. Trong repo backend: `docker compose up -d --build`, đợi các service báo `healthy`.
2. Trong repo này: `npm install` rồi `npm run dev:local`, mở http://localhost:3000/login và chọn vai trò.

Lần đăng nhập đầu tiên tự tạo ba tài khoản `Local Admin`, `Local Recruiter`, `Local Manager`, vài phòng ban (nếu chưa có) và mẫu
Interview Notes. File mẫu để tải lên nằm trong `dev/samples`. Muốn dùng nhiều vai trò cùng lúc thì mở thêm cửa sổ ẩn danh.

| Vai trò | Việc |
|---|---|
| Nhân viên tuyển dụng | **Tạo tin mới** với trưởng bộ phận là `Local Manager`, bấm **Lưu và gửi duyệt** |
| Trưởng bộ phận | Mở tin, bấm **Duyệt** |
| Nhân viên tuyển dụng | **Đăng tin** |
| Khách | `/careers`: nộp đơn với `cv-sample.pdf` |
| Nhân viên tuyển dụng | Mở đơn, làm theo khung **Bước tiếp theo**: chuyển tới Đạt vòng CV, đặt lịch phỏng vấn kỹ thuật, nhập kết quả bằng `interview-notes-pass.xlsx`, đặt lịch phỏng vấn trưởng bộ phận |
| Trưởng bộ phận | Mở đơn, **Duyệt và phân phòng ban** |
| Nhân viên tuyển dụng | **Tạo thư mời**, **Gửi duyệt** |
| Trưởng bộ phận | Menu **Duyệt thư mời** |
| Nhân viên tuyển dụng | **Gửi cho ứng viên**, rồi **Mở trang của ứng viên (chạy thử trên máy)** để trả lời thay ứng viên |

Các phần khác để thử:

| Vai trò | Việc |
|---|---|
| Quản trị viên | **Quản trị**: vai trò người dùng, phòng ban, các bước quy trình, thời hạn từng bước, phiếu phỏng vấn, email giám đốc nhân sự, thời hạn giữ dữ liệu |
| Nhân viên tuyển dụng | **Phỏng vấn**, mục khung giờ (`/interviews/slots`): mở khung giờ, mời ứng viên ở Đạt vòng CV, bấm **Mở trang đặt lịch (chạy thử trên máy)** để chọn giờ thay ứng viên |
| Nhân viên tuyển dụng | **Đơn ứng tuyển**: chọn nhiều đơn rồi **Gửi kết quả**. **Phỏng vấn**: chọn buổi đã có kết quả rồi **Gửi kết quả** |
| Trưởng bộ phận | **Báo cáo**: lọc, xuất Excel/CSV. **Đơn quá hạn**: đơn sắp hoặc đã quá hạn |
| Khách | `/register`: tạo tài khoản, rồi xem đơn ở `/my-applications` sau khi mở link xác minh trong email |
| Khách | `/personal-data`: xin link để tải hoặc xoá dữ liệu cá nhân |

- Mọi email của hệ thống nằm ở Mailpit, http://localhost:8025. Mở mail ở đó để bấm link xác minh tài khoản, đặt lại mật khẩu, dữ liệu cá
  nhân, giám đốc nhân sự duyệt thư mời (gửi tới địa chỉ khai báo ở **Quản trị › Duyệt thư mời nhận việc**) hoặc trưởng bộ phận trả lời hồ sơ.
- Chuông thông báo, **Mẫu email**, **Email đã gửi** và mục **Email** của đơn cũng do notification-service trả về; service đó tắt thì
  các màn khác vẫn chạy.
- Nếu `.env` của backend đổi `ATS_JWT_SECRET` hoặc `ATS_INTERNAL_TOKEN`, chép giá trị đó sang `.env.local` ở đây rồi chạy lại.
- `dev/local-login.ts` tự ký access token bằng secret dev. Nó chỉ chạy trong dev server, chỉ nhận backend ở localhost và không có trong bản build.

## Nối với backend

Dev server chuyển tiếp `/api` tới đúng service (`vite.config.ts`), nên trình duyệt không gặp CORS:

| Path | Service |
|---|---|
| `/api/v1/auth`, `users`, `departments`, `sso-configurations` | identity-service :8081 |
| `/api/v1/notifications`, `email-templates`, `email-logs`, `public/hm-actions` | notification-service :8083 |
| còn lại | core-service :8082 |

Đổi địa chỉ (và tên công ty trên Career Site, `VITE_COMPANY_NAME`) bằng `.env.local` (xem `.env.example`). Khi có API gateway, chỉ cần đặt `ATS_GATEWAY_URL`. Lúc deploy, web
server phục vụ `dist/` cũng phải chuyển tiếp `/api` và trả `index.html` cho mọi path khác.

### Đăng nhập nội bộ (SSO)

1. Ở nhà cung cấp (Microsoft Entra ID, Google Workspace hoặc Keycloak), tạo ứng dụng OpenID Connect với địa chỉ quay về
   `http://localhost:3000/auth/sso/callback`.
2. Đặt client secret vào một biến môi trường của identity-service có tên bắt đầu bằng `ATS_SSO_`, rồi khởi động lại service.
3. Vào **Administration › Single sign-on**, nhập client ID, tên biến ở bước 2 và địa chỉ issuer rồi lưu. Backend kiểm tra kết nối trước khi lưu.
4. Trang đăng nhập có nút **Login with Corporate ID**. Người chưa có tài khoản ở **Users and roles** sẽ thấy "Access Denied".

Khi chưa cấu hình nhà cung cấp nào, trang đăng nhập hiện nút Google để admin đầu tiên vào được. Phiên của nhân viên hết sau 30 phút
không thao tác (`src/lib/idle.ts`); ứng viên không bị giới hạn này.

### Đăng nhập Google

1. Thêm `http://localhost:3000/auth/google/callback` vào **Authorized redirect URIs** trong Google Cloud Console.
2. Thêm cùng địa chỉ đó vào `GOOGLE_ALLOWED_REDIRECT_URIS` trong `.env` của backend.
3. Người đăng nhập Google lần đầu được tạo với vai trò `CANDIDATE` và chưa vào được portal. Admin đổi vai trò ở **Administration › Users
   and roles**, hoặc thêm sẵn địa chỉ email ở đó; riêng admin đầu tiên phải sửa thẳng trong database `ats_identity`.

Ứng viên đăng nhập bằng LinkedIn thì địa chỉ cần khai báo là `/auth/linkedin/callback`.

## Màn hình

| Đường dẫn | Màn hình | Mã trong SRS |
|---|---|---|
| `/careers`, `/careers/:id` | Danh sách và chi tiết việc đang tuyển (công khai) | SCR-CS-001, 001a |
| `/careers/:id/apply` | Nộp đơn | SCR-CS-002, 002a |
| `/jobs`, `/jobs/new`, `/jobs/:id` | Quản lý job | |
| `/candidates` | Tìm ứng viên | SCR-INTERNAL-003 |
| `/candidates/import` | Import CV | SCR-INTERNAL-001 |
| `/candidates/:id` | Hồ sơ, sửa thông tin đọc từ CV | SCR-INTERNAL-002 |
| `/jobs/:id/matching` | Điểm phù hợp, mời ứng viên cũ | UC-02.22, UC-02.23 |
| `/pipeline` | Bảng Kanban | SCR-INTERNAL-005 |
| `/applications` | Mọi đơn của một job, gửi email kết quả hàng loạt | UC-02.17 |
| `/interviews` | Danh sách phỏng vấn, gửi kết quả vòng kỹ thuật | UC-02.13, UC-02.14 |
| `/interviews/slots` | Mở khung giờ và mời ứng viên tự chọn | SCR-SLOT-001, UC-02.21 |
| `/interviews/assignments` | Team nhận ứng viên đã duyệt | UC-02.16 |
| `/overdue` | Đơn sắp hoặc đã quá hạn | UC-02.24 |
| `/reports` | Phễu tuyển dụng, nguồn ứng viên, xuất file | UC-03.5, UC-03.6 |
| `/reports/costs` | Chi phí tuyển dụng, để tính chi phí cho mỗi người tuyển được | |
| `/admin/...` | Người dùng, phòng ban, SSO, cột pipeline, giới hạn thời gian, kỹ năng, mẫu Interview Notes, duyệt offer, mẫu email, email đã gửi, nhật ký thay đổi (audit log), dữ liệu cá nhân, sự kiện lỗi | UC-04.1 đến UC-04.10 |
| `/applications/:id` | Đơn ứng tuyển, lịch phỏng vấn, offer, ghi chú | SCR-INTERNAL-004, SCR-NOTE-001, SCR-OFFER-001 |
| `/offer-approvals` | Offer chờ hiring manager duyệt | UC-03.8 |
| `/job-alerts/:token` | Xác nhận hoặc ngừng nhận tin việc làm (link email); đăng ký ở cuối trang `/careers` | |
| `/register`, `/sign-in`, `/forgot-password`, `/reset-password`, `/verify-email` | Tài khoản ứng viên | UC-01.7 đến UC-01.10 |
| `/my-applications` | Ứng viên theo dõi đơn của mình | UC-01.11 |
| `/personal-data`, `/personal-data/:token` | Tải, xoá dữ liệu cá nhân, rút đồng ý | UC-01.14 |
| `/offers/:token` | Ứng viên xem và trả lời offer (link email) | UC-01.12 |
| `/interview-bookings/:token` | Ứng viên chọn hoặc đổi giờ phỏng vấn (link email) | UC-01.13 |
| `/offer-approvals/:token` | HR director duyệt offer (link email) | UC-03.8 |
| `/hm-actions/:token` | Hiring manager trả lời hồ sơ được chia sẻ (link email) | UC-03.1 |

`/` mở Career Site cho khách, `/my-applications` cho ứng viên và portal cho nhân viên đã đăng nhập.

## Thư viện

| Việc | Thư viện |
|---|---|
| Giao diện | Tailwind CSS 4, component kiểu shadcn/ui trên Radix UI, Lucide, Motion, Sonner |
| Dữ liệu từ server | TanStack Query |
| Form | React Hook Form, Zod |
| Chọn ngày | React DayPicker |
| Soạn mô tả công việc | Tiptap |
| Kéo thả trên bảng pipeline | dnd kit |
| Điều hướng | React Router |
| Test | Vitest, Testing Library, MSW |

Component nằm trong `src/components/ui` và sửa trực tiếp được. Đã có `components.json`, nên thêm component mới bằng
`npx shadcn@latest add <tên>`. Màu và bo góc nằm ở đầu `src/index.css`.

## Cấu trúc

```
dev/              # đăng nhập thử cho dev:local, file mẫu
src/
├── app/          # router, layout, phân quyền theo màn hình
├── components/   # ui/ (component dùng chung), rich-text (Tiptap), chọn file, nhãn kỹ năng
├── features/     # mỗi module một thư mục: overview (trang đầu của nhân viên), auth, jobs, careers, candidates, pipeline,
│                 # offers, matching, applications, interviews, emails, notifications, sla, reports,
│                 # account (tài khoản ứng viên), privacy, admin,
│                 # directory (phòng ban, kỹ năng, người dùng)
├── lib/          # api (gọi backend, refresh token), session, format, bản dịch
├── mocks/        # API giả cho dev:mock và test
└── test/
```

Thêm màn hình mới: tạo `features/<module>`, khai báo route trong `app/router.tsx`, thêm menu trong `app/navigation.ts`.

## Quy ước cần nhớ

- **Nộp đơn và import CV phải có đồng ý xử lý dữ liệu cá nhân** (SRS 3.11.1): form gửi `privacyConsent` kèm phiên bản thông báo đã
  hiển thị, trang import gửi `candidatesAgreed`. Không tải được thông báo thì không nộp đơn được.
- **Sửa job phải gửi lại `version`** đã nhận lúc mở form. Backend trả 409 không kèm `rule` nếu người khác vừa sửa; form
  hiện hộp thoại cho tải bản mới. 409 có `rule` (ví dụ `JOB_R10`) là vi phạm nghiệp vụ, chỉ hiện thông báo.
- Access token chỉ giữ trong bộ nhớ, refresh token nằm trong `localStorage` và chỉ dùng được một lần, nên mọi request phải đi
  qua `lib/api.ts`.
- Toàn bộ giao diện dùng tiếng Việt (khác NFR-QA-09 của SRS, theo yêu cầu của chủ dự án). Ngày hiển thị dạng DD/MM/YYYY, giờ Việt Nam.
- Backend trả thông báo tiếng Anh; `lib/backend-messages.ts` dịch ngay khi nhận. Backend thêm câu mới thì thêm vào đó, câu chưa có sẽ hiện
  nguyên văn. Tên các mã trạng thái, vai trò và trường dữ liệu nằm ở `lib/labels.ts`.
- Tiêu đề và nội dung email lấy từ mẫu lưu trong backend, sửa ở **Quản trị › Mẫu email**.
- `features/pipeline/moves.ts` chép lại luật chuyển vòng của core-service để bảng Kanban mở đúng hộp thoại hoặc báo lý do ngay.
  Backend đổi luật thì sửa cả file này; backend vẫn là nơi quyết định.
