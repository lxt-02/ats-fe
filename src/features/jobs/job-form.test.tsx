import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { request } from '@/lib/api'
import { open } from '@/test/open'
import { server } from '@/test/setup'
import { getJob } from './api'
import type { Job, JobPayload } from './types'

const titleField = () => screen.findByLabelText<HTMLInputElement>(/^Job title/, undefined, { timeout: 5000 })

function recordPuts() {
  const bodies: JobPayload[] = []
  server.events.on('request:start', async ({ request: call }) => {
    if (call.method === 'PUT') bodies.push((await call.clone().json()) as JobPayload)
  })
  return bodies
}

/** Somebody else saves the job while it is open in the form. */
async function saveElsewhere(id: number, title: string) {
  const job = await getJob(id)
  await request<Job>(`/jobs/${id}`, {
    method: 'PUT',
    body: { ...job, title, departmentId: job.department?.id, skillIds: job.skills.map((skill) => skill.id), preferredSkillIds: [] },
  })
}

it('sends the opened version back and saves', async () => {
  const puts = recordPuts()
  const user = open('/jobs/2/edit')
  const title = await titleField()
  await user.clear(title)
  await user.type(title, 'Product Designer')
  await user.click(screen.getByRole('button', { name: 'Save draft' }))
  expect(await screen.findByRole('heading', { name: 'Product Designer' })).toBeInTheDocument()
  expect(puts[0]).toMatchObject({ title: 'Product Designer', version: 0 })
})

it('does not overwrite an edit made by someone else, and can load it', async () => {
  const user = open('/jobs/2/edit')
  const title = await titleField()
  await saveElsewhere(2, 'Changed elsewhere')
  await user.type(title, ' II')
  await user.click(screen.getByRole('button', { name: 'Save draft' }))
  await screen.findByRole('dialog', { name: 'Someone else changed this job' })
  expect((await getJob(2)).title).toBe('Changed elsewhere')

  await user.click(screen.getByRole('button', { name: 'Load latest version' }))
  await waitFor(async () => expect(await titleField()).toHaveValue('Changed elsewhere'))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('shows a broken business rule instead of the conflict dialog', async () => {
  const user = open('/jobs/1/edit')
  expect(await titleField()).toHaveAttribute('readonly')
  server.use(
    http.put('*/api/v1/jobs/1', () =>
      HttpResponse.json({ result: 'NG', code: 409, message: 'Too few openings', data: { rule: 'JOB_R10' } }, { status: 409 }),
    ),
  )
  const positions = screen.getByLabelText('Number of positions')
  await user.clear(positions)
  await user.type(positions, '1')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Too few openings')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('saves an incomplete draft but refuses to submit it', async () => {
  const user = open('/jobs/new')
  await user.type(await titleField(), 'Backend Engineer')
  await user.click(screen.getByRole('button', { name: 'Save & submit' }))
  expect(await screen.findByText('Department is required')).toBeInTheDocument()
  expect(screen.getByText('Hiring manager is required')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Save draft' }))
  expect(await screen.findByRole('heading', { name: 'Backend Engineer' })).toBeInTheDocument()
})

it('asks an admin for the recruiter of a new job', async () => {
  const user = open('/jobs/new', 'ADMIN')
  await user.type(await titleField(), 'Backend Engineer')
  await user.click(screen.getByRole('button', { name: 'Save draft' }))
  expect(await screen.findByText('Choose the recruiter in charge')).toBeInTheDocument()
})

it('lets the hiring manager approve but not edit', async () => {
  const user = open('/jobs/3', 'HIRING_MANAGER')
  await user.click(await screen.findByRole('button', { name: 'Approve' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument())
  expect(await getJob(3)).toMatchObject({ status: 'DRAFT', readyToPublish: true })
  expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
})
