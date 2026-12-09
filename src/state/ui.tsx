import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Priority, Status, Task } from '../lib/types'
import { dueState, taskKey } from '../lib/utils'

export type View = 'summary' | 'board' | 'list' | 'squad'
export type GroupBy = 'none' | 'assignee' | 'priority'
export type DueFilter = 'overdue' | 'soon' | 'none'

export interface Filters {
  query: string
  priorities: Priority[]
  assignees: string[] // member ids, or 'unassigned'
  labels: string[]
  due: DueFilter[]
  matches: string[] // match ids
}

export const EMPTY_FILTERS: Filters = { query: '', priorities: [], assignees: [], labels: [], due: [], matches: [] }

export function activeFilterCount(f: Filters) {
  return f.priorities.length + f.assignees.length + f.labels.length + f.due.length + f.matches.length
}

export function matchesFilters(t: Task, f: Filters) {
  const q = f.query.trim().toLowerCase()
  if (q) {
    const key = taskKey(t.number).toLowerCase()
    if (!t.title.toLowerCase().includes(q) && !key.includes(q)) return false
  }
  if (f.priorities.length && !f.priorities.includes(t.priority)) return false
  if (f.assignees.length) {
    const hit = f.assignees.some((a) => (a === 'unassigned' ? t.assignee_ids.length === 0 : t.assignee_ids.includes(a)))
    if (!hit) return false
  }
  if (f.labels.length && !f.labels.some((l) => t.label_ids.includes(l))) return false
  if (f.matches.length && !(t.match_id && f.matches.includes(t.match_id))) return false
  if (f.due.length) {
    const s = dueState(t)
    const hit = f.due.some((d) =>
      d === 'overdue' ? s === 'overdue' : d === 'soon' ? s === 'today' || s === 'soon' : !t.due_date,
    )
    if (!hit) return false
  }
  return true
}

interface UiApi {
  view: View
  setView: (v: View) => void
  groupBy: GroupBy
  setGroupBy: (g: GroupBy) => void
  filters: Filters
  setFilters: (f: Filters | ((f: Filters) => Filters)) => void
  openTaskId: string | null
  openTask: (id: string | null) => void
  createIn: Status | null
  openCreate: (status?: Status) => void
  closeCreate: () => void
  dialog: 'team' | 'labels' | 'guest' | 'fixtures' | null
  paletteOpen: boolean
  setPaletteOpen: (o: boolean) => void
  setDialog: (d: UiApi['dialog']) => void
  sidebarOpen: boolean
  setSidebarOpen: (o: boolean) => void
}

const UiContext = createContext<UiApi | null>(null)

function readPref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key) as T | null
    return v && allowed.includes(v) ? v : fallback
  } catch {
    return fallback
  }
}

function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* storage can be unavailable in private modes; the preference just won't stick */
  }
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [view, setViewState] = useState<View>(() => readPref('tb-view', ['summary', 'board', 'list', 'squad'] as const, 'board'))
  const [groupBy, setGroupByState] = useState<GroupBy>(() =>
    readPref('tb-group', ['none', 'assignee', 'priority'] as const, 'none'),
  )
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [openTaskId, openTask] = useState<string | null>(null)
  const [createIn, setCreateIn] = useState<Status | null>(null)
  const [dialog, setDialog] = useState<UiApi['dialog']>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  const value = useMemo<UiApi>(
    () => ({
      view,
      setView: (v) => {
        setViewState(v)
        writePref('tb-view', v)
        setSidebarOpen(false)
      },
      groupBy,
      setGroupBy: (g) => {
        setGroupByState(g)
        writePref('tb-group', g)
      },
      filters,
      setFilters,
      openTaskId,
      openTask,
      createIn,
      openCreate: (status = 'todo') => setCreateIn(status),
      closeCreate: () => setCreateIn(null),
      dialog,
      setDialog: (d) => {
        setDialog(d)
        setSidebarOpen(false)
      },
      sidebarOpen,
      setSidebarOpen,
      paletteOpen,
      setPaletteOpen,
    }),
    [view, groupBy, filters, openTaskId, createIn, dialog, sidebarOpen, paletteOpen],
  )

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>
}

export function useUi() {
  const ctx = useContext(UiContext)
  if (!ctx) throw new Error('useUi outside UiProvider')
  return ctx
}
