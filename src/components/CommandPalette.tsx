import { CalendarDays, ChartPie, Download, Kanban, LayoutList, Moon, Plus, Search, Shirt, Tag, Users } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { STATUSES, type Task } from '../lib/types'
import { cx, taskKey } from '../lib/utils'
import { useBoard } from '../state/board'
import { toggleTheme } from '../state/theme'
import { useUi } from '../state/ui'
import { exportTasks } from './Toolbar'
import { Kbd, PriorityIcon, STATUS_DOT } from './ui'

interface Command {
  id: string
  group: 'Actions' | 'Tasks'
  label: string
  hint?: string
  icon: ReactNode
  run: () => void
  keywords?: string
}

/** Cmd/Ctrl + K: jump to any task or run an action from the keyboard. */
export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, setView, openCreate, setDialog, openTask, filters } = useUi()
  const board = useBoard()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Global shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(!paletteOpen)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paletteOpen, setPaletteOpen])

  useEffect(() => {
    if (paletteOpen) {
      setQuery('')
      setActive(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [paletteOpen])

  const close = () => setPaletteOpen(false)

  const commands = useMemo<Command[]>(() => {
    const actions: Command[] = [
      { id: 'new', group: 'Actions', label: 'Create task', hint: 'C', icon: <Plus className="size-4" />, run: () => openCreate() },
      { id: 'v-board', group: 'Actions', label: 'Go to Board', icon: <Kanban className="size-4" />, run: () => setView('board') },
      { id: 'v-list', group: 'Actions', label: 'Go to List', icon: <LayoutList className="size-4" />, run: () => setView('list') },
      { id: 'v-summary', group: 'Actions', label: 'Go to Summary', icon: <ChartPie className="size-4" />, run: () => setView('summary') },
      { id: 'v-squad', group: 'Actions', label: 'Squad availability', icon: <Shirt className="size-4" />, run: () => setView('squad'), keywords: 'players injuries' },
      { id: 'fixtures', group: 'Actions', label: 'Manage fixtures', icon: <CalendarDays className="size-4" />, run: () => setDialog('fixtures'), keywords: 'match games' },
      { id: 'team', group: 'Actions', label: 'Manage team members', icon: <Users className="size-4" />, run: () => setDialog('team'), keywords: 'staff' },
      { id: 'labels', group: 'Actions', label: 'Manage labels', icon: <Tag className="size-4" />, run: () => setDialog('labels') },
      {
        id: 'export',
        group: 'Actions',
        label: 'Export tasks to CSV',
        icon: <Download className="size-4" />,
        run: () => exportTasks(board, filters),
        keywords: 'download spreadsheet excel',
      },
      { id: 'theme', group: 'Actions', label: 'Switch light / dark theme', icon: <Moon className="size-4" />, run: toggleTheme },
    ]
    const tasks: Command[] = board.tasks
      .filter((t) => !t.id.startsWith('temp-'))
      .sort((a, b) => b.number - a.number)
      .map((t: Task) => ({
        id: t.id,
        group: 'Tasks',
        label: t.title,
        hint: taskKey(t.number),
        icon: <span className="size-2 rounded-full" style={{ background: STATUS_DOT[t.status] }} />,
        run: () => openTask(t.id),
        keywords: `${taskKey(t.number)} ${STATUSES.find((s) => s.id === t.status)?.name}`,
      }))
    return [...actions, ...tasks]
  }, [board, filters, openCreate, setView, setDialog, openTask])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands.filter((c) => c.group === 'Actions').concat(commands.filter((c) => c.group === 'Tasks').slice(0, 6))
    const words = q.split(/\s+/)
    return commands
      .filter((c) => {
        const hay = `${c.label} ${c.hint ?? ''} ${c.keywords ?? ''}`.toLowerCase()
        return words.every((w) => hay.includes(w))
      })
      .slice(0, 30)
  }, [commands, query])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!paletteOpen) return null

  const runAt = (i: number) => {
    const c = results[i]
    if (!c) return
    close()
    c.run()
  }

  let lastGroup = ''
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 animate-fade bg-black/40" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        className="glass relative w-full max-w-xl animate-pop overflow-hidden rounded-2xl border border-line bg-raised shadow-lift"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 text-faint" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => Math.min(a + 1, results.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => Math.max(a - 1, 0))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                runAt(active)
              } else if (e.key === 'Escape') {
                close()
              }
            }}
            placeholder="Search tasks or type a command…"
            aria-label="Search tasks or commands"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-list"
            className="h-14 w-full bg-transparent text-[15px] text-text outline-none placeholder:text-faint"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} id="cmdk-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
          {results.length === 0 && <p className="px-3 py-8 text-center text-[13px] text-faint">Nothing matches “{query}”.</p>}
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null
            lastGroup = c.group
            const task = c.group === 'Tasks' ? board.tasks.find((t) => t.id === c.id) : undefined
            return (
              <div key={c.id}>
                {header && <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-faint">{header}</p>}
                <button
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => runAt(i)}
                  className={cx(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[14px]',
                    i === active ? 'bg-card-hover text-text' : 'text-muted',
                  )}
                >
                  <span className="flex size-5 items-center justify-center">{c.icon}</span>
                  <span className="min-w-0 flex-1 truncate">{c.label}</span>
                  {task && <PriorityIcon priority={task.priority} />}
                  {c.hint && <span className="shrink-0 text-[12px] font-medium text-faint">{c.hint}</span>}
                </button>
              </div>
            )
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11.5px] text-faint">
          <span>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to move
          </span>
          <span>
            <Kbd>↵</Kbd> to open
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
