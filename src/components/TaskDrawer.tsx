import { ArrowRight, CalendarDays, ChevronDown, History, MessageSquare, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import * as api from '../lib/api'
import { priorityName, statusName, type Activity, type Comment, type Member, type Priority, type Status, type Task } from '../lib/types'
import { cx, errorMessage, formatDue, fullDate, parseISODate, taskKey, timeAgo } from '../lib/utils'
import { useBoard } from '../state/board'
import { useToast } from '../state/toast'
import { useUi } from '../state/ui'
import { fixtureName, formatKickoff, upcomingMatches } from '../lib/match'
import { AssigneePicker, LabelPicker, PriorityPicker, StatusPicker } from './pickers'
import { KeyIcon } from './TaskCard'
import { Avatar, Button, DueBadge, GuestAvatar, IconButton, LabelChip, MenuItem, MenuLabel, Popover, PriorityIcon, STATUS_DOT } from './ui'

export function TaskDrawer() {
  const { openTaskId, openTask } = useUi()
  const { tasks } = useBoard()
  const task = tasks.find((t) => t.id === openTaskId)

  useEffect(() => {
    if (openTaskId && !task) openTask(null) // deleted while open
  }, [openTaskId, task, openTask])

  useEffect(() => {
    if (!task) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') openTask(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [task, openTask])

  if (!task) return null
  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div className="absolute inset-0 animate-fade bg-black/30" onClick={() => openTask(null)} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${taskKey(task.number)} ${task.title}`}
        className="glass relative flex h-full w-full max-w-[600px] animate-slide-in flex-col border-l border-line bg-raised shadow-lift"
      >
        {/* key forces fresh local state when switching tasks */}
        <DrawerBody key={task.id} task={task} onClose={() => openTask(null)} />
      </aside>
    </div>,
    document.body,
  )
}

function DrawerBody({ task, onClose }: { task: Task; onClose: () => void }) {
  const { members, labels, matches, updateTask, deleteTask, toggleAssignee, toggleLabel } = useBoard()
  const [tab, setTab] = useState<'comments' | 'history'>('comments')

  const assignees = task.assignee_ids.map((id) => members.find((m) => m.id === id)).filter(Boolean) as Member[]
  const taskLabels = task.label_ids.map((id) => labels.find((l) => l.id === id)).filter(Boolean)

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-muted">
          <KeyIcon />
          {taskKey(task.number)}
        </span>
        <span className="text-[12px] text-faint" title={fullDate(task.created_at)}>
          · created {timeAgo(task.created_at)}
        </span>
        <div className="ml-auto flex items-center gap-1">
          {/* No confirm step: the toast offers Undo for a few seconds instead. */}
          <IconButton label="Delete task" onClick={() => deleteTask(task.id)} className="hover:text-danger">
            <Trash2 className="size-4" />
          </IconButton>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="px-6 pt-5 pb-2">
          <TitleEditor value={task.title} onSave={(title) => updateTask(task.id, { title })} />

          <div className="mt-3">
            <StatusButton status={task.status} onChange={(status) => updateTask(task.id, { status })} />
          </div>

          <dl className="mt-5 grid grid-cols-[110px_1fr] items-center gap-x-3 gap-y-1 text-[13px]">
            <Row label="Assignees">
              <PickerTrigger
                render={(open, anchor, close) => (
                  <>
                    <button ref={anchor} onClick={open} className="-mx-1.5 flex min-h-8 w-full flex-wrap items-center gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-card-hover">
                      {assignees.length === 0 && <span className="text-faint">Unassigned</span>}
                      {assignees.map((m) => (
                        <span key={m.id} className="flex items-center gap-1.5 pr-1.5">
                          <Avatar member={m} size={22} />
                          <span>{m.name}</span>
                        </span>
                      ))}
                    </button>
                    <AssigneePicker open={close.open} onClose={close.fn} anchor={anchor} selected={task.assignee_ids} onToggle={(id) => toggleAssignee(task.id, id)} />
                  </>
                )}
              />
            </Row>

            <Row label="Priority">
              <PickerTrigger
                render={(open, anchor, close) => (
                  <>
                    <button ref={anchor} onClick={open} className="-mx-1.5 flex h-8 items-center gap-2 rounded-md px-1.5 hover:bg-card-hover">
                      <PriorityIcon priority={task.priority} />
                      {priorityName(task.priority)}
                    </button>
                    <PriorityPicker open={close.open} onClose={close.fn} anchor={anchor} value={task.priority} onChange={(priority: Priority) => updateTask(task.id, { priority })} />
                  </>
                )}
              />
            </Row>

            <Row label="Labels">
              <PickerTrigger
                render={(open, anchor, close) => (
                  <>
                    <div className="-mx-1.5 flex min-h-8 flex-wrap items-center gap-1 px-1.5 py-1">
                      {taskLabels.map((l) => (
                        <LabelChip key={l!.id} label={l!} onRemove={() => toggleLabel(task.id, l!.id)} />
                      ))}
                      <button
                        ref={anchor}
                        onClick={open}
                        className="inline-flex h-5 items-center gap-1 rounded-[4px] px-1.5 text-[12px] text-faint hover:bg-card-hover hover:text-text"
                      >
                        <Plus className="size-3" />
                        {taskLabels.length ? 'Add' : 'Add label'}
                      </button>
                    </div>
                    <LabelPicker open={close.open} onClose={close.fn} anchor={anchor} selected={task.label_ids} onToggle={(id) => toggleLabel(task.id, id)} />
                  </>
                )}
              />
            </Row>

            <Row label="Match">
              <PickerTrigger
                render={(open, anchor, close) => {
                  const current = matches.find((m) => m.id === task.match_id)
                  return (
                    <>
                      <button ref={anchor} onClick={open} className="-mx-1.5 flex h-8 items-center gap-2 rounded-md px-1.5 hover:bg-card-hover">
                        {current ? (
                          <>
                            {fixtureName(current)} <span className="text-faint">· {formatKickoff(current.kickoff)}</span>
                          </>
                        ) : (
                          <span className="text-faint">{matches.length ? 'Not linked' : 'No fixtures yet'}</span>
                        )}
                      </button>
                      <Popover open={close.open} onClose={close.fn} anchor={anchor} width={280}>
                        <MenuLabel>Link to a match</MenuLabel>
                        <MenuItem
                          onSelect={() => {
                            updateTask(task.id, { match_id: null })
                            close.fn()
                          }}
                        >
                          <span className={!task.match_id ? 'font-semibold' : 'text-muted'}>No match</span>
                        </MenuItem>
                        {upcomingMatches(matches).map((m) => (
                          <MenuItem
                            key={m.id}
                            onSelect={() => {
                              updateTask(task.id, { match_id: m.id })
                              close.fn()
                            }}
                          >
                            <span className={task.match_id === m.id ? 'font-semibold' : ''}>{fixtureName(m)}</span>
                            <span className="text-faint"> · {formatKickoff(m.kickoff)}</span>
                          </MenuItem>
                        ))}
                        {matches.length === 0 && <p className="px-2 py-2 text-[12.5px] text-faint">Add fixtures from the match bar first.</p>}
                      </Popover>
                    </>
                  )
                }}
              />
            </Row>

            <Row label="Due date">
              <div className="flex h-8 items-center gap-2">
                <label className="relative -mx-1.5 flex h-8 cursor-pointer items-center gap-2 rounded-md px-1.5 hover:bg-card-hover">
                  <CalendarDays className="size-4 text-muted" />
                  <span className={task.due_date ? 'text-text' : 'text-faint'}>
                    {task.due_date ? parseISODate(task.due_date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : 'None'}
                  </span>
                  <input
                    type="date"
                    aria-label="Due date"
                    value={task.due_date ?? ''}
                    onChange={(e) => updateTask(task.id, { due_date: e.target.value || null })}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
                <DueBadge task={task} />
                {task.due_date && (
                  <button className="text-[12px] text-faint hover:text-text" onClick={() => updateTask(task.id, { due_date: null })}>
                    Clear
                  </button>
                )}
              </div>
            </Row>

            <Row label="Updated">
              <span className="flex h-8 items-center text-muted" title={fullDate(task.updated_at)}>
                {timeAgo(task.updated_at)}
              </span>
            </Row>
          </dl>

          <section className="mt-6">
            <h3 className="mb-2 text-[13px] font-semibold">Description</h3>
            <DescriptionEditor value={task.description ?? ''} onSave={(d) => updateTask(task.id, { description: d.trim() ? d : null })} />
          </section>
        </div>

        <section className="mt-4 border-t border-line px-6 pt-4 pb-8">
          <div className="mb-4 flex items-center gap-1" role="tablist">
            <TabButton active={tab === 'comments'} onClick={() => setTab('comments')} icon={<MessageSquare className="size-3.5" />}>
              Comments
            </TabButton>
            <TabButton active={tab === 'history'} onClick={() => setTab('history')} icon={<History className="size-3.5" />}>
              History
            </TabButton>
          </div>
          {tab === 'comments' ? <Comments taskId={task.id} /> : <ActivityTimeline taskId={task.id} />}
        </section>
      </div>
    </>
  )
}

/* ---------- small pieces ---------- */

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="py-1.5 text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  )
}

/** Keeps a popover's open state and anchor next to the thing that opens it. */
function PickerTrigger({
  render,
}: {
  render: (
    open: () => void,
    anchor: React.RefObject<HTMLButtonElement | null>,
    close: { open: boolean; fn: () => void },
  ) => ReactNode
}) {
  const [isOpen, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  return <>{render(() => setOpen((o) => !o), anchor, { open: isOpen, fn: () => setOpen(false) })}</>
}

function StatusButton({ status, onChange }: { status: Status; onChange: (s: Status) => void }) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        ref={anchor}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold transition-[filter] hover:brightness-110"
        style={{
          color: status === 'todo' ? 'var(--text)' : STATUS_DOT[status],
          background: `color-mix(in srgb, ${STATUS_DOT[status]} 20%, transparent)`,
        }}
      >
        {statusName(status)}
        <ChevronDown className="size-4" />
      </button>
      <StatusPicker open={open} onClose={() => setOpen(false)} anchor={anchor} value={status} onChange={onChange} />
    </>
  )
}

function TabButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors',
        active ? 'bg-card-hover text-text' : 'text-muted hover:text-text',
      )}
    >
      {icon}
      {children}
    </button>
  )
}

function TitleEditor({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => setDraft(value), [value])
  useEffect(() => {
    const el = ref.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
  }, [draft])

  const commit = () => {
    const t = draft.trim()
    if (!t) return setDraft(value)
    if (t !== value) onSave(t)
  }

  return (
    <textarea
      ref={ref}
      rows={1}
      value={draft}
      maxLength={200}
      aria-label="Task title"
      onChange={(e) => setDraft(e.target.value.replace(/\n/g, ''))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        }
        if (e.key === 'Escape') {
          e.stopPropagation()
          setDraft(value)
          e.currentTarget.blur()
        }
      }}
      className="-mx-2 w-[calc(100%+16px)] resize-none overflow-hidden rounded-md border border-transparent bg-transparent px-2 py-1 text-xl font-semibold leading-snug text-text outline-none hover:bg-card-hover focus:border-focus focus:bg-input"
    />
  )
}

function DescriptionEditor({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (!editing) setDraft(value)
  }, [value, editing])

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className="-mx-2 block w-[calc(100%+16px)] whitespace-pre-wrap rounded-md px-2 py-1.5 text-left text-[14px] leading-relaxed hover:bg-card-hover"
      >
        {value ? <span className="text-text">{value}</span> : <span className="text-faint">Add a description…</span>}
      </button>
    )
  }
  return (
    <div>
      <textarea
        autoFocus
        rows={5}
        value={draft}
        maxLength={5000}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setDraft(value)
            setEditing(false)
          }
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            onSave(draft)
            setEditing(false)
          }
        }}
        placeholder="Add more detail, links, acceptance criteria…"
        className="w-full resize-y rounded-md border border-focus bg-input px-2.5 py-2 text-[14px] leading-relaxed text-text outline-none ring-1 ring-focus placeholder:text-faint"
      />
      <div className="mt-2 flex gap-2">
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            if (draft !== value) onSave(draft)
            setEditing(false)
          }}
        >
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setDraft(value)
            setEditing(false)
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  )
}

/* ---------- comments ---------- */

function Comments({ taskId }: { taskId: string }) {
  const toast = useToast()
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  const load = () => {
    setFailed(null)
    api.fetchComments(taskId).then(setComments, (e) => setFailed(errorMessage(e)))
  }
  useEffect(load, [taskId]) // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    try {
      const c = await api.addComment(taskId, body)
      setComments((all) => [...(all ?? []), c])
      setDraft('')
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
    } catch (e) {
      toast.error(`Couldn't post comment: ${errorMessage(e)}`)
    } finally {
      setSending(false)
    }
  }

  const remove = async (id: string) => {
    const before = comments
    setComments((all) => all?.filter((c) => c.id !== id) ?? null)
    try {
      await api.deleteComment(id)
    } catch (e) {
      setComments(before)
      toast.error(`Couldn't delete comment: ${errorMessage(e)}`)
    }
  }

  return (
    <div>
      {failed && <InlineError message={failed} onRetry={load} />}
      {!failed && comments === null && <ListSkeleton rows={2} />}
      {comments && comments.length === 0 && <p className="mb-4 text-[13px] text-faint">No comments yet. Start the conversation below.</p>}

      <ol className="mb-4 space-y-4">
        {comments?.map((c) => (
          <li key={c.id} className="group flex gap-3">
            <GuestAvatar size={28} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-[13px] font-semibold">You</span>
                <time className="text-[12px] text-faint" dateTime={c.created_at} title={fullDate(c.created_at)}>
                  {timeAgo(c.created_at)}
                </time>
                <button
                  onClick={() => remove(c.id)}
                  className="ml-auto text-[12px] text-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100 focus:opacity-100"
                >
                  Delete
                </button>
              </div>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-text">{c.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div ref={endRef} />

      <div className="flex gap-3">
        <GuestAvatar size={28} />
        <div className="flex-1">
          <textarea
            rows={2}
            value={draft}
            maxLength={2000}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send()
            }}
            placeholder="Add a comment…"
            aria-label="Add a comment"
            className="w-full resize-y rounded-md border border-line bg-input px-2.5 py-2 text-[14px] text-text outline-none transition-colors placeholder:text-faint hover:border-line-strong focus:border-focus focus:ring-1 focus:ring-focus"
          />
          {draft.trim() && (
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" variant="primary" onClick={send} loading={sending}>
                Comment
              </Button>
              <span className="text-[12px] text-faint">or press ⌘/Ctrl + Enter</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------- activity ---------- */

export function describeActivity(a: Activity): ReactNode {
  const m = a.meta ?? {}
  const strong = (s: ReactNode) => <span className="font-medium text-text">{s}</span>
  switch (a.action) {
    case 'created':
      return <>created this task in {strong(statusName((m.status ?? 'todo') as Status))}</>
    case 'status':
      return (
        <>
          moved from {strong(statusName(m.from as Status))} <ArrowRight className="inline size-3.5 align-[-2px] text-faint" />{' '}
          {strong(statusName(m.to as Status))}
        </>
      )
    case 'title':
      return <>renamed it to {strong(`“${m.to}”`)}</>
    case 'priority':
      return (
        <>
          changed priority from {strong(priorityName(m.from as Priority))} to {strong(priorityName(m.to as Priority))}
        </>
      )
    case 'due_date':
      return m.to ? <>set the due date to {strong(formatDue(m.to))}</> : <>removed the due date</>
    case 'description':
      return <>updated the description</>
    case 'match':
      return m.name ? <>linked it to the match vs {strong(m.name)}</> : <>unlinked it from its match</>
    case 'assigned':
      return <>assigned {strong(m.name)}</>
    case 'unassigned':
      return <>unassigned {strong(m.name)}</>
    case 'labeled':
      return <>added the label {strong(m.name)}</>
    case 'unlabeled':
      return <>removed the label {strong(m.name)}</>
    default:
      return <>updated this task</>
  }
}

function ActivityTimeline({ taskId }: { taskId: string }) {
  const { activityVersion } = useBoard()
  const [items, setItems] = useState<Activity[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  const load = () => {
    setFailed(null)
    api.fetchActivity(taskId).then(setItems, (e) => setFailed(errorMessage(e)))
  }
  // Refetch after every write so moves show up right away.
  useEffect(load, [taskId, activityVersion]) // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return <InlineError message={failed} onRetry={load} />
  if (!items) return <ListSkeleton rows={3} />
  if (items.length === 0) return <p className="text-[13px] text-faint">No history yet.</p>

  return (
    <ol className="relative ml-[13px] border-l border-line">
      {items.map((a) => (
        <li key={a.id} className="relative pb-4 pl-5 last:pb-0">
          <span className="absolute top-1.5 -left-[5px] size-[9px] rounded-full border-2 border-raised bg-line-strong" />
          <p className="text-[13px] leading-relaxed text-muted">
            <span className="font-medium text-text">You</span> {describeActivity(a)}
            <span className="text-faint"> · </span>
            <time className="text-faint" dateTime={a.created_at} title={fullDate(a.created_at)}>
              {timeAgo(a.created_at)}
            </time>
          </p>
        </li>
      ))}
    </ol>
  )
}

/* ---------- shared states ---------- */

function ListSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-3" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex animate-shimmer gap-3">
          <span className="size-7 rounded-full bg-card-hover" />
          <span className="flex-1 space-y-1.5">
            <span className="block h-3 w-28 rounded bg-card-hover" />
            <span className="block h-3 w-3/4 rounded bg-card-hover" />
          </span>
        </div>
      ))}
    </div>
  )
}

function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mb-4 flex items-center gap-3 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-[13px]">
      <span className="flex-1 text-text">Couldn’t load: {message}</span>
      <button className="font-medium text-primary-text hover:underline" onClick={onRetry}>
        Retry
      </button>
    </div>
  )
}

