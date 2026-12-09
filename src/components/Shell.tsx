import { CalendarDays, ChartPie, Kanban, LayoutList, Menu, Moon, Plus, RefreshCw, Search, Shirt, Sun, Tag, Users } from 'lucide-react'
import { type ReactNode } from 'react'
import { toggleTheme, useTheme } from '../state/theme'
import { cx } from '../lib/utils'
import { useBoard } from '../state/board'
import { useUi, type View } from '../state/ui'
import { useStats } from './views'
import { Button, IconButton, Kbd } from './ui'

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#FF6B5B" />
      <rect x="7" y="8" width="5" height="16" rx="1.5" fill="#14213D" />
      <rect x="13.5" y="8" width="5" height="11" rx="1.5" fill="#14213D" opacity=".75" />
      <rect x="20" y="8" width="5" height="7" rx="1.5" fill="#14213D" opacity=".5" />
    </svg>
  )
}

export const VIEWS: { id: View; name: string; icon: typeof Kanban }[] = [
  { id: 'summary', name: 'Summary', icon: ChartPie },
  { id: 'board', name: 'Board', icon: Kanban },
  { id: 'list', name: 'List', icon: LayoutList },
  { id: 'squad', name: 'Squad', icon: Shirt },
]

/** Frosted pill nav with a coral dot on the active view. */
function ViewPills({ className }: { className?: string }) {
  const { view, setView } = useUi()
  return (
    <nav role="tablist" aria-label="Views" className={cx('glass items-center gap-0.5 rounded-full border border-line bg-column p-1', className)}>
      {VIEWS.map((v) => (
        <button
          key={v.id}
          role="tab"
          aria-selected={view === v.id}
          onClick={() => setView(v.id)}
          className={cx(
            'flex h-8 items-center gap-2 rounded-full px-4 text-[13.5px] transition-colors',
            view === v.id ? 'bg-card-hover font-medium text-text shadow-card' : 'text-muted hover:text-text',
          )}
        >
          {view === v.id && <span className="size-1.5 rounded-full bg-primary" />}
          {v.name}
        </button>
      ))}
    </nav>
  )
}

/** Small pill showing whether live sync is connected. */
function LiveBadge() {
  const { live, load } = useBoard()
  if (load.kind !== 'ready') return null
  const label = live === 'live' ? 'Live' : live === 'connecting' ? 'Connecting' : 'Offline'
  return (
    <span
      title={live === 'live' ? 'Changes from other tabs and devices show up automatically' : 'Live updates paused. Your changes still save.'}
      className="hidden h-7 items-center gap-1.5 rounded-full border border-line px-2.5 text-[12px] text-muted sm:inline-flex"
    >
      <span
        className={cx('size-1.5 rounded-full', live === 'live' ? 'animate-pulse bg-success' : live === 'connecting' ? 'bg-warning' : 'bg-faint')}
      />
      {label}
    </span>
  )
}

export function TopBar() {
  const { openCreate, setSidebarOpen, setPaletteOpen } = useUi()
  const theme = useTheme()

  return (
    <header className="glass relative z-10 flex h-16 shrink-0 items-center gap-2 border-b border-line bg-app px-3 sm:px-5">
      <IconButton label="Open menu" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
        <Menu className="size-5" />
      </IconButton>
      <a href="/" className="flex items-center gap-2 rounded-md pr-2" aria-label="Tasker home">
        <Logo />
        <span className="text-[15px] font-semibold tracking-tight">Tasker</span>
      </a>

      <ViewPills className="absolute left-1/2 hidden -translate-x-1/2 md:flex" />

      <div className="ml-auto flex items-center gap-1.5">
        <LiveBadge />
        <button
          onClick={() => setPaletteOpen(true)}
          className="glass hidden h-9 items-center gap-2 rounded-full border border-line bg-column pr-2 pl-3 text-[13px] text-faint transition-colors hover:text-text lg:inline-flex"
        >
          <Search className="size-4" />
          Search or jump to…
          <span className="ml-3">
            <Kbd>⌘K</Kbd>
          </span>
        </button>
        <IconButton label="Search (⌘K)" className="lg:hidden" onClick={() => setPaletteOpen(true)}>
          <Search className="size-4" />
        </IconButton>
        <Button variant="primary" onClick={() => openCreate()} title="Create task (C)" className="shadow-[0_6px_20px_-6px_var(--primary)]">
          <Plus className="size-4" />
          <span className="hidden sm:inline">New task</span>
        </Button>
        <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </IconButton>
      </div>
    </header>
  )
}

export function Sidebar() {
  const { view, setView, setDialog, sidebarOpen, setSidebarOpen } = useUi()
  const { members, labels, matches, userId } = useBoard()

  const nav = (mobile: boolean) => (
    <nav className="flex h-full flex-col gap-0.5 p-3">
      <div className="mb-3 flex items-center gap-2.5 rounded-lg px-2 py-2">
        <span className="flex size-8 items-center justify-center rounded-md bg-text text-[11px] font-bold tracking-tight text-canvas">RFC</span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold">Riverside FC</span>
          <span className="block text-[12px] text-faint">First team · 2026/27</span>
        </span>
      </div>

      {mobile && (
        <>
          <SectionLabel>Views</SectionLabel>
          {VIEWS.map((v) => (
            <NavItem key={v.id} active={view === v.id} onClick={() => setView(v.id)} icon={<v.icon className="size-4" />}>
              {v.name}
            </NavItem>
          ))}
        </>
      )}

      <SectionLabel>Manage</SectionLabel>
      <NavItem onClick={() => setDialog('team')} icon={<Users className="size-4" />} count={members.length}>
        Team members
      </NavItem>
      <NavItem onClick={() => setDialog('labels')} icon={<Tag className="size-4" />} count={labels.length}>
        Labels
      </NavItem>
      <NavItem onClick={() => setDialog('fixtures')} icon={<CalendarDays className="size-4" />} count={matches.length}>
        Fixtures
      </NavItem>

      <div className="mt-auto rounded-2xl border border-line bg-column p-3.5">
        <p className="text-[12px] font-semibold text-text">Guest session</p>
        <p className="mt-0.5 text-[12px] leading-snug text-faint">
          Your tasks are private to this browser{userId ? ` (id ${userId.slice(0, 8)})` : ''}.
        </p>
        <button
          onClick={() => setDialog('guest')}
          className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-primary-text hover:underline"
        >
          <RefreshCw className="size-3" />
          Start a new guest board
        </button>
      </div>
    </nav>
  )

  return (
    <>
      <aside className="glass hidden w-60 shrink-0 border-r border-line bg-app lg:block">{nav(false)}</aside>
      {sidebarOpen && (
        <div className="fixed inset-0 z-[65] lg:hidden">
          <div className="absolute inset-0 animate-fade bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="glass relative h-full w-64 animate-pop border-r border-line bg-raised">{nav(true)}</aside>
        </div>
      )}
    </>
  )
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="mt-3 mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-faint">{children}</p>
}

function NavItem({ children, icon, active, onClick, count }: { children: ReactNode; icon: ReactNode; active?: boolean; onClick: () => void; count?: number }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'relative flex h-9 items-center gap-2.5 rounded-full px-3 text-[13.5px] transition-colors',
        active ? 'bg-primary/15 font-medium text-primary-text' : 'text-muted hover:bg-card-hover hover:text-text',
      )}
    >
      {icon}
      <span className="flex-1 text-left">{children}</span>
      {count !== undefined && count > 0 && <span className="text-[12px] text-faint">{count}</span>}
    </button>
  )
}

/** Breadcrumb, a big light headline, inline stats. View tabs live in the top bar on desktop. */
export function PageHeader() {
  const { tasks } = useBoard()
  const s = useStats(tasks)

  return (
    <div className="shrink-0 px-4 pt-6 pb-1 sm:px-6 sm:pt-8">
      <p className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">
        <span className="size-1.5 rounded-full bg-primary" />
        Riverside FC / First team
      </p>
      <h1 className="mt-2 text-[38px] font-light leading-[1.02] tracking-[-0.035em] sm:text-[52px]">Mid-season board</h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="max-w-md text-[14px] text-muted">Training, match prep, medical and media for the second half of the season, in one place.</p>
        {tasks.length > 0 && (
          <ul className="flex flex-wrap items-center gap-1.5 text-[12px]" aria-label="Board summary">
            <Stat value={s.total} label="tasks" />
            <Stat value={s.done} label="done" dot="var(--success)" />
            <Stat value={s.overdue} label="overdue" dot="var(--danger)" alert={s.overdue > 0} />
          </ul>
        )}
      </div>
      <ViewPills className="mt-4 flex w-fit md:hidden" />
    </div>
  )
}

function Stat({ value, label, dot, alert }: { value: number; label: string; dot?: string; alert?: boolean }) {
  return (
    <li
      className={cx(
        'glass inline-flex h-7 items-center gap-1.5 rounded-full border px-3',
        alert ? 'border-danger/40 bg-danger/15 text-danger' : 'border-line bg-column text-muted',
      )}
    >
      {dot && <span className="size-1.5 rounded-full" style={{ background: dot }} />}
      <span className={cx('font-semibold tabular-nums', alert ? 'text-danger' : 'text-text')}>{value}</span>
      {label}
    </li>
  )
}
