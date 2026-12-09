import { describe, expect, it } from 'vitest'
import type { Match } from './types'
import { countdown, fixtureName, nextMatch } from './match'

const NOW = new Date('2026-12-08T12:00:00Z').getTime()
const at = (hoursFromNow: number, opponent = 'X'): Match => ({
  id: opponent,
  opponent,
  kickoff: new Date(NOW + hoursFromNow * 3600_000).toISOString(),
  home: true,
  competition: null,
  venue: null,
  created_at: '',
})

describe('countdown', () => {
  it('shows days and hours far out', () => expect(countdown(at(53).kickoff, NOW)).toBe('in 2d 5h'))
  it('shows hours and minutes on the day', () => expect(countdown(at(3.5).kickoff, NOW)).toBe('in 3h 30m'))
  it('shows minutes right before kickoff', () => expect(countdown(at(0.25).kickoff, NOW)).toBe('in 15m'))
  it('says live once the match has started', () => expect(countdown(at(-0.5).kickoff, NOW)).toBe('Live now'))
})

describe('nextMatch', () => {
  it('picks the earliest match that has not finished', () => {
    const matches = [at(48, 'later'), at(-30, 'old'), at(5, 'soon')]
    expect(nextMatch(matches, NOW)?.opponent).toBe('soon')
  })
  it('keeps a match that kicked off within the last two hours', () => {
    expect(nextMatch([at(-1, 'playing'), at(24, 'next')], NOW)?.opponent).toBe('playing')
  })
  it('returns null when nothing is coming up', () => expect(nextMatch([at(-10)], NOW)).toBeNull())
})

describe('fixtureName', () => {
  it('says vs at home and at away', () => {
    expect(fixtureName({ opponent: 'Harbor City', home: true })).toBe('vs Harbor City')
    expect(fixtureName({ opponent: 'Northgate', home: false })).toBe('at Northgate')
  })
})
