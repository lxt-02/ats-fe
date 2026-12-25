import { describe, expect, it } from 'vitest'
import { planMove } from './moves'

describe('planMove', () => {
  it.each([
    ['NEW', 'CV_SCREENING', 'move'],
    ['CV_SCREENING', 'CV_PASSED', 'move'],
    ['CV_PASSED', 'TECHNICAL_INTERVIEW', 'schedule'],
    ['TECHNICAL_INTERVIEW', 'TECH_PASSED', 'import-result'],
    ['TECH_PASSED', 'HM_INTERVIEW', 'schedule'],
    ['OFFERED', 'HIRED', 'move'],
    ['OFFERED', 'OFFER_DECLINED', 'move'],
    ['CV_SCREENING', 'REJECTED', 'move'],
    ['TECHNICAL_INTERVIEW', 'REJECTED', 'move'],
    ['NEW', 'TRANSFERRED', 'transfer'],
  ] as const)('recruiter: %s -> %s is %s', (from, to, type) => {
    expect(planMove(from, to, false)).toMatchObject({ action: { type } })
  })

  it.each([
    ['NEW', 'OFFERED'],
    ['NEW', 'REJECTED'],
    ['CV_PASSED', 'REJECTED'],
    ['TECH_PASSED', 'REJECTED'],
    ['HM_INTERVIEW', 'REJECTED'],
    ['HM_INTERVIEW', 'OFFERED'],
    ['CV_PASSED', 'TRANSFERRED'],
    ['CV_PASSED', 'CV_SCREENING'],
    ['REJECTED', 'NEW'],
    ['HIRED', 'OFFERED'],
  ] as const)('recruiter: %s -> %s is blocked', (from, to) => {
    expect(planMove(from, to, false)).toHaveProperty('blocked')
  })

  it('leaves the decision after the HM interview to the hiring manager only', () => {
    expect(planMove('HM_INTERVIEW', 'OFFERED', true)).toEqual({ action: { type: 'approve' } })
    expect(planMove('HM_INTERVIEW', 'REJECTED', true)).toEqual({ action: { type: 'decline' } })
    expect(planMove('NEW', 'CV_SCREENING', true)).toHaveProperty('blocked')
  })
})
