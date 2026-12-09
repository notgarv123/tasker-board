import { describe, expect, it } from 'vitest'
import type { Task } from './types'
import { byPosition, daysUntil, dueState, initials, positionBetween, todayISO } from './utils'

describe('positionBetween', () => {
  it('starts an empty column at 1024', () => {
    expect(positionBetween()).toBe(1024)
  })
  it('goes after the last card and before the first', () => {
    expect(positionBetween(2048, undefined)).toBe(3072)
    expect(positionBetween(undefined, 1024)).toBe(0)
  })
  it('lands exactly between two neighbours', () => {
    const p = positionBetween(1024, 2048)
    expect(p).toBe(1536)
    expect(p).toBeGreaterThan(1024)
    expect(p).toBeLessThan(2048)
  })
})

describe('dueState', () => {
  const task = (offset: number | null, status: Task['status'] = 'todo') => ({
    due_date: offset === null ? null : todayISO(offset),
    status,
  })

  it('is null without a due date', () => expect(dueState(task(null))).toBeNull())
  it('flags overdue tasks', () => expect(dueState(task(-1))).toBe('overdue'))
  it('flags today and the next two days', () => {
    expect(dueState(task(0))).toBe('today')
    expect(dueState(task(2))).toBe('soon')
    expect(dueState(task(3))).toBe('later')
  })
  it('never calls a finished task overdue', () => expect(dueState(task(-5, 'done'))).toBe('done'))
})

describe('daysUntil', () => {
  it('counts whole calendar days in local time', () => {
    expect(daysUntil(todayISO(0))).toBe(0)
    expect(daysUntil(todayISO(7))).toBe(7)
    expect(daysUntil(todayISO(-3))).toBe(-3)
  })
})

describe('initials', () => {
  it('uses first and last name', () => expect(initials('Elena Maria Ruiz')).toBe('ER'))
  it('handles one word and extra spaces', () => {
    expect(initials('  priya ')).toBe('PR')
    expect(initials('')).toBe('?')
  })
})

describe('byPosition', () => {
  it('sorts by position, then by creation time', () => {
    const a = { position: 2, created_at: '2026-01-01' } as Task
    const b = { position: 1, created_at: '2026-01-02' } as Task
    const c = { position: 1, created_at: '2026-01-01' } as Task
    expect([a, b, c].sort(byPosition)).toEqual([c, b, a])
  })
})
