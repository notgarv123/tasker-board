import {
  closestCenter,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, CircleCheck, Ellipsis, Maximize2, Plus, SearchX, Trash2 } from 'lucide-react'
import { memo, useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { PRIORITIES, STATUSES, statusName, type Label, type Match, type Member, type Priority, type Status, type Task } from '../lib/types'
import { byPosition, cx, positionBetween } from '../lib/utils'
import { useBoard, type MoveTarget } from '../state/board'
import { EMPTY_FILTERS, matchesFilters, useUi } from '../state/ui'
import { TaskCard } from './TaskCard'
import { Avatar, Button, MenuItem, MenuLabel, Popover, PriorityIcon, STATUS_DOT } from './ui'

/*
  Drag and drop model
  -------------------
  The board is a grid of "cells": one per (lane, status). With no grouping
  there is a single lane called "all". A cell id looks like "lane::status"
  and a card id looks like "lane::taskId", so the same task can sit in two
  lanes (a task with two assignees) without id clashes.

  While dragging we keep a local copy of the cells and move ids between them
  (onDragOver). On drop we turn the final spot into a status, a position
  between the two neighbours, and, for grouped boards, a lane change.
*/

const SEP = '::'
const cellId = (lane: string, status: Status) => `${lane}${SEP}${status}`
const itemId = (lane: string, taskId: string) => `${lane}${SEP}${taskId}`
const splitId = (id: UniqueIdentifier) => {
  const [lane, rest] = String(id).split(SEP)
  return { lane, rest }
}

interface Lane {
  key: string
  title: string
  member?: Member
  priority?: Priority
  tasks: Task[]
}

type Cells = Record<string, string[]>

export function Board() {
  const { tasks, members, labels, matches, moveTask } = useBoard()
  const { filters, setFilters, groupBy, openTask } = useUi()

  const visible = useMemo(() => tasks.filter((t) => matchesFilters(t, filters)), [tasks, filters])

  const lanes = useMemo<Lane[]>(() => {
    const sorted = [...visible].sort(byPosition)
    if (groupBy === 'priority') {
      return PRIORITIES.map((p) => ({ key: p.id, title: p.name, priority: p.id, tasks: sorted.filter((t) => t.priority === p.id) }))
    }
    if (groupBy === 'assignee') {
      const memberLanes = members.map((m) => ({
        key: m.id,
        title: m.name,
        member: m,
        tasks: sorted.filter((t) => t.assignee_ids.includes(m.id)),
      }))
      return [...memberLanes, { key: 'unassigned', title: 'Unassigned', tasks: sorted.filter((t) => t.assignee_ids.length === 0) }]
    }
    return [{ key: 'all', title: 'All', tasks: sorted }]
  }, [visible, groupBy, members])

  const baseCells = useMemo<Cells>(() => {
    const cells: Cells = {}
    for (const lane of lanes) {
      for (const s of STATUSES) {
        cells[cellId(lane.key, s.id)] = lane.tasks.filter((t) => t.status === s.id).map((t) => itemId(lane.key, t.id))
      }
    }
    return cells
  }, [lanes])

  const [dragCells, setDragCells] = useState<Cells | null>(null)
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null)
  const cells = dragCells ?? baseCells
  const cellsRef = useRef(cells)
  cellsRef.current = cells
  const lastOver = useRef<UniqueIdentifier | null>(null)

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks])
  const activeTask = activeId ? taskById.get(splitId(activeId).rest) : undefined

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  const findCell = (id: UniqueIdentifier): string | undefined => {
    const key = String(id)
    if (key in cellsRef.current) return key
    return Object.keys(cellsRef.current).find((c) => cellsRef.current[c].includes(key))
  }

  // Pointer first (feels right for big columns), then snap to the closest card in that cell.
  const collision: CollisionDetection = useCallback((args) => {
    const pointerHits = pointerWithin(args)
    const hits = pointerHits.length > 0 ? pointerHits : rectIntersection(args)
    let overId = getFirstCollision(hits, 'id')
    if (overId != null) {
      const inCell = cellsRef.current[String(overId)]
      if (inCell && inCell.length > 0) {
        const closest = closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter((c) => inCell.includes(String(c.id))),
        })
        overId = closest[0]?.id ?? overId
      }
      lastOver.current = overId
      return [{ id: overId }]
    }
    return lastOver.current ? [{ id: lastOver.current }] : []
  }, [])

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(active.id)
    setDragCells(baseCells)
  }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return
    const from = findCell(active.id)
    const to = findCell(over.id)
    if (!from || !to || from === to) return

    setDragCells((prev) => {
      const cur = prev ?? baseCells
      const fromItems = cur[from].filter((i) => i !== String(active.id))
      const toItems = [...cur[to]]
      const overIndex = toItems.indexOf(String(over.id))
      let insertAt = toItems.length
      if (overIndex >= 0) {
        const activeRect = active.rect.current.translated
        const below = activeRect && activeRect.top > over.rect.top + over.rect.height / 2
        insertAt = overIndex + (below ? 1 : 0)
      }
      // The card keeps its id while it travels; the lane prefix is fixed up on drop.
      toItems.splice(insertAt, 0, String(active.id))
      return { ...cur, [from]: fromItems, [to]: toItems }
    })
  }

  const finish = () => {
    setActiveId(null)
    setDragCells(null)
    lastOver.current = null
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const fromLane = splitId(active.id).lane
    const taskId = splitId(active.id).rest
    const task = taskById.get(taskId)
    const cell = over ? findCell(over.id) : undefined
    if (!task || !over || !cell) return finish()

    let list = cellsRef.current[cell]
    const oldIndex = list.indexOf(String(active.id))
    const overIndex = list.indexOf(String(over.id))
    if (oldIndex >= 0 && overIndex >= 0 && oldIndex !== overIndex) list = arrayMove(list, oldIndex, overIndex)
    const index = list.indexOf(String(active.id))

    const neighbour = (i: number) => {
      const id = list[i]
      return id ? taskById.get(splitId(id).rest)?.position : undefined
    }
    const before = neighbour(index - 1)
    const after = neighbour(index + 1)
    const { lane: toLane, rest: status } = splitId(cell)

    const sameSpot =
      status === task.status &&
      toLane === fromLane &&
      (before === undefined || before < task.position) &&
      (after === undefined || after > task.position)

    if (!sameSpot) {
      const target: MoveTarget = { status: status as Status, position: positionBetween(before, after) }
      if (toLane !== fromLane) {
        if (groupBy === 'priority') target.priority = toLane as Priority
        if (groupBy === 'assignee') {
          if (fromLane !== 'unassigned') target.removeAssignee = fromLane
          if (toLane !== 'unassigned') target.addAssignee = toLane
        }
      }
      moveTask(task.id, target)
    }
    finish()
  }

  const hasTasks = tasks.length > 0
  const nothingMatches = hasTasks && visible.length === 0

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={finish}
      accessibility={{
        announcements: {
          onDragStart: () => `Picked up ${activeTask?.title ?? 'task'}.`,
          onDragOver: ({ over }) => (over ? `Over ${statusName(splitId(over.id).rest as Status) ?? 'a column'}.` : 'Not over a column.'),
          onDragEnd: ({ over }) => (over ? 'Dropped.' : 'Dropped back where it was.'),
          onDragCancel: () => 'Move cancelled.',
        },
      }}
    >
      {nothingMatches && (
        <div className="glass mx-4 mb-3 flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm sm:mx-6">
          <SearchX className="size-4 shrink-0 text-muted" />
          <span className="text-muted">No tasks match these filters.</span>
          <button className="ml-auto font-medium text-primary-text hover:underline" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear filters
          </button>
        </div>
      )}

      <div className="flex-1 overflow-auto px-4 pb-6 sm:px-6 [scroll-snap-type:x_mandatory] md:[scroll-snap-type:none]">
        <div className="flex w-full min-w-fit flex-col gap-3">
          {groupBy === 'none' ? (
            <CellRow lane={lanes[0]} cells={cells} activeId={activeId} taskById={taskById} members={members} labels={labels} matches={matches} onOpen={openTask} tall />
          ) : (
            lanes.map((lane) => (
              <Swimlane key={lane.key} lane={lane} count={lane.tasks.length}>
                <CellRow lane={lane} cells={cells} activeId={activeId} taskById={taskById} members={members} labels={labels} matches={matches} onOpen={openTask} />
              </Swimlane>
            ))
          )}
          {groupBy === 'assignee' && members.length === 0 && (
            <p className="max-w-md text-sm text-muted">
              Add team members to get one lane per person. Dragging a card into someone’s lane assigns it to them.
            </p>
          )}
        </div>
      </div>

      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }}>
        {activeTask ? (
          <div className="w-[272px]">
            <TaskCard task={activeTask} members={members} labels={labels} matches={matches} overlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

/* ---------- swimlane ---------- */

function Swimlane({ lane, count, children }: { lane: Lane; count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <section className="rounded-3xl border border-line bg-column/40 p-1.5">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="sticky left-0 flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] font-semibold text-text hover:bg-card-hover"
      >
        <ChevronDown className={cx('size-4 text-muted transition-transform', !open && '-rotate-90')} />
        {lane.member && <Avatar member={lane.member} size={20} />}
        {lane.priority && <PriorityIcon priority={lane.priority} />}
        {!lane.member && !lane.priority && (
          <span className="inline-flex size-5 items-center justify-center rounded-full border border-dashed border-line-strong" />
        )}
        <span>{lane.title}</span>
        <span className="font-normal text-muted">{count}</span>
      </button>
      {open && <div className="mt-1.5">{children}</div>}
    </section>
  )
}

/* ---------- one row of 4 columns ---------- */

interface RowProps {
  lane: Lane
  cells: Cells
  activeId: UniqueIdentifier | null
  taskById: Map<string, Task>
  members: Member[]
  labels: Label[]
  matches: Match[]
  onOpen: (id: string) => void
  tall?: boolean
}

function CellRow({ lane, cells, activeId, taskById, members, labels, matches, onOpen, tall }: RowProps) {
  return (
    <div className="grid grid-cols-[repeat(4,min(85vw,300px))] gap-3 md:grid-cols-[repeat(4,minmax(260px,1fr))]">
      {STATUSES.map((s) => {
        const id = cellId(lane.key, s.id)
        return (
          <Column
            key={id}
            id={id}
            lane={lane}
            status={s.id}
            items={cells[id] ?? []}
            activeId={activeId}
            taskById={taskById}
            members={members}
            labels={labels}
            matches={matches}
            onOpen={onOpen}
            tall={tall}
          />
        )
      })}
    </div>
  )
}

interface ColumnProps extends Omit<RowProps, 'cells'> {
  id: string
  status: Status
  items: string[]
}

function Column({ id, lane, status, items, activeId, taskById, members, labels, matches, onOpen, tall }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id })
  const draggingHere = isOver || (activeId != null && items.includes(String(activeId)) && splitId(activeId).lane !== lane.key)
  const [adding, setAdding] = useState(false)

  return (
    <div
      className={cx(
        'glass flex snap-start flex-col rounded-2xl border border-line bg-column transition-colors',
        tall && 'min-h-[calc(100dvh-290px)]',
        draggingHere && 'bg-column-over',
      )}
    >
      <header className="flex items-center gap-2 px-3.5 pt-3 pb-2">
        <span className="size-2 rounded-full" style={{ background: STATUS_DOT[status] }} />
        <h3 className="text-[13px] font-semibold text-text">{statusName(status)}</h3>
        <span className="text-[13px] text-muted">{items.length}</span>
        {status === 'done' && items.length > 0 && <CircleCheck className="ml-auto size-4 text-success" />}
      </header>

      <SortableContext id={id} items={items} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="flex flex-1 flex-col gap-2 px-2 pb-2">
          {items.map((iid) => {
            const task = taskById.get(splitId(iid).rest)
            if (!task) return null
            return <SortableCard key={iid} id={iid} task={task} members={members} labels={labels} matches={matches} onOpen={onOpen} />
          })}

          {items.length === 0 && !adding && <EmptyCell status={status} active={activeId != null} />}

          {adding ? (
            <QuickAdd lane={lane} status={status} onDone={() => setAdding(false)} />
          ) : (
            <button
              onClick={() => setAdding(true)}
              className={cx(
                'mt-auto flex h-9 items-center justify-center gap-1.5 rounded-full border border-dashed border-transparent text-[13px] text-muted transition-colors hover:border-line-strong hover:bg-card/40 hover:text-text',
                activeId != null && 'invisible',
              )}
            >
              <Plus className="size-4" />
              <span>Create</span>
            </button>
          )}
        </div>
      </SortableContext>
    </div>
  )
}

const EMPTY_COPY: Record<Status, string> = {
  todo: 'Nothing queued up',
  in_progress: 'Nothing in progress',
  in_review: 'Nothing waiting on review',
  done: 'Finished work lands here',
}

function EmptyCell({ status, active }: { status: Status; active: boolean }) {
  return (
    <div
      className={cx(
        'flex flex-col items-center justify-center rounded-xl border border-dashed py-6 text-center text-[12.5px] transition-colors',
        active ? 'border-primary/60 text-text' : 'border-line text-faint',
      )}
    >
      {active ? 'Drop here' : EMPTY_COPY[status]}
    </div>
  )
}

/* ---------- sortable card ---------- */

const SortableCard = memo(function SortableCard({
  id,
  task,
  members,
  labels,
  matches,
  onOpen,
}: {
  id: string
  task: Task
  members: Member[]
  labels: Label[]
  matches: Match[]
  onOpen: (id: string) => void
}) {
  const pending = task.id.startsWith('temp-')
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, disabled: pending })

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    listeners?.onKeyDown?.(e)
    if (e.key === 'Enter' && !isDragging && !pending) onOpen(task.id)
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onKeyDown={onKeyDown}
      onClick={() => !pending && onOpen(task.id)}
      aria-roledescription="Draggable task"
      aria-label={`${task.title}. Press Enter to open, Space to move.`}
      className={cx('touch-manipulation rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus', pending ? 'cursor-progress' : 'cursor-grab')}
    >
      <TaskCard
        task={task}
        members={members}
        labels={labels}
        matches={matches}
        dragging={isDragging}
        menu={pending ? null : <CardMenu task={task} onOpen={onOpen} />}
      />
    </div>
  )
})

/* ---------- card ⋯ menu: open, move, delete ---------- */

function CardMenu({ task, onOpen }: { task: Task; onOpen: (id: string) => void }) {
  const { moveToStatus, deleteTask } = useBoard()
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  // Keep clicks and key presses on the menu from starting a drag or opening the card.
  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  return (
    <div className="absolute top-2 right-2" onPointerDown={stop} onClick={stop} onKeyDown={stop}>
      <button
        ref={anchor}
        aria-label={`Actions for ${task.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'flex size-7 items-center justify-center rounded-full text-muted transition-opacity hover:bg-line hover:text-text focus-visible:opacity-100',
          open ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100',
        )}
      >
        <Ellipsis className="size-4" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} width={200} align="end">
        <MenuItem
          icon={<Maximize2 className="size-3.5 text-muted" />}
          onSelect={() => {
            setOpen(false)
            onOpen(task.id)
          }}
        >
          Open
        </MenuItem>
        <MenuLabel>Move to</MenuLabel>
        {STATUSES.filter((s) => s.id !== task.status).map((s) => (
          <MenuItem
            key={s.id}
            icon={<span className="size-2.5 rounded-full" style={{ background: STATUS_DOT[s.id] }} />}
            onSelect={() => {
              setOpen(false)
              moveToStatus(task.id, s.id)
            }}
          >
            {s.name}
          </MenuItem>
        ))}
        <div className="my-1 border-t border-line" />
        <MenuItem
          danger
          icon={<Trash2 className="size-3.5" />}
          onSelect={() => {
            setOpen(false)
            deleteTask(task.id)
          }}
        >
          Delete
        </MenuItem>
      </Popover>
    </div>
  )
}

/* ---------- inline quick add ---------- */

function QuickAdd({ lane, status, onDone }: { lane: Lane; status: Status; onDone: () => void }) {
  const { createTask } = useBoard()
  const [title, setTitle] = useState('')

  const submit = async () => {
    const t = title.trim()
    if (!t) return onDone()
    setTitle('')
    await createTask({
      title: t,
      status,
      priority: lane.priority ?? 'normal',
      assignee_ids: lane.member ? [lane.member.id] : [],
    })
  }

  return (
    <div className="rounded-xl bg-card p-2 shadow-card ring-1 ring-focus">
      <textarea
        autoFocus
        rows={2}
        value={title}
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
          }
          if (e.key === 'Escape') onDone()
        }}
        onBlur={() => !title.trim() && onDone()}
        placeholder="What needs to be done?"
        className="w-full resize-none bg-transparent px-1 text-[14px] text-text outline-none placeholder:text-faint"
      />
      <div className="flex items-center justify-between pt-1">
        <span className="text-[11.5px] text-faint">Enter to add · Esc to close</span>
        <Button size="sm" variant="primary" onMouseDown={(e) => e.preventDefault()} onClick={submit}>
          Add
        </Button>
      </div>
    </div>
  )
}
