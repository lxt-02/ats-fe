import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { CallbackPage } from '@/features/auth/google-callback-page'
import { LoginPage } from '@/features/auth/login-page'
import { CareerLayout } from '@/features/careers/career-layout'
import { AppLayout } from './app-layout'
import { Home, MessagePage, RequireRecruiter } from './route-guards'

export const routes: RouteObject[] = [
  {
    errorElement: <MessagePage title="Đã có lỗi xảy ra" />,
    hydrateFallbackElement: <div />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/auth/google/callback', element: <CallbackPage provider="google" /> },
      { path: '/auth/linkedin/callback', element: <CallbackPage provider="linkedin" /> },
      { path: '/auth/sso/callback', element: <CallbackPage provider="sso" /> },
      { path: '/', element: <Home /> },
      {
        element: <CareerLayout />,
        children: [
          { path: '/careers', lazy: async () => ({ Component: (await import('@/features/careers/career-list-page')).CareerListPage }) },
          { path: '/careers/:id', lazy: async () => ({ Component: (await import('@/features/careers/career-job-page')).CareerJobPage }) },
          { path: '/offers/:token', lazy: async () => ({ Component: (await import('@/features/offers/candidate-offer-page')).CandidateOfferPage }) },
          { path: '/careers/:id/apply', lazy: async () => ({ Component: (await import('@/features/careers/apply-page')).ApplyPage }) },
          { path: '/sign-in', lazy: async () => ({ Component: (await import('@/features/account/sign-in-page')).SignInPage }) },
          { path: '/register', lazy: async () => ({ Component: (await import('@/features/account/sign-in-page')).RegisterPage }) },
          { path: '/forgot-password', lazy: async () => ({ Component: (await import('@/features/account/password-pages')).ForgotPasswordPage }) },
          { path: '/reset-password', lazy: async () => ({ Component: (await import('@/features/account/password-pages')).ResetPasswordPage }) },
          { path: '/job-alerts/:token', lazy: async () => ({ Component: (await import('@/features/careers/job-alert-page')).JobAlertPage }) },
          { path: '/verify-email', lazy: async () => ({ Component: (await import('@/features/account/password-pages')).VerifyEmailPage }) },
          { path: '/my-applications', lazy: async () => ({ Component: (await import('@/features/account/my-applications-page')).MyApplicationsPage }) },
          { path: '/personal-data', lazy: async () => ({ Component: (await import('@/features/privacy/personal-data-pages')).RequestDataLinkPage }) },
          { path: '/personal-data/:token', lazy: async () => ({ Component: (await import('@/features/privacy/personal-data-pages')).PersonalDataPage }) },
          { path: '/interview-bookings/:token', lazy: async () => ({ Component: (await import('@/features/interviews/booking-page')).BookingPage }) },
          { path: '/offer-approvals/:token', lazy: async () => ({ Component: (await import('@/features/offers/offer-approval-link-page')).OfferApprovalLinkPage }) },
          { path: '/hm-actions/:token', lazy: async () => ({ Component: (await import('@/features/emails/hm-action-page')).HmActionPage }) },
        ],
      },
      {
        element: <AppLayout />,
        children: [
          { path: '/overview', lazy: async () => ({ Component: (await import('@/features/overview/overview-page')).OverviewPage }) },
          { path: '/jobs', lazy: async () => ({ Component: (await import('@/features/jobs/job-list-page')).JobListPage }) },
          {
            element: <RequireRecruiter />,
            children: [
              { path: '/candidates', lazy: async () => ({ Component: (await import('@/features/candidates/candidate-list-page')).CandidateListPage }) },
              { path: '/candidates/import', lazy: async () => ({ Component: (await import('@/features/candidates/import-cvs-page')).ImportCvsPage }) },
              { path: '/reports/costs', lazy: async () => ({ Component: (await import('@/features/reports/costs-page')).CostsPage }) },
              { path: '/interviews/slots', lazy: async () => ({ Component: (await import('@/features/interviews/slots-page')).SlotsPage }) },
              { path: '/jobs/new', lazy: async () => ({ Component: (await import('@/features/jobs/job-form-page')).CreateJobPage }) },
              { path: '/jobs/:id/matching', lazy: async () => ({ Component: (await import('@/features/matching/matching-page')).MatchingPage }) },
              { path: '/jobs/:id/edit', lazy: async () => ({ Component: (await import('@/features/jobs/job-form-page')).EditJobPage }) },
            ],
          },
          { path: '/jobs/:id', lazy: async () => ({ Component: (await import('@/features/jobs/job-detail-page')).JobDetailPage }) },
          { path: '/candidates/:id', lazy: async () => ({ Component: (await import('@/features/candidates/candidate-page')).CandidatePage }) },
          { path: '/pipeline', lazy: async () => ({ Component: (await import('@/features/pipeline/pipeline-page')).PipelinePage }) },
          { path: '/offer-approvals', lazy: async () => ({ Component: (await import('@/features/offers/offer-approvals-page')).OfferApprovalsPage }) },
          { path: '/applications/:id', lazy: async () => ({ Component: (await import('@/features/pipeline/application-page')).ApplicationPage }) },
          { path: '/applications', lazy: async () => ({ Component: (await import('@/features/applications/application-list-page')).ApplicationListPage }) },
          { path: '/interviews', lazy: async () => ({ Component: (await import('@/features/interviews/interviews-page')).InterviewsPage }) },
          { path: '/interviews/assignments', lazy: async () => ({ Component: (await import('@/features/interviews/assignments-page')).AssignmentsPage }) },
          { path: '/overdue', lazy: async () => ({ Component: (await import('@/features/sla/overdue-page')).OverduePage }) },
          { path: '/reports', lazy: async () => ({ Component: (await import('@/features/reports/reports-page')).ReportsPage }) },
          {
            path: '/admin',
            lazy: async () => ({ Component: (await import('@/features/admin/admin-layout')).AdminLayout }),
            children: [
              { index: true, element: <Navigate to="/admin/users" replace /> },
              { path: 'users', lazy: async () => ({ Component: (await import('@/features/admin/users-page')).UsersPage }) },
              { path: 'departments', lazy: async () => ({ Component: (await import('@/features/admin/departments-page')).DepartmentsPage }) },
              { path: 'audit-log', lazy: async () => ({ Component: (await import('@/features/admin/audit-log-page')).AuditLogPage }) },
              { path: 'sso', lazy: async () => ({ Component: (await import('@/features/admin/sso-page')).SsoPage }) },
              { path: 'stages', lazy: async () => ({ Component: (await import('@/features/admin/stages-page')).StagesPage }) },
              { path: 'stage-limits', lazy: async () => ({ Component: (await import('@/features/admin/stage-limits-page')).StageLimitsPage }) },
              { path: 'skills', lazy: async () => ({ Component: (await import('@/features/admin/skills-page')).SkillsPage }) },
              { path: 'interview-templates', lazy: async () => ({ Component: (await import('@/features/admin/interview-templates-page')).InterviewTemplatesPage }) },
              { path: 'offer-policy', lazy: async () => ({ Component: (await import('@/features/admin/offer-policy-page')).OfferPolicyPage }) },
              { path: 'email-templates', lazy: async () => ({ Component: (await import('@/features/admin/email-templates-page')).EmailTemplatesPage }) },
              { path: 'emails', lazy: async () => ({ Component: (await import('@/features/admin/email-log-page')).EmailLogPage }) },
              { path: 'privacy', lazy: async () => ({ Component: (await import('@/features/admin/privacy-page')).PrivacyPage }) },
              { path: 'failed-events', lazy: async () => ({ Component: (await import('@/features/admin/failed-events-page')).FailedEventsPage }) },
            ],
          },
          { path: '*', element: <MessagePage title="Không tìm thấy trang" /> },
        ],
      },
    ],
  },
]

export const createRouter = () => createBrowserRouter(routes)
