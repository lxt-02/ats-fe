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
      : { blocked: 'Sau phỏng vấn với trưởng bộ phận, chỉ trưởng bộ phận được duyệt hoặc loại ứng viên.' }
  }
  if (isHiringManager) return { blocked: 'Ở bước này chỉ nhân viên tuyển dụng được chuyển ứng viên.' }

  if (to === 'TRANSFERRED') {
    return from === 'NEW' || from === 'CV_SCREENING'
      ? { action: { type: 'transfer' } }
      : { blocked: 'Chỉ chuyển sang tin khác được khi ứng viên đang ở bước Sàng lọc CV.' }
  }
  if (to === 'REJECTED') {
    return from === 'CV_SCREENING' || from === 'TECHNICAL_INTERVIEW'
      ? { action: { type: 'move', to } }
      : {
          blocked:
            from === 'OFFERED'
              ? 'Muốn loại ứng viên này, hãy thu hồi thư mời ở trang đơn ứng tuyển.'
              : 'Chỉ loại được ứng viên ở bước sàng lọc CV, phỏng vấn kỹ thuật hoặc phỏng vấn trưởng bộ phận.',
        }
  }
  if (to === 'OFFER_DECLINED') {
    return from === 'OFFERED' ? { action: { type: 'move', to } } : { blocked: 'Ứng viên này chưa có thư mời nhận việc.' }
  }
  const step = PATH.indexOf(from)
  if (step === -1 || from === 'HIRED') return { blocked: `Không thể kéo ứng viên đang ở "${STAGES[from]}" trên bảng.` }
  if (PATH.indexOf(to) !== step + 1) {
    return { blocked: `Ứng viên phải đi qua từng bước. Bước kế tiếp: ${STAGES[PATH[step + 1]]}.` }
  }
  if (to === 'TECHNICAL_INTERVIEW') return { action: { type: 'schedule', round: 'TECHNICAL' } }
  if (to === 'HM_INTERVIEW') return { action: { type: 'schedule', round: 'HIRING_MANAGER' } }
  if (to === 'TECH_PASSED') return { action: { type: 'import-result' } }
  return { action: { type: 'move', to } }
}
