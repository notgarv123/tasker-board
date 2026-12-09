import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as api from '../lib/api'
import { seedDemoSeason } from '../lib/demo'
import { statusName, type Label, type Match, type Member, type NewTask, type Player, type Priority, type Task, type TaskPatch } from '../lib/types'
import { byPosition, errorMessage, positionBetween, taskKey } from '../lib/utils'
import { useToast } from './toast'

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error'; message: string; anonymousDisabled?: boolean }

export type LiveState = 'connecting' | 'live' | 'offline'

export interface MoveTarget {
  status: Task['status']
  position: number
  priority?: Priority
  addAssignee?: string
  removeAssignee?: string
}

/** How long a deleted task can still be brought back before it's removed for real. */
export const UNDO_DELETE_MS = 6000

interface BoardApi {
  load: LoadState
  live: LiveState
  userId: string | null
  tasks: Task[]
  members: Member[]
  labels: Label[]
  matches: Match[]
  players: Player[]
  /** Bumped after every write that creates activity, so open panels refetch it. */
  activityVersion: number
  reload: () => void
  newGuest: () => Promise<void>
  loadDemo: () => Promise<void>
  createTask: (input: NewTask) => Promise<Task | null>
  updateTask: (id: string, patch: TaskPatch, opts?: { silent?: boolean }) => Promise<void>
  moveTask: (id: string, to: MoveTarget, opts?: { silent?: boolean }) => Promise<void>
  moveToStatus: (id: string, status: Task['status']) => Promise<void>
  deleteTask: (id: string) => void
  toggleAssignee: (taskId: string, memberId: string) => Promise<void>
  toggleLabel: (taskId: string, labelId: string) => Promise<void>
  createMember: (name: string, color: string) => Promise<Member | null>
  updateMember: (id: string, patch: Partial<Pick<Member, 'name' | 'color'>>) => Promise<void>
  deleteMember: (id: string) => Promise<void>
  createLabel: (name: string, color: string) => Promise<Label | null>
  updateLabel: (id: string, patch: Partial<Pick<Label, 'name' | 'color'>>) => Promise<void>
  deleteLabel: (id: string) => Promise<void>
  createMatch: (input: api.MatchInput) => Promise<Match | null>
  deleteMatch: (id: string) => Promise<void>
  createPlayer: (input: api.PlayerInput) => Promise<Player | null>
  updatePlayer: (id: string, patch: api.PlayerPatch) => Promise<void>
  deletePlayer: (id: string) => Promise<void>
}

const BoardContext = createContext<BoardApi | null>(null)

export function BoardProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [load, setLoad] = useState<LoadState>({ kind: 'loading' })
  const [live, setLive] = useState<LiveState>('connecting')
  const [userId, setUserId] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [labels, setLabels] = useState<Label[]>([])
  const [matches, setMatches] = useState<Match[]>([])
  const [players, setPlayers] = useState<Player[]>([])
  const [activityVersion, setActivityVersion] = useState(0)
  const bump = () => setActivityVersion((v) => v + 1)

  // Latest tasks for callbacks, without re-creating them on every change.
  const tasksRef = useRef(tasks)
  useLayoutEffect(() => {
    tasksRef.current = tasks
  }, [tasks])

  // Deletes wait a few seconds so they can be undone. Until then the task is
  // hidden locally, and a refetch must not bring it back.
  const pendingDeletes = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  // Writes in flight. Live-sync refetches wait for these so they can't undo an optimistic change.
  const writes = useRef(0)
  const track = async <T,>(p: Promise<T>) => {
    writes.current++
    try {
      return await p
    } finally {
      writes.current--
    }
  }

  const applyData = useCallback((data: Awaited<ReturnType<typeof api.fetchBoard>>) => {
    setTasks(data.tasks.filter((t) => !pendingDeletes.current.has(t.id)))
    setMembers(data.members)
    setLabels(data.labels)
    setMatches(data.matches)
    setPlayers(data.players)
  }, [])

  const loadAll = useCallback(
    async (fresh = false) => {
      setLoad({ kind: 'loading' })
      try {
        const uid = fresh ? await api.startNewGuest() : await api.ensureGuest()
        setUserId(uid)
        applyData(await api.fetchBoard())
        setLoad({ kind: 'ready' })
      } catch (err) {
        setLoad({
          kind: 'error',
          message: errorMessage(err),
          anonymousDisabled: err instanceof api.AnonymousDisabledError,
        })
      }
    },
    [applyData],
  )

  useEffect(() => {
    loadAll()
  }, [loadAll])

  /* ---------- live sync ---------- */

  const ready = load.kind === 'ready'
  useEffect(() => {
    if (!ready || !userId) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let cancelled = false

    const refetch = () => {
      clearTimeout(timer)
      timer = setTimeout(async () => {
        if (writes.current > 0) return refetch() // try again once our own writes land
        try {
          const data = await api.fetchBoard()
          if (!cancelled) {
            applyData(data)
            bump()
          }
        } catch {
          /* a missed refresh is fine; the next change will try again */
        }
      }, 400)
    }

    setLive('connecting')
    const unsubscribe = api.subscribeToBoard(userId, refetch, (ok) => setLive(ok ? 'live' : 'offline'))
    return () => {
      cancelled = true
      clearTimeout(timer)
      unsubscribe()
    }
  }, [ready, userId, applyData])

  /* ---------- tasks ---------- */

  const patchLocal = (id: string, fn: (t: Task) => Task) => setTasks((all) => all.map((t) => (t.id === id ? fn(t) : t)))
  const restore = (snapshot: Task) => setTasks((all) => all.map((t) => (t.id === snapshot.id ? snapshot : t)))

  const createTask = useCallback(
    async (input: NewTask) => {
      const inColumn = tasksRef.current.filter((t) => t.status === input.status).sort(byPosition)
      const position = positionBetween(inColumn.at(-1)?.position, undefined)
      const tempId = `temp-${crypto.randomUUID()}`
      const now = new Date().toISOString()
      const temp: Task = {
        id: tempId,
        number: 0,
        title: input.title.trim(),
        description: input.description ?? null,
        status: input.status,
        priority: input.priority,
        due_date: input.due_date ?? null,
        match_id: input.match_id ?? null,
        position,
        created_at: now,
        updated_at: now,
        assignee_ids: input.assignee_ids ?? [],
        label_ids: input.label_ids ?? [],
      }
      setTasks((all) => [...all, temp])
      try {
        const saved = await track(api.createTask(input, position))
        setTasks((all) => all.map((t) => (t.id === tempId ? saved : t)))
        bump()
        return saved
      } catch (err) {
        setTasks((all) => all.filter((t) => t.id !== tempId))
        toast.error(`Couldn't create task: ${errorMessage(err)}`)
        return null
      }
    },
    [toast],
  )

  const updateTask = useCallback(
    async (id: string, patch: TaskPatch, opts?: { silent?: boolean }) => {
      const before = tasksRef.current.find((t) => t.id === id)
      if (!before) return
      patchLocal(id, (t) => ({ ...t, ...patch }))
      try {
        await track(api.updateTask(id, patch))
        bump()
        if (!opts?.silent && patch.status && patch.status !== before.status) {
          const back: TaskPatch = { status: before.status, position: before.position }
          toast.success(`${taskKey(before.number)} moved to ${statusName(patch.status)}`, {
            label: 'Undo',
            run: () => updateTask(id, back, { silent: true }),
          })
        }
      } catch (err) {
        restore(before)
        toast.error(`Couldn't save change: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  const moveTask = useCallback(
    async (id: string, to: MoveTarget, opts?: { silent?: boolean }) => {
      const before = tasksRef.current.find((t) => t.id === id)
      if (!before) return
      const patch: TaskPatch = { status: to.status, position: to.position }
      if (to.priority) patch.priority = to.priority
      let assignees = before.assignee_ids
      if (to.removeAssignee) assignees = assignees.filter((a) => a !== to.removeAssignee)
      if (to.addAssignee && !assignees.includes(to.addAssignee)) assignees = [...assignees, to.addAssignee]

      patchLocal(id, (t) => ({ ...t, ...patch, assignee_ids: assignees }))
      try {
        await track(
          (async () => {
            await api.updateTask(id, patch)
            if (to.removeAssignee && to.removeAssignee !== to.addAssignee) await api.removeAssignees(id, [to.removeAssignee])
            if (to.addAssignee && !before.assignee_ids.includes(to.addAssignee)) await api.addAssignees(id, [to.addAssignee])
          })(),
        )
        bump()

        // Offer undo when the card changed column or lane (plain reordering is too minor to announce).
        const changed = to.status !== before.status || (to.priority && to.priority !== before.priority) || to.addAssignee || to.removeAssignee
        if (!opts?.silent && changed) {
          const back: MoveTarget = { status: before.status, position: before.position }
          if (to.priority && to.priority !== before.priority) back.priority = before.priority
          if (to.addAssignee && !before.assignee_ids.includes(to.addAssignee)) back.removeAssignee = to.addAssignee
          if (to.removeAssignee && before.assignee_ids.includes(to.removeAssignee)) back.addAssignee = to.removeAssignee
          toast.success(`${taskKey(before.number)} moved to ${statusName(to.status)}`, {
            label: 'Undo',
            run: () => moveTask(id, back, { silent: true }),
          })
        }
      } catch (err) {
        restore(before)
        toast.error(`Couldn't move task: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  /** Move to the bottom of another column (used by the card menu and the command menu). */
  const moveToStatus = useCallback(
    async (id: string, status: Task['status']) => {
      const column = tasksRef.current.filter((t) => t.status === status && t.id !== id).sort(byPosition)
      await moveTask(id, { status, position: positionBetween(column.at(-1)?.position, undefined) })
    },
    [moveTask],
  )

  const deleteTask = useCallback(
    (id: string) => {
      const before = tasksRef.current.find((t) => t.id === id)
      if (!before || pendingDeletes.current.has(id)) return
      setTasks((all) => all.filter((t) => t.id !== id))

      const timer = setTimeout(async () => {
        pendingDeletes.current.delete(id)
        try {
          await track(api.deleteTask(id))
        } catch (err) {
          setTasks((all) => [...all, before])
          toast.error(`Couldn't delete task: ${errorMessage(err)}`)
        }
      }, UNDO_DELETE_MS)
      pendingDeletes.current.set(id, timer)

      toast.success(
        `Deleted “${before.title}”`,
        {
          label: 'Undo',
          run: () => {
            const t = pendingDeletes.current.get(id)
            if (t === undefined) return
            clearTimeout(t)
            pendingDeletes.current.delete(id)
            setTasks((all) => [...all, before])
          },
        },
        UNDO_DELETE_MS,
      )
    },
    [toast],
  )

  // If the tab closes while a delete is waiting, send it now rather than lose it.
  useEffect(() => {
    const flush = () => {
      for (const [id, timer] of pendingDeletes.current) {
        clearTimeout(timer)
        api.deleteTask(id).catch(() => {})
      }
      pendingDeletes.current.clear()
    }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  const toggleAssignee = useCallback(
    async (taskId: string, memberId: string) => {
      const before = tasksRef.current.find((t) => t.id === taskId)
      if (!before) return
      const has = before.assignee_ids.includes(memberId)
      patchLocal(taskId, (t) => ({
        ...t,
        assignee_ids: has ? t.assignee_ids.filter((a) => a !== memberId) : [...t.assignee_ids, memberId],
      }))
      try {
        await track(has ? api.removeAssignees(taskId, [memberId]) : api.addAssignees(taskId, [memberId]))
        bump()
      } catch (err) {
        restore(before)
        toast.error(`Couldn't update assignees: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  const toggleLabel = useCallback(
    async (taskId: string, labelId: string) => {
      const before = tasksRef.current.find((t) => t.id === taskId)
      if (!before) return
      const has = before.label_ids.includes(labelId)
      patchLocal(taskId, (t) => ({
        ...t,
        label_ids: has ? t.label_ids.filter((l) => l !== labelId) : [...t.label_ids, labelId],
      }))
      try {
        await track(has ? api.removeLabels(taskId, [labelId]) : api.addLabels(taskId, [labelId]))
        bump()
      } catch (err) {
        restore(before)
        toast.error(`Couldn't update labels: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  /* ---------- members + labels ---------- */

  const createMember = useCallback(
    async (name: string, color: string) => {
      try {
        const m = await track(api.createMember(name, color))
        setMembers((all) => [...all, m])
        return m
      } catch (err) {
        toast.error(`Couldn't add member: ${errorMessage(err)}`)
        return null
      }
    },
    [toast],
  )

  const updateMember = useCallback(
    async (id: string, patch: Partial<Pick<Member, 'name' | 'color'>>) => {
      let before: Member | undefined
      setMembers((all) => {
        before = all.find((m) => m.id === id)
        return all.map((m) => (m.id === id ? { ...m, ...patch } : m))
      })
      try {
        await track(api.updateMember(id, patch))
      } catch (err) {
        if (before) setMembers((all) => all.map((m) => (m.id === id ? before! : m)))
        toast.error(`Couldn't update member: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  const deleteMember = useCallback(
    async (id: string) => {
      try {
        await track(api.deleteMember(id))
        setMembers((all) => all.filter((m) => m.id !== id))
        setTasks((all) => all.map((t) => ({ ...t, assignee_ids: t.assignee_ids.filter((a) => a !== id) })))
      } catch (err) {
        toast.error(`Couldn't remove member: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  const createLabel = useCallback(
    async (name: string, color: string) => {
      try {
        const l = await track(api.createLabel(name, color))
        setLabels((all) => [...all, l].sort((a, b) => a.name.localeCompare(b.name)))
        return l
      } catch (err) {
        toast.error(errorMessage(err))
        return null
      }
    },
    [toast],
  )

  const updateLabel = useCallback(
    async (id: string, patch: Partial<Pick<Label, 'name' | 'color'>>) => {
      let before: Label | undefined
      setLabels((all) => {
        before = all.find((l) => l.id === id)
        return all.map((l) => (l.id === id ? { ...l, ...patch } : l))
      })
      try {
        await track(api.updateLabel(id, patch))
      } catch (err) {
        if (before) setLabels((all) => all.map((l) => (l.id === id ? before! : l)))
        toast.error(errorMessage(err))
      }
    },
    [toast],
  )

  const deleteLabel = useCallback(
    async (id: string) => {
      try {
        await track(api.deleteLabel(id))
        setLabels((all) => all.filter((l) => l.id !== id))
        setTasks((all) => all.map((t) => ({ ...t, label_ids: t.label_ids.filter((l) => l !== id) })))
      } catch (err) {
        toast.error(`Couldn't delete label: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  /* ---------- fixtures ---------- */

  const createMatch = useCallback(
    async (input: api.MatchInput) => {
      try {
        const m = await track(api.createMatch(input))
        setMatches((all) => [...all, m].sort((a, b) => a.kickoff.localeCompare(b.kickoff)))
        return m
      } catch (err) {
        toast.error(`Couldn't add fixture: ${errorMessage(err)}`)
        return null
      }
    },
    [toast],
  )

  const deleteMatch = useCallback(
    async (id: string) => {
      try {
        await track(api.deleteMatch(id))
        setMatches((all) => all.filter((m) => m.id !== id))
        setTasks((all) => all.map((t) => (t.match_id === id ? { ...t, match_id: null } : t)))
      } catch (err) {
        toast.error(`Couldn't remove fixture: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  /* ---------- squad ---------- */

  const createPlayer = useCallback(
    async (input: api.PlayerInput) => {
      try {
        const p = await track(api.createPlayer(input))
        setPlayers((all) => [...all, p])
        return p
      } catch (err) {
        toast.error(`Couldn't add player: ${errorMessage(err)}`)
        return null
      }
    },
    [toast],
  )

  const updatePlayer = useCallback(
    async (id: string, patch: api.PlayerPatch) => {
      let before: Player | undefined
      setPlayers((all) => {
        before = all.find((p) => p.id === id)
        return all.map((p) => (p.id === id ? { ...p, ...patch } : p))
      })
      try {
        await track(api.updatePlayer(id, patch))
      } catch (err) {
        if (before) setPlayers((all) => all.map((p) => (p.id === id ? before! : p)))
        toast.error(`Couldn't update player: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  const deletePlayer = useCallback(
    async (id: string) => {
      try {
        await track(api.deletePlayer(id))
        setPlayers((all) => all.filter((p) => p.id !== id))
      } catch (err) {
        toast.error(`Couldn't remove player: ${errorMessage(err)}`)
      }
    },
    [toast],
  )

  /* ---------- sample data ---------- */

  const loadDemo = useCallback(async () => {
    try {
      await track(seedDemoSeason())
      applyData(await api.fetchBoard())
      bump()
      toast.success('Loaded the sample season')
    } catch (err) {
      toast.error(`Couldn't load the sample: ${errorMessage(err)}`)
      api.fetchBoard().then(applyData, () => {}) // show whatever did get saved
    }
  }, [toast, applyData])

  const value = useMemo<BoardApi>(
    () => ({
      load,
      live,
      userId,
      tasks,
      members,
      labels,
      matches,
      players,
      activityVersion,
      reload: () => loadAll(),
      newGuest: () => loadAll(true),
      loadDemo,
      createTask,
      updateTask,
      moveTask,
      moveToStatus,
      deleteTask,
      toggleAssignee,
      toggleLabel,
      createMember,
      updateMember,
      deleteMember,
      createLabel,
      updateLabel,
      deleteLabel,
      createMatch,
      deleteMatch,
      createPlayer,
      updatePlayer,
      deletePlayer,
    }),
    [
      load, live, userId, tasks, members, labels, matches, players, activityVersion, loadAll, loadDemo,
      createTask, updateTask, moveTask, moveToStatus, deleteTask, toggleAssignee, toggleLabel,
      createMember, updateMember, deleteMember, createLabel, updateLabel, deleteLabel,
      createMatch, deleteMatch, createPlayer, updatePlayer, deletePlayer,
    ],
  )

  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>
}

export function useBoard() {
  const ctx = useContext(BoardContext)
  if (!ctx) throw new Error('useBoard outside BoardProvider')
  return ctx
}
