import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { API } from '@/mocks/identity'
import { open } from '@/test/open'
import { server } from '@/test/setup'

const LOAD = { timeout: 5000 }
const dialog = () => within(screen.getByRole('dialog'))

it('is closed to recruiters', async () => {
  open('/admin/users', 'RECRUITER')
  expect(await screen.findByRole('heading', { name: 'Job Management' }, LOAD)).toBeInTheDocument()
})

it('sends only the role when only the role changed', async () => {
  const writes: string[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.method !== 'GET' && request.url.includes('/users/')) writes.push(`${request.method} ${new URL(request.url).pathname}`)
  })
  const user = open('/admin/users', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Edit Second Manager' }, LOAD))
  await user.click(dialog().getByLabelText(/^Role/))
  await user.click(await screen.findByRole('option', { name: 'Recruiter' }))
  await user.click(dialog().getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('User saved.')).toBeInTheDocument()
  expect(writes).toEqual(['PATCH /api/v1/users/4/role'])
  server.events.removeAllListeners()
})

it('does not let admins lock themselves out', async () => {
  const user = open('/admin/users', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Edit Demo Admin' }, LOAD))
  expect(dialog().getByLabelText(/^Role/)).toBeDisabled()
  expect(dialog().getByLabelText(/^Status/)).toBeDisabled()
})

it('saves time limits with holidays by date', async () => {
  let saved: unknown
  server.use(
    http.put(`${API}/stage-time-limits`, async ({ request }) => {
      saved = await request.json()
      return HttpResponse.json({ result: 'OK', code: 200, data: saved })
    }),
  )
  const user = open('/admin/stage-limits', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Remove New Year' }, LOAD))
  await user.click(screen.getByRole('checkbox', { name: 'Saturday' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Stage time limits saved.')).toBeInTheDocument()
  expect(saved).toMatchObject({ holidays: {}, workingDays: expect.arrayContaining(['SATURDAY']), workingHours: [{ start: '08:30', end: '12:00' }, { start: '13:00', end: '17:30' }] })
})

it('sets up a sign-in provider and shows what the backend refuses at its field', async () => {
  const user = open('/admin/sso', 'ADMIN')
  const google = within((await screen.findByRole('heading', { name: 'Google Workspace' }, LOAD)).closest('section')!)
  await user.type(google.getByLabelText(/^Client ID/), 'client')
  await user.type(google.getByLabelText(/^Client secret/), 'my-secret')
  await user.click(google.getByRole('button', { name: 'Set up' }))
  expect(await google.findByText(/not the secret\.$/)).toBeInTheDocument()
  expect(google.getByLabelText(/^Client secret/)).toBeInvalid()
  await user.clear(google.getByLabelText(/^Client secret/))
  await user.type(google.getByLabelText(/^Client secret/), 'ATS_SSO_GOOGLE_SECRET')
  await user.click(google.getByRole('button', { name: 'Set up' }))
  await screen.findByRole('button', { name: 'Turn off' })
  await user.click(screen.getByRole('button', { name: 'Turn off' }))
  expect(await screen.findByRole('button', { name: 'Turn on' })).toBeInTheDocument()
})

it('filters the audit log', async () => {
  const user = open('/admin/audit-log', 'ADMIN')
  expect(await screen.findByText('7 → 5', { exact: false }, LOAD)).toBeInTheDocument()
  await user.click(screen.getByRole('combobox', { name: 'Record' }))
  await user.click(await screen.findByRole('option', { name: 'Job' }))
  await waitFor(() => expect(screen.queryByText('7 → 5', { exact: false })).not.toBeInTheDocument())
  expect(screen.getByText('Sample Job', { exact: false })).toBeInTheDocument()
})

it('previews an email template without saving it', async () => {
  const user = open('/admin/email-templates?type=REJECTION', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Preview' }, LOAD))
  expect(await screen.findByRole('dialog', { name: 'Your application for Sample Job' })).toBeInTheDocument()
  expect(screen.getByTitle('Email')).toHaveAttribute('sandbox', '')
})

it('processes failed events again', async () => {
  const user = open('/admin/failed-events', 'ADMIN')
  await user.click(await screen.findByLabelText('Select all', {}, LOAD))
  await user.click(screen.getByRole('button', { name: 'Process again (2)' }))
  expect(await screen.findByText('No failed events.')).toBeInTheDocument()
})

it('needs a reason to refuse a data request', async () => {
  const user = open('/admin/privacy', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Refuse' }, LOAD))
  expect(dialog().getByRole('button', { name: 'Refuse' })).toBeDisabled()
  await user.type(dialog().getByLabelText(/^Reason/), 'The person could not be identified')
  await user.click(dialog().getByRole('button', { name: 'Refuse' }))
  expect(await screen.findByText('No open requests.')).toBeInTheDocument()
})
