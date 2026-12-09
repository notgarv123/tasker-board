import { Plus, Trash2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { PLAYER_STATUSES, POSITIONS, type Player, type PlayerPosition, type PlayerStatus } from '../lib/types'
import { cx, formatDue } from '../lib/utils'
import { useBoard } from '../state/board'
import { Button, IconButton, inputClass, MenuItem, MenuLabel, Popover } from './ui'

const statusInfo = (s: PlayerStatus) => PLAYER_STATUSES.find((x) => x.id === s)!

/** Squad availability: who's fit, doubtful, injured or suspended. */
export function SquadView() {
  const { players } = useBoard()
  const counts = Object.fromEntries(PLAYER_STATUSES.map((s) => [s.id, players.filter((p) => p.status === s.id).length]))

  return (
    <div className="flex-1 overflow-auto px-4 pb-10 sm:px-6">
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {PLAYER_STATUSES.map((s) => (
          <div key={s.id} className="glass rounded-2xl border border-line bg-card p-4">
            <p className="flex items-center gap-2 text-[13px] text-muted">
              <span className="size-2 rounded-full" style={{ background: s.color }} />
              {s.name}
            </p>
            <p className="mt-1 text-[34px] font-light leading-none tabular-nums">{counts[s.id]}</p>
          </div>
        ))}
      </div>

      <AddPlayer />

      {players.length === 0 ? (
        <p className="py-10 text-center text-[14px] text-muted">No players yet. Add the squad above, or load the sample season from an empty board.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {PLAYER_STATUSES.map((s) => {
            const group = players
              .filter((p) => p.status === s.id)
              .sort((a, b) => (a.number ?? 100) - (b.number ?? 100))
            if (!group.length) return null
            return (
              <section key={s.id} className="glass rounded-2xl border border-line bg-column p-2">
                <h3 className="flex items-center gap-2 px-2 pt-1.5 pb-2 text-[13px] font-semibold">
                  <span className="size-2 rounded-full" style={{ background: s.color }} />
                  {s.name}
                  <span className="font-normal text-muted">{group.length}</span>
                </h3>
                <ul className="space-y-1.5">
                  {group.map((p) => (
                    <PlayerRow key={p.id} player={p} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PlayerRow({ player }: { player: Player }) {
  const { updatePlayer, deletePlayer } = useBoard()
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const st = statusInfo(player.status)

  return (
    <li className="group flex items-center gap-3 rounded-xl bg-card px-3 py-2.5 shadow-card">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong text-[13px] font-semibold tabular-nums">
        {player.number ?? '–'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px]">{player.name}</p>
        <p className="truncate text-[12px] text-faint">
          {POSITIONS.find((x) => x.id === player.position)?.name}
          {player.note ? ` · ${player.note}` : ''}
          {player.return_date && player.status !== 'fit' ? ` · back ${formatDue(player.return_date)}` : ''}
        </p>
      </div>
      <button
        ref={anchor}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold"
        style={{ color: st.color, background: `color-mix(in srgb, ${st.color} 16%, transparent)` }}
        title="Change availability"
      >
        {st.name}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} width={190} align="end">
        <MenuLabel>Availability</MenuLabel>
        {PLAYER_STATUSES.map((s) => (
          <MenuItem
            key={s.id}
            icon={<span className="size-2.5 rounded-full" style={{ background: s.color }} />}
            onSelect={() => {
              updatePlayer(player.id, { status: s.id, ...(s.id === 'fit' ? { note: null, return_date: null } : {}) })
              setOpen(false)
            }}
          >
            <span className={player.status === s.id ? 'font-semibold' : ''}>{s.name}</span>
          </MenuItem>
        ))}
      </Popover>
      {confirm ? (
        <span className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
            Keep
          </Button>
          <Button size="sm" variant="danger" onClick={() => deletePlayer(player.id)}>
            Remove
          </Button>
        </span>
      ) : (
        <IconButton
          label={`Remove ${player.name}`}
          onClick={() => setConfirm(true)}
          className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:text-danger"
        >
          <Trash2 className="size-3.5" />
        </IconButton>
      )}
    </li>
  )
}

function AddPlayer() {
  const { createPlayer } = useBoard()
  const [name, setName] = useState('')
  const [number, setNumber] = useState('')
  const [position, setPosition] = useState<PlayerPosition>('MID')
  const [status, setStatus] = useState<PlayerStatus>('fit')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const n = number === '' ? null : Math.max(0, Math.min(99, Number(number)))
    setSaving(true)
    const p = await createPlayer({ name, number: n, position, status, note: note.trim() || null })
    setSaving(false)
    if (p) {
      setName('')
      setNumber('')
      setNote('')
      setStatus('fit')
    }
  }

  return (
    <form onSubmit={submit} className="glass mb-4 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-column p-3">
      <label className="w-16">
        <span className="mb-1 block text-[11px] font-semibold text-muted">No.</span>
        <input type="number" min={0} max={99} value={number} onChange={(e) => setNumber(e.target.value)} className={inputClass} />
      </label>
      <label className="min-w-40 flex-1">
        <span className="mb-1 block text-[11px] font-semibold text-muted">Player</span>
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Name" className={inputClass} />
      </label>
      <label>
        <span className="mb-1 block text-[11px] font-semibold text-muted">Position</span>
        <select value={position} onChange={(e) => setPosition(e.target.value as PlayerPosition)} className={inputClass}>
          {POSITIONS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="mb-1 block text-[11px] font-semibold text-muted">Status</span>
        <select value={status} onChange={(e) => setStatus(e.target.value as PlayerStatus)} className={inputClass}>
          {PLAYER_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className={cx('min-w-40 flex-1', status === 'fit' && 'hidden sm:block sm:invisible')}>
        <span className="mb-1 block text-[11px] font-semibold text-muted">Note</span>
        <input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="e.g. hamstring, 2 weeks" className={inputClass} />
      </label>
      <Button type="submit" variant="primary" loading={saving} disabled={!name.trim()}>
        <Plus className="size-4" />
        Add
      </Button>
    </form>
  )
}
