export type Status = 'todo' | 'in_progress' | 'in_review' | 'done'
export type Priority = 'low' | 'normal' | 'high'

export interface Task {
  id: string
  number: number
  title: string
  description: string | null
  status: Status
  priority: Priority
  due_date: string | null // YYYY-MM-DD
  position: number
  match_id: string | null
  created_at: string
  updated_at: string
  assignee_ids: string[]
  label_ids: string[]
}

export interface Member {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Label {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Match {
  id: string
  opponent: string
  kickoff: string // ISO timestamp
  home: boolean
  competition: string | null
  venue: string | null
  created_at: string
}

export type PlayerStatus = 'fit' | 'doubtful' | 'injured' | 'suspended'
export type PlayerPosition = 'GK' | 'DEF' | 'MID' | 'FWD'

export interface Player {
  id: string
  name: string
  number: number | null
  position: PlayerPosition
  status: PlayerStatus
  note: string | null
  return_date: string | null
  created_at: string
}

export const PLAYER_STATUSES: { id: PlayerStatus; name: string; color: string }[] = [
  { id: 'fit', name: 'Available', color: 'var(--success)' },
  { id: 'doubtful', name: 'Doubtful', color: 'var(--warning)' },
  { id: 'injured', name: 'Injured', color: 'var(--danger)' },
  { id: 'suspended', name: 'Suspended', color: '#b39dff' },
]

export const POSITIONS: { id: PlayerPosition; name: string }[] = [
  { id: 'GK', name: 'Goalkeeper' },
  { id: 'DEF', name: 'Defender' },
  { id: 'MID', name: 'Midfielder' },
  { id: 'FWD', name: 'Forward' },
]

export interface Comment {
  id: string
  task_id: string
  body: string
  created_at: string
}

export interface Activity {
  id: string
  task_id: string
  action:
    | 'created'
    | 'status'
    | 'title'
    | 'priority'
    | 'due_date'
    | 'description'
    | 'match'
    | 'assigned'
    | 'unassigned'
    | 'labeled'
    | 'unlabeled'
  meta: Record<string, string | null>
  created_at: string
  task?: { number: number; title: string } | null
}

export interface NewTask {
  title: string
  description?: string | null
  status: Status
  priority: Priority
  due_date?: string | null
  match_id?: string | null
  assignee_ids?: string[]
  label_ids?: string[]
}

export type TaskPatch = Partial<Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'due_date' | 'position' | 'match_id'>>

export const STATUSES: { id: Status; name: string }[] = [
  { id: 'todo', name: 'To Do' },
  { id: 'in_progress', name: 'In Progress' },
  { id: 'in_review', name: 'In Review' },
  { id: 'done', name: 'Done' },
]

export const PRIORITIES: { id: Priority; name: string }[] = [
  { id: 'high', name: 'High' },
  { id: 'normal', name: 'Normal' },
  { id: 'low', name: 'Low' },
]

export const statusName = (s: Status) => STATUSES.find((x) => x.id === s)?.name ?? s
export const priorityName = (p: Priority) => PRIORITIES.find((x) => x.id === p)?.name ?? p
