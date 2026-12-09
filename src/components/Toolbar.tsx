import { Check, ChevronDown, Download, Layers, ListFilter, Search, UserRoundPlus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PRIORITIES, type Priority } from '../lib/types'
import { tasksToCsv, downloadCsv } from '../lib/csv'
import { fixtureName, formatKickoff } from '../lib/match'
import { byPosition, cx, todayISO } from '../lib/utils'
import { useBoard } from '../state/board'
import { activeFilterCount, EMPTY_FILTERS, matchesFilters, useUi, type DueFilter, type Filters, type GroupBy } from '../state/ui'
import { Avatar, Button, Kbd, MenuItem, MenuLabel, Popover, PriorityIcon } from './ui'

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

/** Download the tasks that match the current filters as a CSV file. */
export function exportTasks(board: ReturnType<typeof useBoard>, filters: Filters) {
  const rows = board.tasks.filter((t) => !t.id.startsWith('temp-') && matchesFilters(t, filters)).sort(byPosition)
  downloadCsv(`riverside-fc-tasks-${todayISO()}.csv`, tasksToCsv(rows, board.members, board.labels, board.matches))
}

export function Toolbar({ showGroup }: { showGroup: boolean }) {
  const board = useBoard()
  const { members } = board
  const { filters, setFilters, setDialog } = useUi()
  const searchRef = useRef<HTMLInputElement>(null)

  // "/" jumps to search, like Linear and GitHub.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(el.tagName) && !el.isContentEditable) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const count = activeFilterCount(filters)
  const anything = count > 0 || filters.query.trim().length > 0

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
      <label className="relative flex h-9 w-full items-center sm:w-60">
        <Search className="pointer-events-none absolute left-3.5 z-10 size-4 text-faint" />
        <input
          ref={searchRef}
          value={filters.query}
          onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
          onKeyDown={(e) => e.key === 'Escape' && (setFilters((f) => ({ ...f, query: '' })), e.currentTarget.blur())}
          placeholder="Search board"
          aria-label="Search tasks by title or key"
          className="glass h-full w-full rounded-full border border-line bg-input pr-9 pl-9 text-sm text-text outline-none transition-colors placeholder:text-faint hover:border-line-strong focus:border-focus focus:ring-1 focus:ring-focus"
        />
        {filters.query ? (
          <button
            aria-label="Clear search"
            className="absolute right-3 z-10 text-faint hover:text-text"
            onClick={() => setFilters((f) => ({ ...f, query: '' }))}
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <span className="pointer-events-none absolute right-2.5 z-10">
            <Kbd>/</Kbd>
          </span>
        )}
      </label>

      {/* Avatar row doubles as a quick assignee filter, the way Jira's does. */}
      <div className="flex items-center [--avatar-ring:var(--canvas)]">
        <div className="flex -space-x-1.5">
          {members.slice(0, 6).map((m) => {
            const on = filters.assignees.includes(m.id)
            return (
              <button
                key={m.id}
                onClick={() => setFilters((f) => ({ ...f, assignees: toggle(f.assignees, m.id) }))}
                aria-pressed={on}
                title={on ? `Showing ${m.name}’s tasks` : `Show only ${m.name}’s tasks`}
                className={cx(
                  'relative rounded-full transition-transform hover:z-10 hover:-translate-y-0.5',
                  on && 'z-10 ring-2 ring-primary ring-offset-2 ring-offset-[var(--canvas)]',
                )}
              >
                <Avatar member={m} size={30} ring />
              </button>
            )
          })}
        </div>
        {members.length > 6 && <span className="ml-1.5 text-[12px] text-muted">+{members.length - 6}</span>}
        <button
          onClick={() => setDialog('team')}
          title="Manage team"
          aria-label="Manage team"
          className={cx(
            'inline-flex size-[30px] items-center justify-center rounded-full border border-dashed border-line-strong text-muted transition-colors hover:border-primary hover:text-text',
            members.length > 0 && 'ml-1.5',
          )}
        >
          <UserRoundPlus className="size-3.5" />
        </button>
      </div>

      <FilterMenu />
      {showGroup && <GroupMenu />}

      {anything && (
        <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
          Clear all
        </Button>
      )}

      <Button
        className="ml-auto"
        onClick={() => exportTasks(board, filters)}
        title={anything ? 'Export the filtered tasks as CSV' : 'Export all tasks as CSV'}
        disabled={board.tasks.length === 0}
      >
        <Download className="size-4" />
        <span className="hidden sm:inline">Export</span>
      </Button>
    </div>
  )
}

function FilterMenu() {
  const { members, labels, matches } = useBoard()
  const { filters, setFilters } = useUi()
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const count = activeFilterCount(filters)
  const set = (fn: (f: Filters) => Filters) => setFilters(fn)

  const DUE: { id: DueFilter; name: string }[] = [
    { id: 'overdue', name: 'Overdue' },
    { id: 'soon', name: 'Due in the next 2 days' },
    { id: 'none', name: 'No due date' },
  ]

  return (
    <>
      <Button ref={anchor} onClick={() => setOpen((o) => !o)} aria-expanded={open} className={cx(count > 0 && 'border-primary/60')}>
        <ListFilter className="size-4" />
        Filter
        {count > 0 && (
          <span className="ml-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-ink">
            {count}
          </span>
        )}
      </Button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} width={270}>
        <MenuLabel>Priority</MenuLabel>
        {PRIORITIES.map((p) => (
          <MenuItem
            key={p.id}
            checked={filters.priorities.includes(p.id)}
            onSelect={() => set((f) => ({ ...f, priorities: toggle<Priority>(f.priorities, p.id) }))}
            icon={<PriorityIcon priority={p.id} />}
          >
            {p.name}
          </MenuItem>
        ))}

        <MenuLabel>Assignee</MenuLabel>
        <MenuItem
          checked={filters.assignees.includes('unassigned')}
          onSelect={() => set((f) => ({ ...f, assignees: toggle(f.assignees, 'unassigned') }))}
          icon={<span className="size-5 rounded-full border border-dashed border-line-strong" />}
        >
          Unassigned
        </MenuItem>
        {members.map((m) => (
          <MenuItem
            key={m.id}
            checked={filters.assignees.includes(m.id)}
            onSelect={() => set((f) => ({ ...f, assignees: toggle(f.assignees, m.id) }))}
            icon={<Avatar member={m} size={20} />}
          >
            {m.name}
          </MenuItem>
        ))}

        <MenuLabel>Labels</MenuLabel>
        {labels.length === 0 && <p className="px-2 pb-1 text-[12.5px] text-faint">No labels yet</p>}
        {labels.map((l) => (
          <MenuItem
            key={l.id}
            checked={filters.labels.includes(l.id)}
            onSelect={() => set((f) => ({ ...f, labels: toggle(f.labels, l.id) }))}
            icon={<span className="size-2.5 rounded-full" style={{ background: l.color }} />}
          >
            {l.name}
          </MenuItem>
        ))}

        {matches.length > 0 && <MenuLabel>Match</MenuLabel>}
        {[...matches]
          .sort((a, b) => a.kickoff.localeCompare(b.kickoff))
          .map((m) => (
            <MenuItem key={m.id} checked={filters.matches.includes(m.id)} onSelect={() => set((f) => ({ ...f, matches: toggle(f.matches, m.id) }))}>
              {fixtureName(m)} <span className="text-faint">· {formatKickoff(m.kickoff).split(',')[0]}</span>
            </MenuItem>
          ))}

        <MenuLabel>Due date</MenuLabel>
        {DUE.map((d) => (
          <MenuItem key={d.id} checked={filters.due.includes(d.id)} onSelect={() => set((f) => ({ ...f, due: toggle(f.due, d.id) }))}>
            {d.name}
          </MenuItem>
        ))}

        {count > 0 && (
          <div className="mt-1 border-t border-line p-1">
            <button
              className="w-full rounded-md px-2 py-1.5 text-left text-[13px] text-primary-text hover:bg-card-hover"
              onClick={() => setFilters((f) => ({ ...EMPTY_FILTERS, query: f.query }))}
            >
              Clear filters
            </button>
          </div>
        )}
      </Popover>
    </>
  )
}

const GROUPS: { id: GroupBy; name: string }[] = [
  { id: 'none', name: 'None' },
  { id: 'assignee', name: 'Assignee' },
  { id: 'priority', name: 'Priority' },
]

function GroupMenu() {
  const { groupBy, setGroupBy } = useUi()
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Button ref={anchor} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Layers className="size-4" />
        <span>
          Group<span className="hidden sm:inline">: {GROUPS.find((g) => g.id === groupBy)?.name}</span>
        </span>
        <ChevronDown className="size-3.5 text-muted" />
      </Button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} width={200}>
        <MenuLabel>Group by</MenuLabel>
        {GROUPS.map((g) => (
          <MenuItem
            key={g.id}
            onSelect={() => {
              setGroupBy(g.id)
              setOpen(false)
            }}
            icon={<Check className={cx('size-4', groupBy === g.id ? 'text-primary-text' : 'invisible')} />}
          >
            {g.name}
          </MenuItem>
        ))}
      </Popover>
    </>
  )
}
