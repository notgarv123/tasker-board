import { ArrowDown, ArrowUp, ArrowUpDown, CircleAlert, CircleCheck, Clock, ListTodo } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import * as api from '../lib/api'
import { PLAYER_STATUSES, PRIORITIES, STATUSES, type Activity, type Member, type Task } from '../lib/types'
import { cx, dueState, errorMessage, fullDate, taskKey, timeAgo } from '../lib/utils'
import { useBoard } from '../state/board'
import { matchesFilters, useUi } from '../state/ui'
import { describeActivity } from './TaskDrawer'
import { KeyIcon } from './TaskCard'
import { Avatar, AvatarStack, Button, DueBadge, LabelChip, PriorityIcon, STATUS_DOT, StatusPill } from './ui'

/* ======================= List ======================= */

type SortKey = 'key' | 'title' | 'status' | 'priority' | 'due'
const STATUS_ORDER = Object.fromEntries(STATUSES.map((s, i) => [s.id, i]))
const PRIORITY_ORDER = { high: 0, normal: 1, low: 2 }

export function ListView() {
  const { tasks, members, labels } = useBoard()
  const { filters, openTask, openCreate } = useUi()
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'status', dir: 1 })

  const rows = useMemo(() => {
    const list = tasks.filter((t) => matchesFilters(t, filters))
    const cmp = (a: Task, b: Task) => {
      switch (sort.key) {
        case 'key':
          return a.number - b.number
        case 'title':
          return a.title.localeCompare(b.title)
        case 'status':
          return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.position - b.position
        case 'priority':
          return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
        case 'due':
          // tasks without a date always sink to the bottom
          if (!a.due_date && !b.due_date) return 0
          if (!a.due_date) return 1 * sort.dir
          if (!b.due_date) return -1 * sort.dir
          return a.due_date.localeCompare(b.due_date)
      }
    }
    return [...list].sort((a, b) => cmp(a, b) * sort.dir)
  }, [tasks, filters, sort])

  const head = (key: SortKey, label: string, className?: string) => (
    <th scope="col" className={cx('px-3 py-2 text-left font-semibold', className)}>
      <button
        onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((s.dir * -1) as 1 | -1) : 1 }))}
        className="inline-flex items-center gap-1 hover:text-text"
      >
        {label}
        {sort.key === key ? (
          sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />
        ) : (
          <ArrowUpDown className="size-3 opacity-40" />
        )}
      </button>
    </th>
  )

  if (tasks.length === 0) return <FirstRun onCreate={() => openCreate()} />

  return (
    <div className="flex-1 overflow-auto px-4 pb-8 sm:px-6">
      <div className="glass overflow-hidden rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[820px] border-collapse text-[13px]">
          <thead className="border-b border-line text-[12px] text-muted">
            <tr>
              {head('key', 'Key', 'w-24')}
              {head('title', 'Title')}
              {head('status', 'Status', 'w-36')}
              {head('priority', 'Priority', 'w-28')}
              <th scope="col" className="w-40 px-3 py-2 text-left font-semibold">
                Assignees
              </th>
              {head('due', 'Due', 'w-36')}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-10 text-center text-muted">
                  No tasks match these filters.
                </td>
              </tr>
            )}
            {rows.map((t) => {
              const assignees = t.assignee_ids.map((id) => members.find((m) => m.id === id)).filter(Boolean) as Member[]
              return (
                <tr
                  key={t.id}
                  tabIndex={0}
                  onClick={() => !t.id.startsWith('temp-') && openTask(t.id)}
                  onKeyDown={(e) => e.key === 'Enter' && openTask(t.id)}
                  className="cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-card-hover focus-visible:bg-card-hover"
                >
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-1.5 font-semibold text-muted">
                      <KeyIcon />
                      {t.number ? taskKey(t.number) : '…'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className={cx('mr-1 text-[14px]', t.status === 'done' && 'text-muted line-through decoration-1')}>{t.title}</span>
                      {t.label_ids.map((id) => {
                        const l = labels.find((x) => x.id === id)
                        return l ? <LabelChip key={id} label={l} /> : null
                      })}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusPill status={t.status} />
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-1.5">
                      <PriorityIcon priority={t.priority} />
                      {PRIORITIES.find((p) => p.id === t.priority)?.name}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 [--avatar-ring:var(--card)]">
                    {assignees.length ? (
                      <span className="flex items-center gap-2">
                        <AvatarStack members={assignees} size={22} />
                        {assignees.length === 1 && <span className="truncate">{assignees[0].name}</span>}
                      </span>
                    ) : (
                      <span className="text-faint">Unassigned</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">{t.due_date ? <DueBadge task={t} /> : <span className="text-faint">—</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12px] text-faint">
        {rows.length} of {tasks.length} tasks
      </p>
    </div>
  )
}

/* ======================= Summary ======================= */

export function useStats(tasks: Task[]) {
  return useMemo(() => {
    const total = tasks.length
    const done = tasks.filter((t) => t.status === 'done').length
    const overdue = tasks.filter((t) => dueState(t) === 'overdue').length
    const dueSoon = tasks.filter((t) => {
      const s = dueState(t)
      return s === 'today' || s === 'soon'
    }).length
    const inProgress = tasks.filter((t) => t.status === 'in_progress' || t.status === 'in_review').length
    return { total, done, overdue, dueSoon, inProgress, pct: total ? Math.round((done / total) * 100) : 0 }
  }, [tasks])
}

export function SummaryView() {
  const { tasks, members, players, activityVersion } = useBoard()
  const { openTask, openCreate, setView, setFilters } = useUi()
  const stats = useStats(tasks)
  const [recent, setRecent] = useState<Activity[] | null>(null)
  const [recentError, setRecentError] = useState<string | null>(null)

  useEffect(() => {
    api.fetchRecentActivity(10).then(
      (r) => {
        setRecent(r)
        setRecentError(null)
      },
      (e) => setRecentError(errorMessage(e)),
    )
  }, [activityVersion])

  if (tasks.length === 0) return <FirstRun onCreate={() => openCreate()} />

  const open = tasks.filter((t) => t.status !== 'done')
  const workload = [
    ...members.map((m) => ({ key: m.id, member: m as Member | null, name: m.name, count: open.filter((t) => t.assignee_ids.includes(m.id)).length })),
    { key: 'unassigned', member: null, name: 'Unassigned', count: open.filter((t) => t.assignee_ids.length === 0).length },
  ].filter((w) => w.member || w.count > 0)
  const maxLoad = Math.max(1, ...workload.map((w) => w.count))

  const showOverdue = () => {
    setFilters((f) => ({ ...f, due: ['overdue'] }))
    setView('board')
  }

  return (
    <div className="flex-1 overflow-auto px-4 pb-10 sm:px-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={<ListTodo className="size-4" />} label="Total tasks" value={stats.total} sub={`${stats.inProgress} in progress or review`} />
        <StatTile
          icon={<CircleCheck className="size-4 text-success" />}
          label="Completed"
          value={stats.done}
          sub={`${stats.pct}% of all tasks`}
          meter={stats.pct}
        />
        <StatTile
          icon={<CircleAlert className="size-4 text-danger" />}
          label="Overdue"
          value={stats.overdue}
          sub={stats.overdue ? 'Show them on the board →' : 'Nothing late. Nice.'}
          onClick={stats.overdue ? showOverdue : undefined}
          tone={stats.overdue ? 'danger' : undefined}
        />
        <StatTile icon={<Clock className="size-4 text-warning" />} label="Due in 2 days" value={stats.dueSoon} sub="Not done yet" />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Panel title="Status" caption="Where every task sits right now">
          <Bars
            rows={STATUSES.map((s) => ({ key: s.id, name: s.name, count: tasks.filter((t) => t.status === s.id).length, color: STATUS_DOT[s.id] }))}
            max={Math.max(1, stats.total)}
            total={stats.total}
          />
        </Panel>

        <Panel title="Priority" caption="Open tasks only">
          <Bars
            rows={PRIORITIES.map((p) => ({
              key: p.id,
              name: p.name,
              icon: <PriorityIcon priority={p.id} />,
              count: open.filter((t) => t.priority === p.id).length,
              color: 'var(--primary)',
            }))}
            max={Math.max(1, open.length)}
            total={open.length}
          />
        </Panel>

        {players.length > 0 && (
          <Panel title="Squad availability" caption="Who can be picked right now">
            <Bars
              rows={PLAYER_STATUSES.map((s) => ({ key: s.id, name: s.name, count: players.filter((p) => p.status === s.id).length, color: s.color }))}
              max={Math.max(1, players.length)}
              total={players.length}
            />
          </Panel>
        )}

        <Panel title="Workload" caption="Open tasks per person">
          {workload.length === 0 ? (
            <p className="text-[13px] text-faint">Add team members to see who’s carrying what.</p>
          ) : (
            <Bars
              rows={workload.map((w) => ({
                key: w.key,
                name: w.name,
                icon: w.member ? <Avatar member={w.member} size={20} /> : <span className="size-5 rounded-full border border-dashed border-line-strong" />,
                count: w.count,
                color: 'var(--primary)',
              }))}
              max={maxLoad}
            />
          )}
        </Panel>

        <Panel title="Recent activity" caption="Latest changes across the board">
          {recentError && <p className="text-[13px] text-danger">Couldn’t load activity: {recentError}</p>}
          {!recentError && !recent && <p className="animate-shimmer text-[13px] text-faint">Loading…</p>}
          {recent && recent.length === 0 && <p className="text-[13px] text-faint">Nothing yet.</p>}
          <ol className="space-y-2.5">
            {recent?.map((a) => (
              <li key={a.id} className="text-[13px] leading-relaxed text-muted">
                <button className="mr-1 font-semibold text-text hover:underline" onClick={() => openTask(a.task_id)}>
                  {a.task ? taskKey(a.task.number) : 'Task'}
                </button>
                {describeActivity(a)}
                <span className="text-faint" title={fullDate(a.created_at)}>
                  {' '}
                  · {timeAgo(a.created_at)}
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  )
}

function StatTile({
  icon,
  label,
  value,
  sub,
  meter,
  onClick,
  tone,
}: {
  icon: ReactNode
  label: string
  value: number
  sub: string
  meter?: number
  onClick?: () => void
  tone?: 'danger'
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      className={cx(
        'glass flex flex-col rounded-2xl border border-line bg-card p-5 text-left',
        onClick && 'transition-colors hover:border-line-strong hover:bg-card-hover',
      )}
    >
      <span className="flex items-center gap-2 text-[13px] font-medium text-muted">
        {icon}
        {label}
      </span>
      <span className={cx('mt-2 text-[40px] font-light leading-none tabular-nums tracking-tight', tone === 'danger' ? 'text-danger' : 'text-text')}>{value}</span>
      {meter !== undefined && (
        <span className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <span className="block h-full rounded-full bg-success transition-[width]" style={{ width: `${meter}%` }} />
        </span>
      )}
      <span className="mt-2 text-[12px] text-faint">{sub}</span>
    </Tag>
  )
}

function Panel({ title, caption, children }: { title: string; caption: string; children: ReactNode }) {
  return (
    <section className="glass rounded-2xl border border-line bg-card p-5">
      <h3 className="text-[14px] font-semibold">{title}</h3>
      <p className="mb-4 text-[12px] text-faint">{caption}</p>
      {children}
    </section>
  )
}

/** Horizontal bars with the name and count written out, so color is never the only cue. */
function Bars({
  rows,
  max,
  total,
}: {
  rows: { key: string; name: string; count: number; color: string; icon?: ReactNode }[]
  max: number
  total?: number
}) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const pct = (r.count / max) * 100
        return (
          <li key={r.key} title={`${r.name}: ${r.count}${total ? ` of ${total}` : ''}`}>
            <div className="mb-1 flex items-center gap-2 text-[13px]">
              {r.icon ?? <span className="size-2 rounded-full" style={{ background: r.color }} />}
              <span className="text-text">{r.name}</span>
              <span className="ml-auto tabular-nums text-muted">
                {r.count}
                {total ? <span className="text-faint"> · {Math.round((r.count / Math.max(total, 1)) * 100)}%</span> : null}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-line/60">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{ width: `${r.count ? Math.max(pct, 2) : 0}%`, background: r.color }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/* ======================= first run ======================= */

export function FirstRun({ onCreate }: { onCreate: () => void }) {
  const { loadDemo } = useBoard()
  const [loading, setLoading] = useState(false)
  return (
    <div className="flex flex-1 items-center justify-center px-6 pb-16">
      <div className="max-w-sm text-center">
        <svg viewBox="0 0 120 80" className="mx-auto mb-5 h-20 w-30" aria-hidden>
          <rect x="4" y="8" width="34" height="64" rx="6" fill="var(--column)" />
          <rect x="43" y="8" width="34" height="64" rx="6" fill="var(--column)" />
          <rect x="82" y="8" width="34" height="64" rx="6" fill="var(--column)" />
          <rect x="9" y="16" width="24" height="14" rx="3" fill="var(--card)" />
          <rect x="9" y="34" width="24" height="14" rx="3" fill="var(--card)" opacity=".6" />
          <rect x="48" y="16" width="24" height="14" rx="3" fill="var(--primary)" opacity=".85" />
          <path d="M52 23h10" stroke="var(--primary-ink)" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <h2 className="text-lg font-semibold">Your board is empty</h2>
        <p className="mt-1.5 text-[14px] text-muted">
          Add your first task, or load a sample mid-season board for a soccer club’s coaching staff to see everything in action.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button variant="primary" onClick={onCreate}>
            Create a task
          </Button>
          <Button
            loading={loading}
            onClick={async () => {
              setLoading(true)
              await loadDemo()
              setLoading(false)
            }}
          >
            Load sample season
          </Button>
        </div>
      </div>
    </div>
  )
}
