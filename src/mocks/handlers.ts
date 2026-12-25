import type { Role } from '@/lib/session'
import { candidateHandlers } from './candidates'
import { careerHandlers } from './careers'
import { actAs, identityHandlers } from './identity'
import { jobHandlers, resetJobs } from './jobs'
import { matchingHandlers } from './matching'
import { offerHandlers, resetOffers } from './offers'
import { pipelineHandlers } from './pipeline'
import { resetRecruiting } from './recruiting-data'

export const handlers = [...identityHandlers, ...offerHandlers, ...matchingHandlers, ...jobHandlers, ...careerHandlers, ...candidateHandlers, ...pipelineHandlers]

export function resetMocks(role: Role = 'RECRUITER') {
  actAs(role)
  resetJobs()
  resetRecruiting()
  resetOffers()
}
