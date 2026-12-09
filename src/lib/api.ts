import { supabase } from './supabase'
import type { Activity, Comment, Label, Match, Member, NewTask, Player, Task, TaskPatch } from './types'

/*
  Every database call lives here so components never touch Supabase directly.
  Each function throws on error; callers decide whether to roll back and toast.
  user_id is never sent from the browser: the column defaults to auth.uid()
  and RLS rejects anything else.
*/

type TaskRow = Omit<Task, 'assignee_ids' | 'label_ids'> & {
  task_assignees: { member_id: string }[]
  task_labels: { label_id: string }[]
}

const TASK_SELECT =
  'id, number, title, description, status, priority, due_date, position, match_id, created_at, updated_at, task_assignees(member_id), task_labels(label_id)'

function toTask(row: TaskRow): Task {
  const { task_assignees, task_labels, ...rest } = row
  return {
    ...rest,
    assignee_ids: task_assignees.map((a) => a.member_id),
    label_ids: task_labels.map((l) => l.label_id),
  }
}

const MATCH_SELECT = 'id, opponent, kickoff, home, competition, venue, created_at'
const PLAYER_SELECT = 'id, name, number, position, status, note, return_date, created_at'

/* ---------- auth (guest sessions) ---------- */

export class AnonymousDisabledError extends Error {}

/** Reuse the saved guest session, or create one on first visit. */
export async function ensureGuest(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  if (data.session?.user) return data.session.user.id
  const res = await supabase.auth.signInAnonymously()
  if (res.error) {
    if (/anonymous sign-ins are disabled/i.test(res.error.message)) {
      throw new AnonymousDisabledError(res.error.message)
    }
    throw res.error
  }
  return res.data.user!.id
}

/** Drop the current guest and start a brand new one (a fresh, empty board). */
export async function startNewGuest(): Promise<string> {
  await supabase.auth.signOut({ scope: 'local' })
  return ensureGuest()
}

/* ---------- board ---------- */

export async function fetchBoard() {
  const [tasks, members, labels, matches, players] = await Promise.all([
    supabase.from('tasks').select(TASK_SELECT).order('position'),
    supabase.from('team_members').select('id, name, color, created_at').order('created_at'),
    supabase.from('labels').select('id, name, color, created_at').order('name'),
    supabase.from('matches').select(MATCH_SELECT).order('kickoff'),
    supabase.from('players').select(PLAYER_SELECT).order('number'),
  ])
  for (const r of [tasks, members, labels, matches, players]) if (r.error) throw r.error
  return {
    tasks: (tasks.data as unknown as TaskRow[]).map(toTask),
    members: members.data as Member[],
    labels: labels.data as Label[],
    matches: matches.data as Match[],
    players: players.data as Player[],
  }
}

/* ---------- tasks ---------- */

export async function createTask(input: NewTask, position: number): Promise<Task> {
  const { data, error } = await supabase
    .from('tasks')
    .insert({
      title: input.title.trim(),
      description: input.description?.trim() || null,
      status: input.status,
      priority: input.priority,
      due_date: input.due_date || null,
      match_id: input.match_id || null,
      position,
    })
    .select(TASK_SELECT)
    .single()
  if (error) throw error
  const task = toTask(data as unknown as TaskRow)

  const assignees = input.assignee_ids ?? []
  const labels = input.label_ids ?? []
  if (assignees.length) await addAssignees(task.id, assignees)
  if (labels.length) await addLabels(task.id, labels)
  return { ...task, assignee_ids: assignees, label_ids: labels }
}

export async function updateTask(id: string, patch: TaskPatch) {
  const { error } = await supabase.from('tasks').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteTask(id: string) {
  const { error } = await supabase.from('tasks').delete().eq('id', id)
  if (error) throw error
}

export async function addAssignees(taskId: string, memberIds: string[]) {
  if (!memberIds.length) return
  const { error } = await supabase
    .from('task_assignees')
    .insert(memberIds.map((member_id) => ({ task_id: taskId, member_id })))
  if (error) throw error
}

export async function removeAssignees(taskId: string, memberIds: string[]) {
  if (!memberIds.length) return
  const { error } = await supabase.from('task_assignees').delete().eq('task_id', taskId).in('member_id', memberIds)
  if (error) throw error
}

export async function addLabels(taskId: string, labelIds: string[]) {
  if (!labelIds.length) return
  const { error } = await supabase
    .from('task_labels')
    .insert(labelIds.map((label_id) => ({ task_id: taskId, label_id })))
  if (error) throw error
}

export async function removeLabels(taskId: string, labelIds: string[]) {
  if (!labelIds.length) return
  const { error } = await supabase.from('task_labels').delete().eq('task_id', taskId).in('label_id', labelIds)
  if (error) throw error
}

/* ---------- team members ---------- */

export async function createMember(name: string, color: string): Promise<Member> {
  const { data, error } = await supabase
    .from('team_members')
    .insert({ name: name.trim(), color })
    .select('id, name, color, created_at')
    .single()
  if (error) throw error
  return data as Member
}

export async function updateMember(id: string, patch: Partial<Pick<Member, 'name' | 'color'>>) {
  const { error } = await supabase.from('team_members').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteMember(id: string) {
  const { error } = await supabase.from('team_members').delete().eq('id', id)
  if (error) throw error
}

/* ---------- labels ---------- */

export async function createLabel(name: string, color: string): Promise<Label> {
  const { data, error } = await supabase
    .from('labels')
    .insert({ name: name.trim(), color })
    .select('id, name, color, created_at')
    .single()
  if (error) {
    if (error.code === '23505') throw new Error(`A label called "${name.trim()}" already exists`)
    throw error
  }
  return data as Label
}

export async function updateLabel(id: string, patch: Partial<Pick<Label, 'name' | 'color'>>) {
  const { error } = await supabase.from('labels').update(patch).eq('id', id)
  if (error) {
    if (error.code === '23505') throw new Error('Another label already has that name')
    throw error
  }
}

export async function deleteLabel(id: string) {
  const { error } = await supabase.from('labels').delete().eq('id', id)
  if (error) throw error
}

/* ---------- comments + activity ---------- */

export async function fetchComments(taskId: string): Promise<Comment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select('id, task_id, body, created_at')
    .eq('task_id', taskId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data as Comment[]
}

export async function addComment(taskId: string, body: string): Promise<Comment> {
  const { data, error } = await supabase
    .from('comments')
    .insert({ task_id: taskId, body: body.trim() })
    .select('id, task_id, body, created_at')
    .single()
  if (error) throw error
  return data as Comment
}

export async function deleteComment(id: string) {
  const { error } = await supabase.from('comments').delete().eq('id', id)
  if (error) throw error
}

export async function fetchActivity(taskId: string): Promise<Activity[]> {
  const { data, error } = await supabase
    .from('activity_log')
    .select('id, task_id, action, meta, created_at')
    .eq('task_id', taskId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data as Activity[]
}

export async function fetchRecentActivity(limit = 12): Promise<Activity[]> {
  const { data, error } = await supabase
    .from('activity_log')
    .select('id, task_id, action, meta, created_at, task:tasks(number, title)')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data as unknown as Activity[]
}

/* ---------- fixtures ---------- */

export type MatchInput = Pick<Match, 'opponent' | 'kickoff' | 'home'> & Partial<Pick<Match, 'competition' | 'venue'>>

export async function createMatch(input: MatchInput): Promise<Match> {
  const { data, error } = await supabase
    .from('matches')
    .insert({ ...input, opponent: input.opponent.trim(), competition: input.competition?.trim() || null })
    .select(MATCH_SELECT)
    .single()
  if (error) throw error
  return data as Match
}

export async function deleteMatch(id: string) {
  const { error } = await supabase.from('matches').delete().eq('id', id)
  if (error) throw error
}

/* ---------- squad ---------- */

export type PlayerInput = Pick<Player, 'name' | 'number' | 'position'> & Partial<Pick<Player, 'status' | 'note' | 'return_date'>>
export type PlayerPatch = Partial<Pick<Player, 'name' | 'number' | 'position' | 'status' | 'note' | 'return_date'>>

export async function createPlayer(input: PlayerInput): Promise<Player> {
  const { data, error } = await supabase
    .from('players')
    .insert({ ...input, name: input.name.trim() })
    .select(PLAYER_SELECT)
    .single()
  if (error) throw error
  return data as Player
}

export async function updatePlayer(id: string, patch: PlayerPatch) {
  const { error } = await supabase.from('players').update(patch).eq('id', id)
  if (error) throw error
}

export async function deletePlayer(id: string) {
  const { error } = await supabase.from('players').delete().eq('id', id)
  if (error) throw error
}

/* ---------- live sync ---------- */

const LIVE_TABLES = ['tasks', 'task_assignees', 'task_labels', 'team_members', 'labels', 'matches', 'players']

/**
 * Listen for changes to this guest's data. Realtime applies the same RLS
 * policies, so only the guest's own rows come through. The callback just
 * says "something changed"; the caller refetches.
 */
export function subscribeToBoard(userId: string, onChange: () => void, onStatus: (live: boolean) => void) {
  let channel = supabase.channel(`board-${userId}`)
  for (const table of LIVE_TABLES) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
  }
  channel.subscribe((status) => onStatus(status === 'SUBSCRIBED'))
  return () => {
    supabase.removeChannel(channel)
  }
}
