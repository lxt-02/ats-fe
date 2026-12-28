import { screen, within } from '@testing-library/react'
import { http } from 'msw'
import { expect, it } from 'vitest'
import { API, fail } from '@/mocks/identity'
import { sessionStore } from '@/lib/session'
import { open } from '@/test/open'
import { server } from '@/test/setup'
import { act } from 'react'

const LOAD = { timeout: 5000 }
const visit = (path: string) => {
  const user = open(path, 'CANDIDATE')
  act(() => sessionStore.clear())
  return user
}

it('registers a candidate with a strong password', async () => {
  const user = visit('/register')
  await user.type(await screen.findByLabelText(/^Full name/, {}, LOAD), 'New Candidate')
  await user.type(screen.getByLabelText(/^Email address/), 'new@example.com')
  await user.type(screen.getByLabelText(/^Password/), 'password')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByText('Add an uppercase letter')).toBeInTheDocument()
  await user.clear(screen.getByLabelText(/^Password/))
  await user.type(screen.getByLabelText(/^Password/), 'Correct-1')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByRole('heading', { name: 'My applications' }, LOAD)).toBeInTheDocument()
  expect(await screen.findByText('Under review')).toBeInTheDocument()
})

it('explains a wrong password', async () => {
  const user = visit('/sign-in')
  await user.type(await screen.findByLabelText('Email address', {}, LOAD), 'one@example.com')
  await user.type(screen.getByLabelText('Password'), 'wrong')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('incorrect')
})

it('offers a new link while the email address is not confirmed', async () => {
  server.use(http.get(`${API}/me/applications`, () => fail(409, 'Please verify your email address.', { rule: 'APPLICATION_R9' })))
  const user = open('/my-applications', 'CANDIDATE')
  await user.click(await screen.findByRole('button', { name: 'Send the link again' }, LOAD))
  expect(await screen.findByText(/We sent a new link/)).toBeInTheDocument()
})

it('changes the password with the link from the email', async () => {
  const user = visit('/reset-password?token=valid')
  await user.type(await screen.findByLabelText(/^New password/, {}, LOAD), 'Correct-1')
  await user.type(screen.getByLabelText(/^Repeat/), 'Correct-2')
  await user.click(screen.getByRole('button', { name: 'Change password' }))
  expect(await screen.findByText('The passwords are not the same')).toBeInTheDocument()
  await user.clear(screen.getByLabelText(/^Repeat/))
  await user.type(screen.getByLabelText(/^Repeat/), 'Correct-1')
  await user.click(screen.getByRole('button', { name: 'Change password' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
})

it('confirms before personal data is removed', async () => {
  const user = visit('/personal-data/1')
  await user.click(await screen.findByRole('button', { name: 'Remove my data' }, LOAD))
  expect(screen.getByRole('dialog')).toHaveTextContent('cannot be undone')
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove my data' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Your data is being removed')
})
