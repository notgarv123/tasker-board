import { Plus, Search } from 'lucide-react'
import { useState, type RefObject } from 'react'
import { PRIORITIES, STATUSES, type Priority, type Status } from '../lib/types'
import { SWATCHES } from '../lib/utils'
import { useBoard } from '../state/board'
import { Avatar, MenuItem, MenuLabel, Popover, PriorityIcon, STATUS_DOT } from './ui'

interface PickerBase {
  open: boolean
  onClose: () => void
  anchor: RefObject<HTMLElement | null>
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="flex items-center gap-2 border-b border-line px-2 pb-1.5 pt-1">
      <Search className="size-3.5 text-faint" />
      <input
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-7 w-full bg-transparent text-[13px] text-text outline-none placeholder:text-faint"
      />
    </div>
  )
}

const pickColor = (count: number) => SWATCHES[count % SWATCHES.length]

export function AssigneePicker({ selected, onToggle, ...pop }: PickerBase & { selected: string[]; onToggle: (id: string) => void }) {
  const { members, createMember } = useBoard()
  const [q, setQ] = useState('')
  const list = members.filter((m) => m.name.toLowerCase().includes(q.trim().toLowerCase()))
  const canCreate = q.trim().length > 0 && !members.some((m) => m.name.toLowerCase() === q.trim().toLowerCase())

  return (
    <Popover {...pop} width={260}>
      <SearchBox value={q} onChange={setQ} placeholder="Search or add a member" />
      <div className="py-1">
        {members.length === 0 && !q && (
          <p className="px-2 py-2 text-[13px] text-muted">No team members yet. Type a name to add one.</p>
        )}
        {list.map((m) => (
          <MenuItem key={m.id} checked={selected.includes(m.id)} onSelect={() => onToggle(m.id)} icon={<Avatar member={m} size={20} />}>
            {m.name}
          </MenuItem>
        ))}
        {canCreate && (
          <MenuItem
            icon={<Plus className="size-4 text-muted" />}
            onSelect={async () => {
              const m = await createMember(q, pickColor(members.length))
              if (m) {
                onToggle(m.id)
                setQ('')
              }
            }}
          >
            Add “{q.trim()}” to team
          </MenuItem>
        )}
      </div>
    </Popover>
  )
}

export function LabelPicker({ selected, onToggle, ...pop }: PickerBase & { selected: string[]; onToggle: (id: string) => void }) {
  const { labels, createLabel } = useBoard()
  const [q, setQ] = useState('')
  const list = labels.filter((l) => l.name.toLowerCase().includes(q.trim().toLowerCase()))
  const canCreate = q.trim().length > 0 && !labels.some((l) => l.name.toLowerCase() === q.trim().toLowerCase())

  return (
    <Popover {...pop} width={240}>
      <SearchBox value={q} onChange={setQ} placeholder="Search or create a label" />
      <div className="py-1">
        {labels.length === 0 && !q && <p className="px-2 py-2 text-[13px] text-muted">No labels yet. Type to create one.</p>}
        {list.map((l) => (
          <MenuItem
            key={l.id}
            checked={selected.includes(l.id)}
            onSelect={() => onToggle(l.id)}
            icon={<span className="size-2.5 shrink-0 rounded-full" style={{ background: l.color }} />}
          >
            {l.name}
          </MenuItem>
        ))}
        {canCreate && (
          <MenuItem
            icon={<Plus className="size-4 text-muted" />}
            onSelect={async () => {
              const l = await createLabel(q, pickColor(labels.length + 3))
              if (l) {
                onToggle(l.id)
                setQ('')
              }
            }}
          >
            Create label “{q.trim()}”
          </MenuItem>
        )}
      </div>
    </Popover>
  )
}

export function PriorityPicker({ value, onChange, ...pop }: PickerBase & { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <Popover {...pop} width={180}>
      <MenuLabel>Priority</MenuLabel>
      {PRIORITIES.map((p) => (
        <MenuItem
          key={p.id}
          icon={<PriorityIcon priority={p.id} />}
          onSelect={() => {
            onChange(p.id)
            pop.onClose()
          }}
        >
          <span className={value === p.id ? 'font-semibold' : ''}>{p.name}</span>
        </MenuItem>
      ))}
    </Popover>
  )
}

export function StatusPicker({ value, onChange, ...pop }: PickerBase & { value: Status; onChange: (s: Status) => void }) {
  return (
    <Popover {...pop} width={190}>
      <MenuLabel>Move to</MenuLabel>
      {STATUSES.map((s) => (
        <MenuItem
          key={s.id}
          icon={<span className="size-2.5 shrink-0 rounded-full" style={{ background: STATUS_DOT[s.id] }} />}
          onSelect={() => {
            onChange(s.id)
            pop.onClose()
          }}
        >
          <span className={value === s.id ? 'font-semibold' : ''}>{s.name}</span>
        </MenuItem>
      ))}
    </Popover>
  )
}
