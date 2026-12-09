import { CalendarPlus, Clock, MapPin, Plus, Trash2, Trophy, UserX } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { countdown, fixtureName, formatKickoff, nextMatch, toLocalInput, upcomingMatches } from '../lib/match'
import { cx } from '../lib/utils'
import { useBoard } from '../state/board'
import { useUi } from '../state/ui'
import { Button, Field, IconButton, inputClass, Modal } from './ui'

/** Re-render every 30s so the countdown stays current. */
function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

/** The "next match" bar under the page title: countdown, prep progress, who's unavailable. */
export function MatchStrip() {
  const { matches, tasks, players } = useBoard()
  const { setDialog, setFilters, setView } = useUi()
  const now = useNow()
  const upcoming = upcomingMatches(matches, now)
  const next = upcoming[0]
  const after = upcoming[1]

  if (!next) {
    return (
      <div className="glass mx-4 mb-1 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-column px-4 py-3 sm:mx-6">
        <Trophy className="size-4 text-faint" />
        <p className="flex-1 text-[13.5px] text-muted">No upcoming fixture. Add one to track match prep and count down to kickoff.</p>
        <Button size="sm" onClick={() => setDialog('fixtures')}>
          <CalendarPlus className="size-3.5" />
          Add fixture
        </Button>
      </div>
    )
  }

  const prep = tasks.filter((t) => t.match_id === next.id)
  const done = prep.filter((t) => t.status === 'done').length
  const pct = prep.length ? Math.round((done / prep.length) * 100) : 0
  const out = players.filter((p) => p.status === 'injured' || p.status === 'suspended').length
  const doubtful = players.filter((p) => p.status === 'doubtful').length
  const liveNow = new Date(next.kickoff).getTime() <= now

  const showTasks = () => {
    setFilters((f) => ({ ...f, matches: [next.id] }))
    setView('board')
  }

  return (
    <section
      aria-label="Next match"
      className="glass mx-4 mb-1 grid gap-x-6 gap-y-3 rounded-2xl border border-line bg-column px-5 py-4 sm:mx-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] lg:items-center"
    >
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-faint">
          <span className={cx('size-1.5 rounded-full bg-primary', liveNow && 'animate-pulse')} />
          Next match{next.competition ? ` · ${next.competition}` : ''}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="truncate text-[26px] font-light leading-tight tracking-tight">{fixtureName(next)}</h2>
          <span
            className="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-primary-ink"
            style={{ background: 'var(--primary)' }}
          >
            <Clock className="size-3.5" />
            {countdown(next.kickoff, now)}
          </span>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <span>{formatKickoff(next.kickoff)}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" />
            {next.venue ?? (next.home ? 'Home' : 'Away')}
          </span>
          {after && <span className="text-faint">Then {fixtureName(after)}, {formatKickoff(after.kickoff)}</span>}
        </p>
      </div>

      <div className="min-w-0">
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-muted">Match prep</span>
          <span className="tabular-nums text-text">
            {prep.length ? (
              <>
                {done} of {prep.length} done
              </>
            ) : (
              <span className="text-faint">No tasks linked yet</span>
            )}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-success transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        {players.length > 0 && (
          <button
            onClick={() => setView('squad')}
            className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-text"
            title="Open squad availability"
          >
            <UserX className="size-3.5" />
            {out} unavailable{doubtful ? ` · ${doubtful} doubtful` : ''}
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <Button size="sm" onClick={showTasks} disabled={!prep.length}>
          Show tasks
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setDialog('fixtures')}>
          Fixtures
        </Button>
      </div>
    </section>
  )
}

/* ---------- fixtures dialog ---------- */

function defaultKickoff() {
  const d = new Date()
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)) // next Saturday
  d.setHours(15, 0, 0, 0)
  return toLocalInput(d)
}

export function FixturesDialog() {
  const { dialog, setDialog } = useUi()
  const { matches, tasks, createMatch, deleteMatch } = useBoard()
  const [opponent, setOpponent] = useState('')
  const [kickoff, setKickoff] = useState(defaultKickoff)
  const [home, setHome] = useState(true)
  const [competition, setCompetition] = useState('League')
  const [saving, setSaving] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!opponent.trim() || !kickoff) return
    setSaving(true)
    const m = await createMatch({ opponent, kickoff: new Date(kickoff).toISOString(), home, competition })
    setSaving(false)
    if (m) setOpponent('')
  }

  const now = Date.now()
  const next = nextMatch(matches, now)

  return (
    <Modal open={dialog === 'fixtures'} onClose={() => setDialog(null)} title="Fixtures" width={540}>
      <form onSubmit={add} className="mb-5 space-y-3 rounded-2xl border border-line p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Opponent">
            <input value={opponent} maxLength={60} onChange={(e) => setOpponent(e.target.value)} placeholder="e.g. Harbor City" className={inputClass} />
          </Field>
          <Field label="Kickoff">
            <input type="datetime-local" value={kickoff} onChange={(e) => setKickoff(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Competition">
            <input value={competition} maxLength={40} onChange={(e) => setCompetition(e.target.value)} placeholder="League, Cup…" className={inputClass} />
          </Field>
          <div>
            <span className="mb-1.5 block text-[12px] font-semibold text-muted">Venue</span>
            <div role="radiogroup" aria-label="Home or away" className="inline-flex rounded-full border border-line p-0.5">
              {[
                { v: true, name: 'Home' },
                { v: false, name: 'Away' },
              ].map((o) => (
                <button
                  key={o.name}
                  type="button"
                  role="radio"
                  aria-checked={home === o.v}
                  onClick={() => setHome(o.v)}
                  className={cx('h-8 rounded-full px-4 text-[13px]', home === o.v ? 'bg-card-hover font-medium text-text' : 'text-muted')}
                >
                  {o.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Button type="submit" variant="primary" loading={saving} disabled={!opponent.trim()}>
          <Plus className="size-4" />
          Add fixture
        </Button>
      </form>

      {matches.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-faint">No fixtures yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {[...matches]
            .sort((a, b) => a.kickoff.localeCompare(b.kickoff))
            .map((m) => {
              const past = new Date(m.kickoff).getTime() < now - 2 * 3600_000
              const linked = tasks.filter((t) => t.match_id === m.id).length
              return (
                <li key={m.id} className={cx('flex items-center gap-3 py-2.5', past && 'opacity-55')}>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-sm font-medium">
                      {fixtureName(m)}
                      {next?.id === m.id && <span className="rounded-full bg-primary/20 px-2 text-[11px] font-semibold text-primary-text">Next</span>}
                    </p>
                    <p className="text-[12px] text-faint">
                      {formatKickoff(m.kickoff)}
                      {m.competition ? ` · ${m.competition}` : ''} · {linked} task{linked === 1 ? '' : 's'}
                    </p>
                  </div>
                  {confirmId === m.id ? (
                    <span className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                        Keep
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => deleteMatch(m.id)}>
                        Remove
                      </Button>
                    </span>
                  ) : (
                    <IconButton label={`Remove ${fixtureName(m)}`} onClick={() => setConfirmId(m.id)} className="hover:text-danger">
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  )}
                </li>
              )
            })}
        </ul>
      )}
      <p className="mt-4 text-[12px] text-faint">Removing a fixture keeps its tasks; they just stop being linked to it.</p>
    </Modal>
  )
}
