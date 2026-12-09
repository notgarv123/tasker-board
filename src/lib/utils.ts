import type { Task } from './types'

export const SWATCHES = [
  '#2F6FEB', // blue
  '#0F8B8D', // teal
  '#1F845A', // green
  '#B65C02', // amber
  '#C9372C', // red
  '#AE4787', // magenta
  '#6E5DC6', // purple
  '#5E6C84', // slate
]

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[words.length - 1][0]).toUpperCase()
}

export const KEY_PREFIX = 'RFC'
export const taskKey = (n: number) => `${KEY_PREFIX}-${n}`

/* ---------- dates ---------- */

/** Today as YYYY-MM-DD in the user's local time zone. */
export function todayISO(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return toISODate(d)
}

export function toISODate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Parse YYYY-MM-DD as a local date (new Date('2026-12-08') would be UTC midnight). */
export function parseISODate(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function daysUntil(due: string) {
  const ms = parseISODate(due).getTime() - parseISODate(todayISO()).getTime()
  return Math.round(ms / 86_400_000)
}

export type DueState = 'overdue' | 'today' | 'soon' | 'later' | 'done'

export function dueState(task: Pick<Task, 'due_date' | 'status'>): DueState | null {
  if (!task.due_date) return null
  if (task.status === 'done') return 'done'
  const n = daysUntil(task.due_date)
  if (n < 0) return 'overdue'
  if (n === 0) return 'today'
  if (n <= 2) return 'soon'
  return 'later'
}

export function formatDue(due: string) {
  const n = daysUntil(due)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  const d = parseISODate(due)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

export function timeAgo(iso: string) {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(diff)
  if (abs < 45) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day')
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function fullDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/* ---------- ordering ---------- */

export const byPosition = (a: Task, b: Task) =>
  a.position - b.position || a.created_at.localeCompare(b.created_at)

/** A position that sorts between two neighbours. Gaps of 1024 leave room for many inserts. */
export function positionBetween(before?: number, after?: number) {
  if (before === undefined && after === undefined) return 1024
  if (before === undefined) return after! - 1024
  if (after === undefined) return before + 1024
  return (before + after) / 2
}

export function errorMessage(err: unknown) {
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: unknown }).message)
  return 'Something went wrong'
}
