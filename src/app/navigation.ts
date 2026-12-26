import {
  BriefcaseBusiness, CalendarDays, ChartNoAxesColumn, Columns3, FileText, House, Settings, Signature, TriangleAlert, Users, type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/lib/session'

export interface NavigationItem {
  to: string
  label: string
  icon: LucideIcon
  roles: Role[]
}

const STAFF: Role[] = ['ADMIN', 'RECRUITER', 'HIRING_MANAGER']

/** Menu of the internal portal, in the order of the work; `roles` follows the SRS screen authorization table. */
export const NAVIGATION: { title: string | null; items: NavigationItem[] }[] = [
  { title: null, items: [{ to: '/overview', label: 'Tổng quan', icon: House, roles: STAFF }] },
  {
    title: 'Tuyển dụng',
    items: [
      { to: '/jobs', label: 'Tin tuyển dụng', icon: BriefcaseBusiness, roles: STAFF },
      { to: '/pipeline', label: 'Quy trình', icon: Columns3, roles: STAFF },
      { to: '/applications', label: 'Đơn ứng tuyển', icon: FileText, roles: STAFF },
      { to: '/candidates', label: 'Kho ứng viên', icon: Users, roles: ['ADMIN', 'RECRUITER'] },
    ],
  },
  {
    title: 'Việc cần làm',
    items: [
      { to: '/interviews', label: 'Phỏng vấn', icon: CalendarDays, roles: STAFF },
      { to: '/offer-approvals', label: 'Duyệt thư mời', icon: Signature, roles: ['HIRING_MANAGER'] },
      { to: '/overdue', label: 'Đơn quá hạn', icon: TriangleAlert, roles: STAFF },
    ],
  },
  {
    title: 'Theo dõi',
    items: [
      { to: '/reports', label: 'Báo cáo', icon: ChartNoAxesColumn, roles: STAFF },
      { to: '/admin', label: 'Quản trị', icon: Settings, roles: ['ADMIN'] },
    ],
  },
]

/** Pages under "Quản trị" */
export const ADMIN_NAVIGATION = [
  {
    title: 'Truy cập',
    pages: [
      { to: '/admin/users', label: 'Người dùng và vai trò' },
      { to: '/admin/departments', label: 'Phòng ban' },
      { to: '/admin/sso', label: 'Đăng nhập công ty (SSO)' },
    ],
  },
  {
    title: 'Tuyển dụng',
    pages: [
      { to: '/admin/stages', label: 'Các bước quy trình' },
      { to: '/admin/stage-limits', label: 'Thời hạn từng bước' },
      { to: '/admin/skills', label: 'Kỹ năng' },
      { to: '/admin/interview-templates', label: 'Phiếu phỏng vấn' },
      { to: '/admin/offer-policy', label: 'Duyệt thư mời nhận việc' },
    ],
  },
  {
    title: 'Email',
    pages: [
      { to: '/admin/email-templates', label: 'Mẫu email' },
      { to: '/admin/emails', label: 'Email đã gửi' },
    ],
  },
  {
    title: 'Tuân thủ và vận hành',
    pages: [
      { to: '/admin/audit-log', label: 'Nhật ký thay đổi' },
      { to: '/admin/privacy', label: 'Dữ liệu cá nhân' },
      { to: '/admin/failed-events', label: 'Sự kiện lỗi' },
    ],
  },
]
