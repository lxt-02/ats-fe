import { STAGES, type Round, type Stage } from './types'

/** What the user has to do to bring a candidate to another stage. */
export type StageAction =
  | { type: 'move'; to: Stage }
  | { type: 'schedule'; round: Round }
  | { type: 'import-result' }
  | { type: 'transfer' }
  | { type: 'approve' }
  | { type: 'decline' }
  | { type: 'reopen' }

type Plan = { action: StageAction } | { blocked: string }

const PATH: Stage[] = ['NEW', 'CV_SCREENING', 'CV_PASSED', 'TECHNICAL_INTERVIEW', 'TECH_PASSED', 'HM_INTERVIEW', 'OFFERED', 'HIRED']

/**
 * Mirrors the stage rules of core-service (BRULE-04, BRULE-05, BRULE-12), so a card dropped on a stage starts the
 * right step, or says why it cannot go there. The backend checks again.
 */
export function planMove(from: Stage, to: Stage, isHiringManager: boolean): Plan {
  if (from === 'HM_INTERVIEW' && (to === 'OFFERED' || to === 'REJECTED')) {
    return isHiringManager
      ? { action: { type: to === 'OFFERED' ? 'approve' : 'decline' } }
      : { blocked: 'After the HM interview only the hiring manager can approve or reject the candidate.' }
  }
  if (isHiringManager) return { blocked: 'Only the recruiter moves candidates at this stage.' }

  if (to === 'TRANSFERRED') {
    return from === 'NEW' || from === 'CV_SCREENING'
      ? { action: { type: 'transfer' } }
      : { blocked: 'Transfer is only allowed during the CV Screening stage (Round 1).' }
  }
  if (to === 'REJECTED') {
    return from === 'CV_SCREENING' || from === 'TECHNICAL_INTERVIEW'
      ? { action: { type: 'move', to } }
      : {
          blocked:
            from === 'OFFERED'
              ? 'To reject this candidate, withdraw the offer on the application page.'
              : 'A candidate can be rejected during CV screening, the technical interview or the HM interview.',
        }
  }
  if (to === 'OFFER_DECLINED') {
    return from === 'OFFERED' ? { action: { type: 'move', to } } : { blocked: 'This candidate has no offer yet.' }
  }
  const step = PATH.indexOf(from)
  if (step === -1 || from === 'HIRED') return { blocked: `${STAGES[from]} candidates cannot be moved on the board.` }
  if (PATH.indexOf(to) !== step + 1) {
    return { blocked: `Candidates must progress one stage at a time. Next stage: ${STAGES[PATH[step + 1]]}.` }
  }
  if (to === 'TECHNICAL_INTERVIEW') return { action: { type: 'schedule', round: 'TECHNICAL' } }
  if (to === 'HM_INTERVIEW') return { action: { type: 'schedule', round: 'HIRING_MANAGER' } }
  if (to === 'TECH_PASSED') return { action: { type: 'import-result' } }
  return { action: { type: 'move', to } }
}
