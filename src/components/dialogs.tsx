import { Pencil, Plus, Tag, Trash2, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { PRIORITIES, STATUSES, type Label, type Member, type Priority, type Status } from '../lib/types'
import { fixtureName, formatKickoff, upcomingMatches } from '../lib/match'
import { cx, SWATCHES } from '../lib/utils'
import { useBoard } from '../state/board'
import { useUi } from '../state/ui'
import { AssigneePicker, LabelPicker } from './pickers'
import { Avatar, AvatarStack, Button, Field, IconButton, inputClass, LabelChip, Modal, PriorityIcon, SwatchPicker } from './ui'

/* ---------- create task ---------- */

export function CreateTaskModal() {
  const { createIn, closeCreate } = useUi()
  const { createTask, members, labels, matches } = useBoard()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<Status>('todo')
  const [priority, setPriority] = useState<Priority>('normal')
  const [due, setDue] = useState('')
  const [matchId, setMatchId] = useState('')
  const [assigneeIds, setAssigneeIds] = useState<string[]>([])
  const [labelIds, setLabelIds] = useState<string[]>([])
  const [another, setAnother] = useState(false)
  const [touched, setTouched] = useState(false)
  const [pickAssignee, setPickAssignee] = useState(false)
  const [pickLabel, setPickLabel] = useState(false)
  const assigneeAnchor = useRef<HTMLButtonElement>(null)
  const labelAnchor = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (createIn) {
      setStatus(createIn)
      setTitle('')
      setDescription('')
      setPriority('normal')
      setDue('')
      setMatchId('')
      setAssigneeIds([])
      setLabelIds([])
      setTouched(false)
    }
  }, [createIn])

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const titleError = touched && !title.trim() ? 'Give the task a title' : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!title.trim()) return titleRef.current?.focus()
    const input = {
      title,
      description: description || null,
      status,
      priority,
      due_date: due || null,
      match_id: matchId || null,
      assignee_ids: assigneeIds,
      label_ids: labelIds,
    }
    if (another) {
      setTitle('')
      setDescription('')
      setTouched(false)
      titleRef.current?.focus()
      createTask(input)
    } else {
      closeCreate()
      createTask(input)
    }
  }

  const chosenMembers = assigneeIds.map((id) => members.find((m) => m.id === id)).filter(Boolean) as Member[]
  const chosenLabels = labelIds.map((id) => labels.find((l) => l.id === id)).filter(Boolean) as Label[]

  return (
    <Modal
      open={createIn !== null}
      onClose={closeCreate}
      title="Create task"
      width={560}
      footer={
        <div className="flex w-full items-center gap-3">
          <label className="mr-auto flex cursor-pointer items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" checked={another} onChange={(e) => setAnother(e.target.checked)} className="accent-[var(--primary)]" />
            Create another
          </label>
          <Button variant="ghost" onClick={closeCreate}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="create-task">
            Create
          </Button>
        </div>
      }
    >
      <form id="create-task" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Title">
          <input
            ref={titleRef}
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title && setTouched(true)}
            placeholder="e.g. Fix the login redirect on Safari"
            aria-invalid={Boolean(titleError)}
            className={cx(inputClass, titleError && 'border-danger focus:border-danger focus:ring-danger')}
          />
          {titleError && <span className="mt-1 block text-[12px] text-danger">{titleError}</span>}
        </Field>

        <Field label="Description">
          <textarea
            rows={3}
            value={description}
            maxLength={5000}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional"
            className={cx(inputClass, 'resize-y')}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className={inputClass}>
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Due date">
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputClass} />
          </Field>
        </div>

        {matches.length > 0 && (
          <Field label="Match">
            <select value={matchId} onChange={(e) => setMatchId(e.target.value)} className={inputClass}>
              <option value="">Not linked to a match</option>
              {upcomingMatches(matches).map((m) => (
                <option key={m.id} value={m.id}>
                  {fixtureName(m)} · {formatKickoff(m.kickoff)}
                </option>
              ))}
            </select>
          </Field>
        )}

        <div>
          <span className="mb-1.5 block text-[12px] font-semibold text-muted">Priority</span>
          <div role="radiogroup" aria-label="Priority" className="inline-flex rounded-md border border-line p-0.5">
            {PRIORITIES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={priority === p.id}
                onClick={() => setPriority(p.id)}
                className={cx(
                  'inline-flex h-7 items-center gap-1.5 rounded px-3 text-[13px] transition-colors',
                  priority === p.id ? 'bg-card-hover font-medium text-text' : 'text-muted hover:text-text',
                )}
              >
                <PriorityIcon priority={p.id} />
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-[12px] font-semibold text-muted">Assignees</span>
            <button type="button" ref={assigneeAnchor} onClick={() => setPickAssignee((o) => !o)} className={cx(inputClass, 'flex h-9 items-center gap-2 text-left')}>
              {chosenMembers.length ? (
                <>
                  <AvatarStack members={chosenMembers} size={20} />
                  <span className="truncate">{chosenMembers.map((m) => m.name).join(', ')}</span>
                </>
              ) : (
                <>
                  <UserRound className="size-4 text-faint" />
                  <span className="text-faint">Unassigned</span>
                </>
              )}
            </button>
            <AssigneePicker
              open={pickAssignee}
              onClose={() => setPickAssignee(false)}
              anchor={assigneeAnchor}
              selected={assigneeIds}
              onToggle={(id) => setAssigneeIds((l) => toggle(l, id))}
            />
          </div>
          <div>
            <span className="mb-1.5 block text-[12px] font-semibold text-muted">Labels</span>
            <button type="button" ref={labelAnchor} onClick={() => setPickLabel((o) => !o)} className={cx(inputClass, 'flex min-h-9 flex-wrap items-center gap-1 text-left')}>
              {chosenLabels.length ? (
                chosenLabels.map((l) => <LabelChip key={l.id} label={l} />)
              ) : (
                <>
                  <Tag className="size-4 text-faint" />
                  <span className="text-faint">None</span>
                </>
              )}
            </button>
            <LabelPicker
              open={pickLabel}
              onClose={() => setPickLabel(false)}
              anchor={labelAnchor}
              selected={labelIds}
              onToggle={(id) => setLabelIds((l) => toggle(l, id))}
            />
          </div>
        </div>
      </form>
    </Modal>
  )
}

/* ---------- team members ---------- */

export function TeamDialog() {
  const { dialog, setDialog } = useUi()
  const { members, tasks, createMember, updateMember, deleteMember } = useBoard()
  const [name, setName] = useState('')
  const [color, setColor] = useState(SWATCHES[0])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (dialog === 'team') setColor(SWATCHES[members.length % SWATCHES.length])
  }, [dialog, members.length])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    const m = await createMember(name, color)
    setSaving(false)
    if (m) setName('')
  }

  return (
    <Modal open={dialog === 'team'} onClose={() => setDialog(null)} title="Team members" width={480}>
      <p className="mb-4 text-[13px] text-muted">People you can assign tasks to. They only exist on your board.</p>
      <form onSubmit={add} className="mb-5 space-y-3 rounded-lg border border-line p-3">
        <div className="flex gap-2">
          <span className="pt-0.5">
            <Avatar member={{ name: name || '?', color }} size={30} />
          </span>
          <input
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            aria-label="Member name"
            className={inputClass}
          />
          <Button type="submit" variant="primary" loading={saving} disabled={!name.trim()}>
            <Plus className="size-4" />
            Add
          </Button>
        </div>
        <SwatchPicker value={color} onChange={setColor} />
      </form>

      {members.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-faint">No one on the team yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <EditableRow
              key={m.id}
              item={m}
              count={tasks.filter((t) => t.assignee_ids.includes(m.id)).length}
              countLabel="assigned"
              showName
              preview={(it) => <Avatar member={it} size={28} />}
              onSave={(patch) => updateMember(m.id, patch)}
              onDelete={() => deleteMember(m.id)}
            />
          ))}
        </ul>
      )}
    </Modal>
  )
}

/* ---------- labels ---------- */

export function LabelsDialog() {
  const { dialog, setDialog } = useUi()
  const { labels, tasks, createLabel, updateLabel, deleteLabel } = useBoard()
  const [name, setName] = useState('')
  const [color, setColor] = useState(SWATCHES[4])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const l = await createLabel(name, color)
    if (l) {
      setName('')
      setColor(SWATCHES[(labels.length + 5) % SWATCHES.length])
    }
  }

  return (
    <Modal open={dialog === 'labels'} onClose={() => setDialog(null)} title="Labels" width={480}>
      <p className="mb-4 text-[13px] text-muted">Tag tasks like Bug, Feature or Design, then filter the board by them.</p>
      <form onSubmit={add} className="mb-5 space-y-3 rounded-lg border border-line p-3">
        <div className="flex items-center gap-2">
          <input
            value={name}
            maxLength={30}
            onChange={(e) => setName(e.target.value)}
            placeholder="Label name"
            aria-label="Label name"
            className={inputClass}
          />
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            <Plus className="size-4" />
            Create
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <SwatchPicker value={color} onChange={setColor} />
          {name.trim() && <LabelChip label={{ id: 'preview', name: name.trim(), color, created_at: '' }} />}
        </div>
      </form>

      {labels.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-faint">No labels yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {labels.map((l) => (
            <EditableRow
              key={l.id}
              item={l}
              count={tasks.filter((t) => t.label_ids.includes(l.id)).length}
              countLabel="tagged"
              preview={(it) => <LabelChip label={{ ...l, ...it }} />}
              onSave={(patch) => updateLabel(l.id, patch)}
              onDelete={() => deleteLabel(l.id)}
            />
          ))}
        </ul>
      )}
    </Modal>
  )
}

function EditableRow({
  item,
  count,
  countLabel,
  preview,
  onSave,
  onDelete,
  showName,
}: {
  showName?: boolean
  item: { name: string; color: string }
  count: number
  countLabel: string
  preview: (it: { name: string; color: string }) => React.ReactNode
  onSave: (patch: { name: string; color: string }) => void
  onDelete: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [name, setName] = useState(item.name)
  const [color, setColor] = useState(item.color)

  if (editing) {
    return (
      <li className="space-y-3 py-3">
        <div className="flex items-center gap-2">
          {preview({ name: name || '?', color })}
          <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={inputClass} aria-label="Name" />
        </div>
        <SwatchPicker value={color} onChange={setColor} />
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={!name.trim()}
            onClick={() => {
              onSave({ name: name.trim(), color })
              setEditing(false)
            }}
          >
            Save
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      </li>
    )
  }

  return (
    <li className="flex items-center gap-3 py-2.5">
      {preview(item)}
      <span className="min-w-0 flex-1 truncate text-sm">{showName ? item.name : null}</span>
      <span className="shrink-0 text-[12px] text-faint">
        {count} {countLabel}
      </span>
      {confirm ? (
        <span className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
            Keep
          </Button>
          <Button size="sm" variant="danger" onClick={onDelete}>
            Remove
          </Button>
        </span>
      ) : (
        <span className="flex">
          <IconButton
            label="Edit"
            onClick={() => {
              setName(item.name)
              setColor(item.color)
              setEditing(true)
            }}
          >
            <Pencil className="size-3.5" />
          </IconButton>
          <IconButton label="Remove" onClick={() => setConfirm(true)} className="hover:text-danger">
            <Trash2 className="size-3.5" />
          </IconButton>
        </span>
      )}
    </li>
  )
}

/* ---------- new guest ---------- */

export function GuestDialog() {
  const { dialog, setDialog, openTask } = useUi()
  const { newGuest, userId } = useBoard()
  return (
    <Modal
      open={dialog === 'guest'}
      onClose={() => setDialog(null)}
      title="Start a new guest board?"
      width={440}
      footer={
        <>
          <Button variant="ghost" onClick={() => setDialog(null)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setDialog(null)
              openTask(null)
              newGuest()
            }}
          >
            Start fresh
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-[14px] leading-relaxed text-muted">
        <p>
          You’ll get a brand new anonymous account with an empty board. Your current board stays in the database, but this browser won’t be
          signed in to it anymore.
        </p>
        <p>This is the quickest way to check that guests can’t see each other’s tasks.</p>
        {userId && (
          <p className="text-[12px] text-faint">
            Current guest id: <code className="text-muted">{userId.slice(0, 8)}</code>
          </p>
        )}
      </div>
    </Modal>
  )
}
