import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { open } from '@/test/open'

const LOAD = { timeout: 5000 }

it('needs a reason to reject, then offers to reopen', async () => {
  const user = open('/applications/2')
  await user.click(await screen.findByRole('button', { name: 'Reject' }, LOAD))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('button', { name: 'Reject' })).toBeDisabled()
  await user.type(dialog.getByLabelText(/^Reason/), 'Not enough experience')
  await user.click(dialog.getByRole('button', { name: 'Reject' }))
  expect(await screen.findByRole('button', { name: 'Reopen' })).toBeInTheDocument()
  expect(screen.getByText('Not enough experience')).toBeInTheDocument()
})

it('moves on by importing the technical result', async () => {
  const user = open('/applications/4')
  await user.click(await screen.findByRole('button', { name: 'Import interview result' }, LOAD))
  await user.upload(await screen.findByLabelText('Drop the Interview Notes here'), new File(['x'], 'notes.xlsx'))
  await user.click(screen.getByRole('button', { name: 'Import' }))
  expect(await screen.findByRole('button', { name: 'Schedule HM interview' })).toBeInTheDocument()
})

it('lets only the hiring manager decide after the HM interview', async () => {
  open('/applications/5')
  await screen.findByRole('heading', { name: /Candidate Five/ }, LOAD)
  expect(screen.queryByRole('button', { name: 'Approve & assign' })).not.toBeInTheDocument()
})

it('asks the hiring manager for a team to approve', async () => {
  const user = open('/applications/5', 'HIRING_MANAGER')
  await user.click(await screen.findByRole('button', { name: 'Approve & assign' }, LOAD))
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve & assign' })).toBeDisabled()
})
