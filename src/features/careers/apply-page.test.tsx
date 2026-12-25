import { screen, waitFor } from '@testing-library/react'
import { http } from 'msw'
import { expect, it } from 'vitest'
import { API, fail, ok } from '@/mocks/identity'
import { applications } from '@/mocks/recruiting-data'
import { open } from '@/test/open'
import { server } from '@/test/setup'

const cv = () => new File(['%PDF-1.7'], 'cv.pdf', { type: 'application/pdf' })
const LOAD = { timeout: 5000 }

async function agree(user: ReturnType<typeof open>) {
  const consent = screen.getByLabelText(/^I have read the privacy notice/)
  await waitFor(() => expect(consent).toBeEnabled())
  await user.click(consent)
}

it('checks the form before sending it', async () => {
  const user = open('/careers/1/apply')
  await user.type(await screen.findByLabelText(/^Email address/, undefined, LOAD), 'not-an-email')
  await user.click(screen.getByRole('button', { name: 'Submit application' }))
  expect(await screen.findByText('Please enter a valid email address.')).toBeInTheDocument()
  expect(screen.getAllByText('This field is required.')).toHaveLength(2)
  expect(screen.getByText('Please agree to the privacy notice to apply.')).toBeInTheDocument()
})

it('sends the application and shows its code', async () => {
  const user = open('/careers/1/apply?utm_source=linkedin')
  await user.type(await screen.findByLabelText(/^Full name/, undefined, LOAD), 'New Applicant')
  await user.type(screen.getByLabelText(/^Email address/), 'new@example.com')
  await user.upload(screen.getByLabelText(/Resume/), cv())
  await agree(user)
  await user.click(screen.getByRole('button', { name: 'Submit application' }))
  expect(await screen.findByText(/^APP-/)).toHaveTextContent(applications.at(-1)!.code)
})

it('shows a second application with the same email at the email field', async () => {
  const user = open('/careers/1/apply')
  await user.type(await screen.findByLabelText(/^Full name/, undefined, LOAD), 'Candidate One')
  const email = screen.getByLabelText(/^Email address/)
  await user.type(email, 'one@example.com')
  await user.upload(screen.getByLabelText(/Resume/), cv())
  await agree(user)
  await user.click(screen.getByRole('button', { name: 'Submit application' }))
  expect(await screen.findByText(/already applied/)).toBeInTheDocument()
  expect(email).toBeInvalid()
})

it('asks again when the privacy notice changed while the form was open', async () => {
  const user = open('/careers/1/apply')
  await user.type(await screen.findByLabelText(/^Full name/, undefined, LOAD), 'New Applicant')
  await user.type(screen.getByLabelText(/^Email address/), 'new@example.com')
  await user.upload(screen.getByLabelText(/Resume/), cv())
  await agree(user)
  server.use(
    http.get(`${API}/public/privacy-notice`, () => ok({ version: '2.0', content: 'New text' })),
    http.post(`${API}/public/jobs/:id/applications`, () => fail(409, 'The privacy notice has changed.', { rule: 'PRIVACY_R2' })),
  )
  await user.click(screen.getByRole('button', { name: 'Submit application' }))
  expect(await screen.findByText('The privacy notice has changed.')).toBeInTheDocument()
  expect(screen.getByLabelText(/^I have read the privacy notice/)).not.toBeChecked()
  await user.click(screen.getByRole('button', { name: 'Read the privacy notice' }))
  expect(await screen.findByText('New text')).toBeInTheDocument()
})
