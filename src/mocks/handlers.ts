import type { Role } from '@/lib/session'
import { accountHandlers, resetAccount } from './account'
import { adminHandlers, resetAdmin } from './admin'
import { candidateHandlers } from './candidates'
import { careerHandlers, resetAlerts } from './careers'
import { actAs, identityHandlers } from './identity'
import { interviewHandlers, resetInterviews } from './interviews'
import { jobHandlers, resetJobs } from './jobs'
import { matchingHandlers } from './matching'
import { notificationHandlers, resetNotifications } from './notifications'
import { offerHandlers, resetOffers } from './offers'
import { pipelineHandlers } from './pipeline'
import { resetRecruiting } from './recruiting-data'

// The first match answers: fixed paths go before "/applications/:id" of the pipeline.
export const handlers = [
  ...adminHandlers,
  ...accountHandlers,
  ...identityHandlers,
  ...notificationHandlers,
  ...interviewHandlers,
  ...offerHandlers,
  ...matchingHandlers,
  ...jobHandlers,
  ...careerHandlers,
  ...candidateHandlers,
  ...pipelineHandlers,
]

export function resetMocks(role: Role = 'RECRUITER') {
  actAs(role)
  resetJobs()
  resetRecruiting()
  resetOffers()
  resetInterviews()
  resetNotifications()
  resetAccount()
  resetAdmin()
  resetAlerts()
}
resetMocks()
