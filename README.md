# ATS Frontend

Giao diện web cho [ats-microservices](https://github.com/lxt-02/ats-microservices): React 19, TypeScript, Vite.

## Chạy

Cần Node.js 22.22.2 trở lên (hoặc 24.15 trở lên).

```powershell
npm install
npm run dev:mock   # xem giao diện với dữ liệu mẫu, không cần backend
npm run dev        # gọi backend thật
```

Mở http://localhost:3000. Cổng này trùng với link trong email của backend (`ATS_PORTAL_URL`), và cũng trùng với
Grafana khi backend chạy `--profile monitoring`; muốn chạy cả hai thì đổi cổng một bên.

| Lệnh | Việc |
|---|---|
| `npm run build` | Kiểm tra kiểu và build ra `dist/` |
| `npm run lint` | oxlint |
| `npm test` | Vitest, gọi API giả bằng MSW |

## Nối với backend

Dev server chuyển tiếp `/api` tới đúng service (`vite.config.ts`), nên trình duyệt không gặp CORS:

| Path | Service |
|---|---|
| `/api/v1/auth`, `users`, `departments`, `sso-configurations` | identity-service :8081 |
| `/api/v1/notifications`, `email-templates`, `email-logs`, `public/hm-actions` | notification-service :8083 |
| còn lại | core-service :8082 |

Đổi địa chỉ (và tên công ty trên Career Site, `VITE_COMPANY_NAME`) bằng `.env.local` (xem `.env.example`). Khi có API gateway, chỉ cần đặt `ATS_GATEWAY_URL`. Lúc deploy, web
server phục vụ `dist/` cũng phải chuyển tiếp `/api` và trả `index.html` cho mọi path khác.

### Đăng nhập Google

1. Thêm `http://localhost:3000/auth/google/callback` vào **Authorized redirect URIs** trong Google Cloud Console.
2. Thêm cùng địa chỉ đó vào `GOOGLE_ALLOWED_REDIRECT_URIS` trong `.env` của backend.
3. Người đăng nhập Google lần đầu được tạo với vai trò `CANDIDATE` và chưa vào được portal. Admin đổi vai trò qua
   `PATCH /api/v1/users/{id}/role`; riêng admin đầu tiên phải sửa thẳng trong database `ats_identity`.

## Màn hình

| Đường dẫn | Màn hình | Mã trong SRS |
|---|---|---|
| `/careers`, `/careers/:id` | Danh sách và chi tiết việc đang tuyển (công khai) | SCR-CS-001, 001a |
| `/careers/:id/apply` | Nộp đơn | SCR-CS-002, 002a |
| `/jobs`, `/jobs/new`, `/jobs/:id` | Quản lý job | |
| `/candidates` | Tìm ứng viên | SCR-INTERNAL-003 |
| `/candidates/import` | Import CV | SCR-INTERNAL-001 |
| `/candidates/:id` | Hồ sơ, sửa thông tin đọc từ CV | SCR-INTERNAL-002 |
| `/pipeline` | Bảng Kanban | SCR-INTERNAL-005 |
| `/applications/:id` | Đơn ứng tuyển, lịch phỏng vấn, ghi chú | SCR-INTERNAL-004, SCR-NOTE-001 |

`/` mở Career Site cho khách và portal cho người đã đăng nhập.

## Thư viện

| Việc | Thư viện |
|---|---|
| Giao diện | Tailwind CSS 4, component kiểu shadcn/ui trên Radix UI, Lucide, Motion, Sonner |
| Dữ liệu từ server | TanStack Query |
| Form | React Hook Form, Zod |
| Soạn mô tả công việc | Tiptap |
| Kéo thả trên bảng pipeline | dnd kit |
| Điều hướng | React Router |
| Test | Vitest, Testing Library, MSW |

Component nằm trong `src/components/ui` và sửa trực tiếp được. Đã có `components.json`, nên thêm component mới bằng
`npx shadcn@latest add <tên>`. Màu và bo góc nằm ở đầu `src/index.css`.

## Cấu trúc

```
src/
├── app/          # router, layout, phân quyền theo màn hình
├── components/   # ui/ (component dùng chung), rich-text (Tiptap), chọn file, nhãn kỹ năng
├── features/     # mỗi module một thư mục: auth, jobs, careers, candidates, pipeline,
│                 # directory (phòng ban, kỹ năng, người dùng)
├── lib/          # api (gọi backend, refresh token), session, format
├── mocks/        # API giả cho dev:mock và test
└── test/
```

Thêm màn hình mới: tạo `features/<module>`, khai báo route trong `app/router.tsx`, thêm menu trong `app/app-layout.tsx`.

## Quy ước cần nhớ

- **Nộp đơn và import CV phải có đồng ý xử lý dữ liệu cá nhân** (SRS 3.11.1): form gửi `privacyConsent` kèm phiên bản thông báo đã
  hiển thị, trang import gửi `candidatesAgreed`. Không tải được thông báo thì không nộp đơn được.
- **Sửa job phải gửi lại `version`** đã nhận lúc mở form. Backend trả 409 không kèm `rule` nếu người khác vừa sửa; form
  hiện hộp thoại cho tải bản mới. 409 có `rule` (ví dụ `JOB_R10`) là vi phạm nghiệp vụ, chỉ hiện thông báo.
- Access token chỉ giữ trong bộ nhớ, refresh token nằm trong `localStorage` và chỉ dùng được một lần, nên mọi request phải đi
  qua `lib/api.ts`.
- Theo SRS (NFR-QA-09), portal nội bộ dùng tiếng Anh, ngày hiển thị dạng DD/MM/YYYY theo giờ Việt Nam.
- `features/pipeline/moves.ts` chép lại luật chuyển vòng của core-service để bảng Kanban mở đúng hộp thoại hoặc báo lý do ngay.
  Backend đổi luật thì sửa cả file này; backend vẫn là nơi quyết định.
