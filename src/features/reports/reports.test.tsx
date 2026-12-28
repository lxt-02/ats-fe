import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { open } from '@/test/open'

const LOAD = { timeout: 5000 }

it('shows the funnel and the sources with their numbers', async () => {
  open('/reports')
  const funnel = within((await screen.findByRole('heading', { name: 'Applications that reached each stage' }, LOAD)).closest('section')!)
  expect(funnel.getByText('CV screening').closest('li')).toHaveTextContent('6 · 85.7%')
  expect(await screen.findByRole('row', { name: /^LinkedIn 2/ })).toBeInTheDocument()
})

it('lists applications that are late or due soon', async () => {
  open('/overdue')
  expect(await screen.findByText('8 h 20 min late', {}, LOAD)).toBeInTheDocument()
  expect(screen.getByText('1 h 30 min left')).toBeInTheDocument()
})

it('adds a cost and shows it in the list', async () => {
  const user = open('/reports/costs')
  await user.click(await screen.findByRole('button', { name: 'Add cost' }, LOAD))
  const dialog = within(screen.getByRole('dialog'))
  // A recruiter can only enter costs of a job.
  await user.type(dialog.getByLabelText(/^Amount/), '1200000')
  expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()
  await user.click(dialog.getByRole('combobox', { name: /^Job/ }))
  await user.click((await screen.findAllByRole('option'))[0])
  await user.click(dialog.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Cost saved.')).toBeInTheDocument()
  expect(await screen.findByText(/^1\.200\.000/)).toBeInTheDocument()
})
