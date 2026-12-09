import { supabase } from './supabase'
import type { Priority, Status } from './types'
import { todayISO } from './utils'

/*
  Sample data: the staff board of a (fictional) soccer club halfway through
  its season. Loaded on request from the empty state so reviewers can see a
  full board without typing 20 tasks. Everything is inserted through the
  normal API, so it belongs to the current guest and RLS applies as usual.
*/

const STAFF = [
  { name: 'Elena Ruiz', color: '#C9372C' }, // head coach
  { name: 'Marcus Bell', color: '#2F6FEB' }, // assistant coach
  { name: 'Priya Shah', color: '#1F845A' }, // physio
  { name: 'Tom Okafor', color: '#B65C02' }, // performance analyst
  { name: 'Jess Moreno', color: '#AE4787' }, // media officer
  { name: 'Sam Park', color: '#0F8B8D' }, // kit & logistics
]

const LABELS = [
  { name: 'Match prep', color: '#C9372C' },
  { name: 'Training', color: '#2F6FEB' },
  { name: 'Medical', color: '#1F845A' },
  { name: 'Scouting', color: '#6E5DC6' },
  { name: 'Analytics', color: '#B65C02' },
  { name: 'Media', color: '#AE4787' },
  { name: 'Travel', color: '#0F8B8D' },
  { name: 'Kit', color: '#5E6C84' },
]

const FIXTURES = [
  { key: 'westbrook', opponent: 'Westbrook Rovers', days: -5, hour: 15, home: true, competition: 'Cup' },
  { key: 'harbor', opponent: 'Harbor City', days: 2, hour: 15, home: true, competition: 'League' },
  { key: 'northgate', opponent: 'Northgate', days: 9, hour: 19, home: false, competition: 'League' },
] as const

type FixtureKey = (typeof FIXTURES)[number]['key']

const SQUAD: { name: string; number: number; position: 'GK' | 'DEF' | 'MID' | 'FWD'; status?: 'doubtful' | 'injured' | 'suspended'; note?: string; back?: number }[] = [
  { name: 'Mateo Alvarez', number: 1, position: 'GK' },
  { name: 'Lukas Brandt', number: 13, position: 'GK' },
  { name: 'Kofi Mensah', number: 2, position: 'DEF' },
  { name: 'Ryan Doyle', number: 4, position: 'DEF', status: 'suspended', note: 'Red card, 1 match ban', back: 4 },
  { name: 'Andre Silva', number: 5, position: 'DEF' },
  { name: 'Noah Kim', number: 3, position: 'DEF' },
  { name: 'Jonah Price', number: 15, position: 'DEF', status: 'doubtful', note: 'Ankle knock' },
  { name: 'Ibrahim Diallo', number: 6, position: 'MID' },
  { name: 'Leo Fischer', number: 8, position: 'MID' },
  { name: 'Marco Rossi', number: 10, position: 'MID' },
  { name: 'Sami Haddad', number: 14, position: 'MID' },
  { name: 'Theo Grant', number: 16, position: 'MID', status: 'injured', note: 'Calf strain', back: 12 },
  { name: 'Diego Navarro', number: 9, position: 'FWD', status: 'injured', note: 'Hamstring, return-to-play plan', back: 6 },
  { name: 'Yusuf Okoro', number: 7, position: 'FWD' },
  { name: 'Ethan Walsh', number: 11, position: 'FWD' },
  { name: 'Kai Tanaka', number: 19, position: 'FWD', status: 'doubtful', note: 'Illness, training light' },
]

type Seed = {
  title: string
  match?: FixtureKey
  status: Status
  priority: Priority
  due: number | null // days from today
  staff: string[]
  labels: string[]
  description?: string
  comment?: string
}

const TASKS: Seed[] = [
  // To Do
  {
    title: 'Submit updated squad registration to the league',
    status: 'todo',
    priority: 'high',
    due: -1,
    staff: ['Elena Ruiz'],
    labels: ['Match prep'],
    description: 'Two academy players moved up to the first team. League needs the form before they can be named in a matchday squad.',
  },
  {
    title: 'Set-piece report on Harbor City',
    match: 'harbor',
    status: 'todo',
    priority: 'high',
    due: 2,
    staff: ['Tom Okafor'],
    labels: ['Scouting', 'Match prep'],
    description: 'They scored 6 of their last 9 goals from corners. Clip every attacking corner from their last 5 games and note the near-post runner.',
  },
  {
    title: 'Book coach and hotel for the Northgate away trip',
    match: 'northgate',
    status: 'todo',
    priority: 'normal',
    due: 5,
    staff: ['Sam Park'],
    labels: ['Travel'],
  },
  {
    title: 'Plan recovery session for the day after the match',
    match: 'harbor',
    status: 'todo',
    priority: 'normal',
    due: 3,
    staff: ['Priya Shah', 'Marcus Bell'],
    labels: ['Training', 'Medical'],
  },
  {
    title: 'Order replacement GPS vests (sizes M and L)',
    status: 'todo',
    priority: 'low',
    due: 9,
    staff: ['Sam Park'],
    labels: ['Kit'],
  },
  {
    title: 'Behind-the-scenes video from the training ground',
    status: 'todo',
    priority: 'low',
    due: 6,
    staff: ['Jess Moreno'],
    labels: ['Media'],
  },

  // In Progress
  {
    title: 'Pressing drills for Tuesday training',
    match: 'harbor',
    status: 'in_progress',
    priority: 'high',
    due: 1,
    staff: ['Marcus Bell', 'Elena Ruiz'],
    labels: ['Training'],
    description: 'Focus on the 4v4+3 rondo into a high press when the ball goes back to their keeper.',
    comment: 'Keep the first block under 20 minutes, the squad played 90 on Saturday.',
  },
  {
    title: 'Return-to-play plan for the #9 (hamstring)',
    match: 'harbor',
    status: 'in_progress',
    priority: 'high',
    due: 3,
    staff: ['Priya Shah'],
    labels: ['Medical'],
  },
  {
    title: 'Highlight reel from the weekend win',
    match: 'westbrook',
    status: 'in_progress',
    priority: 'normal',
    due: 0,
    staff: ['Jess Moreno', 'Tom Okafor'],
    labels: ['Media', 'Analytics'],
  },
  {
    title: 'Update xG dashboard with the last 5 matches',
    status: 'in_progress',
    priority: 'normal',
    due: -2,
    staff: ['Tom Okafor'],
    labels: ['Analytics'],
  },

  // In Review
  {
    title: 'Starting XI and bench vs Harbor City',
    match: 'harbor',
    status: 'in_review',
    priority: 'high',
    due: 2,
    staff: ['Elena Ruiz'],
    labels: ['Match prep'],
    comment: 'Waiting on the physio sign-off for the #9 before we lock it.',
  },
  {
    title: 'Pre-match press release',
    match: 'harbor',
    status: 'in_review',
    priority: 'normal',
    due: 1,
    staff: ['Jess Moreno'],
    labels: ['Media'],
  },
  {
    title: 'January transfer window shortlist',
    status: 'in_review',
    priority: 'normal',
    due: 14,
    staff: ['Elena Ruiz', 'Tom Okafor'],
    labels: ['Scouting'],
  },

  // Done
  {
    title: 'Mid-season fitness testing',
    status: 'done',
    priority: 'normal',
    due: -6,
    staff: ['Priya Shah', 'Marcus Bell'],
    labels: ['Training', 'Medical'],
  },
  {
    title: 'Opponent analysis for matchweek 13',
    match: 'westbrook',
    status: 'done',
    priority: 'normal',
    due: -5,
    staff: ['Tom Okafor'],
    labels: ['Analytics', 'Match prep'],
  },
  {
    title: 'Restock away kit',
    status: 'done',
    priority: 'low',
    due: -3,
    staff: ['Sam Park'],
    labels: ['Kit'],
  },
]

export async function seedDemoSeason() {
  // Fixtures
  const { data: fixtures, error: fErr } = await supabase
    .from('matches')
    .insert(
      FIXTURES.map((f) => {
        const d = new Date()
        d.setDate(d.getDate() + f.days)
        d.setHours(f.hour, f.hour === 19 ? 30 : 0, 0, 0)
        return { opponent: f.opponent, kickoff: d.toISOString(), home: f.home, competition: f.competition }
      }),
    )
    .select('id, opponent')
  if (fErr) throw fErr
  const matchId = new Map(FIXTURES.map((f) => [f.key, fixtures!.find((m) => m.opponent === f.opponent)!.id as string]))

  // Squad
  const { error: pErr } = await supabase.from('players').insert(
    SQUAD.map((p) => ({
      name: p.name,
      number: p.number,
      position: p.position,
      status: p.status ?? 'fit',
      note: p.note ?? null,
      return_date: p.back ? todayISO(p.back) : null,
    })),
  )
  if (pErr) throw pErr

  // Members
  const { data: members, error: mErr } = await supabase.from('team_members').insert(STAFF).select('id, name')
  if (mErr) throw mErr
  const memberId = new Map(members!.map((m) => [m.name, m.id as string]))

  // Labels: reuse any the guest already made with the same name
  const { data: existing, error: eErr } = await supabase.from('labels').select('id, name')
  if (eErr) throw eErr
  const labelId = new Map(existing!.map((l) => [l.name.toLowerCase(), l.id as string]))
  const missing = LABELS.filter((l) => !labelId.has(l.name.toLowerCase()))
  if (missing.length) {
    const { data: made, error: lErr } = await supabase.from('labels').insert(missing).select('id, name')
    if (lErr) throw lErr
    made!.forEach((l) => labelId.set(l.name.toLowerCase(), l.id))
  }

  // Tasks, in order, so the keys read top to bottom
  const rows = TASKS.map((t, i) => ({
    title: t.title,
    description: t.description ?? null,
    status: t.status,
    priority: t.priority,
    due_date: t.due === null ? null : todayISO(t.due),
    match_id: t.match ? matchId.get(t.match)! : null,
    position: (i + 1) * 1024,
  }))
  const created: { id: string }[] = []
  for (const row of rows) {
    // one at a time so the per-guest numbers come out in this order
    const { data, error } = await supabase.from('tasks').insert(row).select('id').single()
    if (error) throw error
    created.push(data)
  }

  const assignees = TASKS.flatMap((t, i) =>
    t.staff.map((name) => ({ task_id: created[i].id, member_id: memberId.get(name)! })),
  )
  const taskLabels = TASKS.flatMap((t, i) =>
    t.labels.map((name) => ({ task_id: created[i].id, label_id: labelId.get(name.toLowerCase())! })),
  )
  const comments = TASKS.flatMap((t, i) => (t.comment ? [{ task_id: created[i].id, body: t.comment }] : []))

  const results = await Promise.all([
    supabase.from('task_assignees').insert(assignees),
    supabase.from('task_labels').insert(taskLabels),
    comments.length ? supabase.from('comments').insert(comments) : Promise.resolve({ error: null }),
  ])
  for (const r of results) if (r.error) throw r.error
}
