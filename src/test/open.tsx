import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { createQueryClient } from '@/app/query-client'
import { routes } from '@/app/router'
import { sessionStore, type Role } from '@/lib/session'
import { resetMocks } from '@/mocks/handlers'
import { actAs } from '@/mocks/identity'

/** Opens the app at a path, signed in with the role, on fresh sample data unless `keepData` is set. */
export function open(path: string, role: Role = 'RECRUITER', { keepData = false } = {}) {
  if (keepData) actAs(role)
  else resetMocks(role)
  const id = { ADMIN: 1, RECRUITER: 2, HIRING_MANAGER: 3, CANDIDATE: 9 }[role]
  sessionStore.start({ id, fullName: 'Demo User', email: 'demo@example.com', role }, { accessToken: 'mock-access', refreshToken: `mock:${role}`, expiresInSeconds: 900 })
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
      <Toaster />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}
