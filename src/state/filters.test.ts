import { describe, expect, it } from 'vitest'
import type { Task } from '../lib/types'
import { todayISO } from '../lib/utils'
import { activeFilterCount, EMPTY_FILTERS, matchesFilters } from './ui'

const base: Task = {
  id: 't',
  number: 12,
  title: 'Set-piece report on Harbor City',
  description: null,
  status: 'todo',
  priority: 'high',
  due_date: null,
  position: 0,
  match_id: 'harbor',
  created_at: '',
  updated_at: '',
  assignee_ids: ['tom'],
  label_ids: ['scouting'],
}
const f = (patch: Partial<typeof EMPTY_FILTERS>) => ({ ...EMPTY_FILTERS, ...patch })

describe('matchesFilters', () => {
  it('lets everything through with no filters', () => expect(matchesFilters(base, EMPTY_FILTERS)).toBe(true))

  it('searches the title and the key, ignoring case', () => {
    expect(matchesFilters(base, f({ query: 'harbor' }))).toBe(true)
    expect(matchesFilters(base, f({ query: 'rfc-12' }))).toBe(true)
    expect(matchesFilters(base, f({ query: 'kit' }))).toBe(false)
  })

  it('filters by priority, label, assignee and match', () => {
    expect(matchesFilters(base, f({ priorities: ['low'] }))).toBe(false)
    expect(matchesFilters(base, f({ labels: ['scouting', 'media'] }))).toBe(true)
    expect(matchesFilters(base, f({ assignees: ['elena'] }))).toBe(false)
    expect(matchesFilters(base, f({ matches: ['harbor'] }))).toBe(true)
    expect(matchesFilters({ ...base, match_id: null }, f({ matches: ['harbor'] }))).toBe(false)
  })

  it('treats "unassigned" as its own option', () => {
    expect(matchesFilters(base, f({ assignees: ['unassigned'] }))).toBe(false)
    expect(matchesFilters({ ...base, assignee_ids: [] }, f({ assignees: ['unassigned'] }))).toBe(true)
  })

  it('filters by due state', () => {
    const late = { ...base, due_date: todayISO(-1) }
    expect(matchesFilters(late, f({ due: ['overdue'] }))).toBe(true)
    expect(matchesFilters(late, f({ due: ['soon'] }))).toBe(false)
    expect(matchesFilters(base, f({ due: ['none'] }))).toBe(true)
  })

  it('needs every filter group to match (AND), any value inside a group (OR)', () => {
    expect(matchesFilters(base, f({ priorities: ['high'], labels: ['media'] }))).toBe(false)
    expect(matchesFilters(base, f({ priorities: ['high', 'low'], labels: ['scouting'] }))).toBe(true)
  })
})

describe('activeFilterCount', () => {
  it('counts selected values but not the search text', () => {
    expect(activeFilterCount(f({ query: 'x', priorities: ['high'], labels: ['a', 'b'] }))).toBe(3)
  })
})
