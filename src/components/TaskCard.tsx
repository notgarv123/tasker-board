import { memo } from 'react'
import type { Label, Match, Member, Task } from '../lib/types'
import { cx, taskKey } from '../lib/utils'
import { AvatarStack, DueBadge, LabelChip, PriorityIcon } from './ui'

export function KeyIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" aria-hidden>
      <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--info)" />
      <path d="M4.5 8.2 7 10.5l4.5-5" fill="none" stroke="var(--card)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

interface Props {
  task: Task
  members: Member[]
  labels: Label[]
  matches?: Match[]
  dragging?: boolean
  menu?: React.ReactNode
  overlay?: boolean
}

export const TaskCard = memo(function TaskCard({ task, members, labels, matches, dragging, overlay, menu }: Props) {
  const assignees = task.assignee_ids.map((id) => members.find((m) => m.id === id)).filter(Boolean) as Member[]
  const taskLabels = task.label_ids.map((id) => labels.find((l) => l.id === id)).filter(Boolean) as Label[]
  const match = task.match_id ? matches?.find((m) => m.id === task.match_id) : undefined
  const pending = task.id.startsWith('temp-')
  const done = task.status === 'done'

  return (
    <div
      className={cx(
        'group relative rounded-xl bg-card px-3.5 pt-3 pb-2.5 text-left shadow-card transition-[background-color,box-shadow,opacity] [--avatar-ring:var(--card)]',
        !overlay && 'hover:bg-card-hover hover:[--avatar-ring:var(--card-hover)]',
        dragging && 'opacity-35',
        overlay && 'rotate-[2deg] cursor-grabbing shadow-lift ring-1 ring-primary/60',
        pending && 'opacity-70',
      )}
    >
      {menu}
      <p className={cx('mb-2.5 line-clamp-3 pr-5 text-[14px] leading-snug text-text', done && 'text-muted')}>{task.title}</p>

      {(taskLabels.length > 0 || task.due_date || match) && (
        <div className="mb-2.5 flex flex-wrap items-center gap-1">
          {taskLabels.slice(0, 3).map((l) => (
            <LabelChip key={l.id} label={l} />
          ))}
          {taskLabels.length > 3 && <span className="text-[11px] text-faint">+{taskLabels.length - 3}</span>}
          <DueBadge task={task} compact />
          {match && (
            <span
              title={`${match.home ? 'vs' : 'at'} ${match.opponent}`}
              className="inline-flex h-5 max-w-[130px] items-center gap-1 rounded-full border border-line px-2 text-[11.5px] font-medium text-muted"
            >
              <svg viewBox="0 0 16 16" className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <circle cx="8" cy="8" r="6.2" />
                <path d="M8 5.2 10.6 7l-1 3H6.4l-1-3z" fill="currentColor" stroke="none" />
                <path d="M8 1.8v3.4M14 6.2l-3.4.8M11.7 13l-2-3M4.3 13l2-3M2 6.2l3.4.8" />
              </svg>
              <span className="truncate">{match.opponent}</span>
            </span>
          )}
        </div>
      )}

      <div className="flex h-6 items-center gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-muted">
          <KeyIcon />
          <span className={cx('truncate', done && 'line-through decoration-1')}>{pending ? 'Saving…' : taskKey(task.number)}</span>
        </span>
        <span className="ml-auto flex items-center gap-2">
          <PriorityIcon priority={task.priority} />
          {assignees.length > 0 ? (
            <AvatarStack members={assignees} max={3} size={22} />
          ) : (
            <span
              title="Unassigned"
              className="inline-flex size-[22px] items-center justify-center rounded-full border border-dashed border-line-strong text-faint"
            >
              <svg viewBox="0 0 16 16" className="size-3" fill="currentColor" aria-hidden>
                <circle cx="8" cy="5.5" r="2.8" />
                <path d="M2.5 14c.6-2.9 2.8-4.5 5.5-4.5s4.9 1.6 5.5 4.5z" />
              </svg>
            </span>
          )}
        </span>
      </div>
    </div>
  )
})
