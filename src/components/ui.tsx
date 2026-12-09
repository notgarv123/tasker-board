import { ChevronsDown, ChevronsUp, Equal, Loader2, X } from 'lucide-react'
import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import type { Label, Member, Priority, Status } from '../lib/types'
import { priorityName, statusName } from '../lib/types'
import { cx, dueState, formatDue, initials, SWATCHES } from '../lib/utils'
import type { Task } from '../lib/types'

/* ---------- buttons ---------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md'; loading?: boolean }
>(function Button({ variant = 'secondary', size = 'md', loading, className, children, disabled, ...rest }, ref) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex shrink-0 select-none items-center justify-center gap-1.5 rounded-full font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-7 px-3 text-[13px]' : 'h-9 px-4 text-sm',
        variant === 'primary' && 'bg-primary text-primary-ink hover:bg-primary-hover',
        variant === 'secondary' && 'glass border border-line bg-column text-text hover:bg-card-hover',
        variant === 'ghost' && 'text-muted hover:bg-card-hover hover:text-text',
        variant === 'danger' && 'bg-danger text-white hover:brightness-110',
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-3.5 animate-spin" />}
      {children}
    </button>
  )
})

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }
>(function IconButton({ label, active, className, children, ...rest }, ref) {
  return (
    <button
      ref={ref}
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-card-hover hover:text-text',
        active && 'bg-card-hover text-text',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="ml-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded border border-line px-1 font-sans text-[11px] font-medium text-faint">
      {children}
    </kbd>
  )
}

/* ---------- avatars ---------- */

export function Avatar({ member, size = 24, ring }: { member: Pick<Member, 'name' | 'color'>; size?: number; ring?: boolean }) {
  return (
    <span
      title={member.name}
      className={cx(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white',
        ring && 'ring-2 ring-[var(--avatar-ring,var(--card))]',
      )}
      style={{ width: size, height: size, background: member.color, fontSize: Math.max(9, Math.round(size * 0.4)) }}
    >
      {initials(member.name)}
    </span>
  )
}

export function AvatarStack({ members, max = 3, size = 24 }: { members: Member[]; max?: number; size?: number }) {
  const shown = members.slice(0, max)
  const extra = members.length - shown.length
  return (
    <span className="flex items-center -space-x-1">
      {shown.map((m) => (
        <Avatar key={m.id} member={m} size={size} ring />
      ))}
      {extra > 0 && (
        <span
          className="inline-flex items-center justify-center rounded-full bg-line-strong font-semibold text-text ring-2 ring-[var(--avatar-ring,var(--card))]"
          style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
          title={members.slice(max).map((m) => m.name).join(', ')}
        >
          +{extra}
        </span>
      )}
    </span>
  )
}

export function GuestAvatar({ size = 28 }: { size?: number }) {
  return (
    <span
      title="You (guest)"
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-primary text-primary-ink"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 16 16" style={{ width: size * 0.55, height: size * 0.55 }} fill="currentColor" aria-hidden>
        <circle cx="8" cy="5.5" r="2.8" />
        <path d="M2.5 14c.6-2.9 2.8-4.5 5.5-4.5s4.9 1.6 5.5 4.5z" />
      </svg>
    </span>
  )
}

/* ---------- priority, status, labels, due ---------- */

const PRIORITY_STYLE: Record<Priority, { icon: typeof ChevronsUp; color: string }> = {
  high: { icon: ChevronsUp, color: 'var(--danger)' },
  normal: { icon: Equal, color: 'var(--warning)' },
  low: { icon: ChevronsDown, color: 'var(--info)' },
}

export function PriorityIcon({ priority, className }: { priority: Priority; className?: string }) {
  const { icon: Icon, color } = PRIORITY_STYLE[priority]
  return (
    <Icon
      aria-label={`${priorityName(priority)} priority`}
      className={cx('size-4 shrink-0', className)}
      style={{ color }}
      strokeWidth={2.5}
    />
  )
}

export const STATUS_DOT: Record<Status, string> = {
  todo: 'var(--faint)',
  in_progress: 'var(--info)',
  in_review: '#b39dff',
  done: 'var(--success)',
}

export function StatusPill({ status }: { status: Status }) {
  return (
    <span
      className="inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold uppercase tracking-wide"
      style={{
        color: status === 'todo' ? 'var(--muted)' : STATUS_DOT[status],
        background: `color-mix(in srgb, ${STATUS_DOT[status]} 16%, transparent)`,
      }}
    >
      {statusName(status)}
    </span>
  )
}

export function LabelChip({ label, onRemove }: { label: Label; onRemove?: () => void }) {
  return (
    <span
      className="inline-flex h-5 max-w-[140px] items-center gap-1 rounded-full px-2 text-[11.5px] font-medium text-text"
      style={{ background: `color-mix(in srgb, ${label.color} 28%, transparent)` }}
    >
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: label.color }} />
      <span className="truncate">{label.name}</span>
      {onRemove && (
        <button aria-label={`Remove ${label.name}`} onClick={onRemove} className="-mr-0.5 text-muted hover:text-text">
          <X className="size-3" />
        </button>
      )}
    </span>
  )
}

export function DueBadge({ task, compact }: { task: Pick<Task, 'due_date' | 'status'>; compact?: boolean }) {
  const state = dueState(task)
  if (!state || !task.due_date) return null
  const tone =
    state === 'overdue'
      ? 'var(--danger)'
      : state === 'today' || state === 'soon'
        ? 'var(--warning)'
        : state === 'done'
          ? 'var(--success)'
          : 'var(--muted)'
  const label = state === 'overdue' ? `Overdue · ${formatDue(task.due_date)}` : formatDue(task.due_date)
  return (
    <span
      title={`Due ${task.due_date}`}
      className={cx(
        'inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11.5px] font-medium',
        state === 'done' && 'line-through decoration-1',
      )}
      style={{
        color: tone,
        background: state === 'later' ? 'transparent' : `color-mix(in srgb, ${tone} 14%, transparent)`,
        border: state === 'later' ? '1px solid var(--line)' : '1px solid transparent',
      }}
    >
      {state === 'overdue' ? (
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.7" aria-label="Overdue">
          <circle cx="8" cy="8" r="6" />
          <path d="M8 4.8v3.6M8 11.1v.1" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <rect x="2.5" y="3.5" width="11" height="10" rx="2" />
          <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
        </svg>
      )}
      {compact && state === 'overdue' ? formatDue(task.due_date) : label}
    </span>
  )
}

/* ---------- color picker ---------- */

export function SwatchPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Color">
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cx(
            'size-6 rounded-full transition-transform hover:scale-110',
            value === c && 'ring-2 ring-text ring-offset-2 ring-offset-[var(--raised)]',
          )}
          style={{ background: c }}
        />
      ))}
    </div>
  )
}

/* ---------- popover (portal, flips when near the bottom) ---------- */

export function Popover({
  open,
  onClose,
  anchor,
  children,
  align = 'start',
  width = 240,
}: {
  open: boolean
  onClose: () => void
  anchor: RefObject<HTMLElement | null>
  children: ReactNode
  align?: 'start' | 'end'
  width?: number
}) {
  const panel = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null)

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const a = anchor.current?.getBoundingClientRect()
      if (!a) return
      const vw = window.innerWidth
      const vh = window.innerHeight
      const w = Math.min(width, vw - 16)
      let left = align === 'end' ? a.right - w : a.left
      left = Math.max(8, Math.min(left, vw - w - 8))
      const below = vh - a.bottom - 12
      const above = a.top - 12
      const h = panel.current?.offsetHeight ?? 260
      if (below < Math.min(h, 260) && above > below) {
        const maxHeight = Math.min(above, 420)
        setPos({ top: a.top - 4 - Math.min(h, maxHeight), left, maxHeight })
      } else {
        setPos({ top: a.bottom + 4, left, maxHeight: Math.min(below, 420) })
      }
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, anchor, align, width])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (panel.current?.contains(t) || anchor.current?.contains(t)) return
      onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        anchor.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, onClose, anchor])

  if (!open) return null
  return createPortal(
    <div
      ref={panel}
      role="dialog"
      className="glass fixed z-[80] animate-pop overflow-y-auto rounded-xl border border-line bg-raised p-1 shadow-lift"
      style={{
        top: pos?.top ?? -9999,
        left: pos?.left ?? -9999,
        width: Math.min(width, window.innerWidth - 16),
        maxHeight: pos?.maxHeight,
      }}
    >
      {children}
    </div>,
    document.body,
  )
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-faint">{children}</div>
}

export function MenuItem({
  children,
  onSelect,
  checked,
  danger,
  icon,
}: {
  children: ReactNode
  onSelect: () => void
  checked?: boolean
  danger?: boolean
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
      aria-checked={checked}
      onClick={onSelect}
      className={cx(
        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-card-hover',
        danger ? 'text-danger' : 'text-text',
      )}
    >
      {checked !== undefined && (
        <span
          className={cx(
            'flex size-4 shrink-0 items-center justify-center rounded-[4px] border',
            checked ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong',
          )}
        >
          {checked && (
            <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M2.5 6.2 5 8.5l4.5-5" />
            </svg>
          )}
        </span>
      )}
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </button>
  )
}

/* ---------- modal ---------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 520,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  width?: number
  footer?: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const first = panel.current?.querySelector<HTMLElement>('input, textarea, select, button:not([data-close])')
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-start sm:pt-[10vh]">
      <div className="absolute inset-0 animate-fade bg-black/40" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass relative flex max-h-[92vh] w-full animate-pop flex-col rounded-t-2xl border border-line bg-raised shadow-lift sm:rounded-2xl"
        style={{ maxWidth: width }}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-base font-semibold">{title}</h2>
          <IconButton label="Close" data-close onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-faint">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'w-full rounded-lg border border-line bg-input px-3 py-1.5 text-sm text-text placeholder:text-faint outline-none transition-colors hover:border-line-strong focus:border-focus focus:ring-1 focus:ring-focus'
