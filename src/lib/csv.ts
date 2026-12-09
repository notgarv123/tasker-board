import { priorityName, statusName, type Label, type Match, type Member, type Task } from './types'
import { fixtureName } from './match'
import { taskKey } from './utils'

/** Quote a value if it contains a comma, quote or newline (RFC 4180). */
export function csvCell(value: string | number | null | undefined) {
  const s = value === null || value === undefined ? '' : String(value)
  // Stop spreadsheet apps from running cells that start like a formula.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function tasksToCsv(tasks: Task[], members: Member[], labels: Label[], matches: Match[]) {
  const name = new Map(members.map((m) => [m.id, m.name]))
  const label = new Map(labels.map((l) => [l.id, l.name]))
  const match = new Map(matches.map((m) => [m.id, fixtureName(m)]))
  const header = ['Key', 'Title', 'Status', 'Priority', 'Due date', 'Assignees', 'Labels', 'Match', 'Description', 'Created']
  const rows = tasks.map((t) => [
    taskKey(t.number),
    t.title,
    statusName(t.status),
    priorityName(t.priority),
    t.due_date ?? '',
    t.assignee_ids.map((id) => name.get(id) ?? '').filter(Boolean).join('; '),
    t.label_ids.map((id) => label.get(id) ?? '').filter(Boolean).join('; '),
    t.match_id ? (match.get(t.match_id) ?? '') : '',
    t.description ?? '',
    t.created_at.slice(0, 10),
  ])
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')
}

export function downloadCsv(filename: string, csv: string) {
  // BOM so Excel opens accented names correctly
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
