import { describe, expect, it } from 'vitest'
import { csvCell, tasksToCsv } from './csv'
import type { Task } from './types'

describe('csvCell', () => {
  it('leaves plain text alone', () => expect(csvCell('Kit order')).toBe('Kit order'))
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('a, b')).toBe('"a, b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"')
  })
  it('neutralises spreadsheet formulas', () => expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)"))
  it('prints empty for null', () => expect(csvCell(null)).toBe(''))
})

describe('tasksToCsv', () => {
  it('writes a header and one row per task with names resolved', () => {
    const task: Task = {
      id: 't1',
      number: 7,
      title: 'Pressing drills',
      description: null,
      status: 'in_progress',
      priority: 'high',
      due_date: '2026-12-09',
      position: 1024,
      match_id: 'm1',
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z',
      assignee_ids: ['a', 'b'],
      label_ids: ['l'],
    }
    const csv = tasksToCsv(
      [task],
      [
        { id: 'a', name: 'Marcus Bell', color: '#000', created_at: '' },
        { id: 'b', name: 'Elena Ruiz', color: '#000', created_at: '' },
      ],
      [{ id: 'l', name: 'Training', color: '#000', created_at: '' }],
      [{ id: 'm1', opponent: 'Harbor City', home: true, kickoff: '', competition: null, venue: null, created_at: '' }],
    )
    const [header, row] = csv.split('\r\n')
    expect(header.startsWith('Key,Title,Status')).toBe(true)
    expect(row).toBe('RFC-7,Pressing drills,In Progress,High,2026-12-09,Marcus Bell; Elena Ruiz,Training,vs Harbor City,,2026-12-01')
  })
})
