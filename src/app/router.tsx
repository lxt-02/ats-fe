import { createBrowserRouter, type RouteObject } from 'react-router'
import { GoogleCallbackPage } from '@/features/auth/google-callback-page'
import { LoginPage } from '@/features/auth/login-page'
import { CareerLayout } from '@/features/careers/career-layout'
import { AppLayout } from './app-layout'
import { Home, MessagePage, RequireRecruiter } from './route-guards'

export const routes: RouteObject[] = [
  {
    errorElement: <MessagePage title="Something went wrong" />,
    hydrateFallbackElement: <div />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/auth/google/callback', element: <GoogleCallbackPage /> },
      { path: '/', element: <Home /> },
      {
        element: <CareerLayout />,
        children: [
          { path: '/careers', lazy: async () => ({ Component: (await import('@/features/careers/career-list-page')).CareerListPage }) },
          { path: '/careers/:id', lazy: async () => ({ Component: (await import('@/features/careers/career-job-page')).CareerJobPage }) },
          { path: '/offers/:token', lazy: async () => ({ Component: (await import('@/features/offers/candidate-offer-page')).CandidateOfferPage }) },
          { path: '/careers/:id/apply', lazy: async () => ({ Component: (await import('@/features/careers/apply-page')).ApplyPage }) },
        ],
      },
      {
        element: <AppLayout />,
        children: [
          { path: '/jobs', lazy: async () => ({ Component: (await import('@/features/jobs/job-list-page')).JobListPage }) },
          {
            element: <RequireRecruiter />,
            children: [
              { path: '/candidates', lazy: async () => ({ Component: (await import('@/features/candidates/candidate-list-page')).CandidateListPage }) },
              { path: '/candidates/import', lazy: async () => ({ Component: (await import('@/features/candidates/import-cvs-page')).ImportCvsPage }) },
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
          { path: '*', element: <MessagePage title="Page not found" /> },
        ],
      },
    ],
  },
]

export const createRouter = () => createBrowserRouter(routes)
