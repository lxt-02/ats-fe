import type { Role } from '@/lib/session'
import { candidateHandlers } from './candidates'
import { careerHandlers } from './careers'
import { actAs, identityHandlers } from './identity'
import { jobHandlers, resetJobs } from './jobs'
import { pipelineHandlers } from './pipeline'
import { resetRecruiting } from './recruiting-data'

export const handlers = [...identityHandlers, ...jobHandlers, ...careerHandlers, ...candidateHandlers, ...pipelineHandlers]

export function resetMocks(role: Role = 'RECRUITER') {
  actAs(role)
  resetJobs()
  resetRecruiting()
}
