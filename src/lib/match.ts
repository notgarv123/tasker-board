import type { Match } from './types'

/** A match counts as "current" until two hours after kickoff. */
const MATCH_LENGTH_MS = 2 * 60 * 60 * 1000

export function upcomingMatches(matches: Match[], now = Date.now()) {
  return matches
    .filter((m) => new Date(m.kickoff).getTime() + MATCH_LENGTH_MS > now)
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff))
}

export function nextMatch(matches: Match[], now = Date.now()): Match | null {
  return upcomingMatches(matches, now)[0] ?? null
}

/** "in 2d 4h", "in 3h 20m", "in 12m", "Live now" */
export function countdown(kickoff: string, now = Date.now()) {
  const ms = new Date(kickoff).getTime() - now
  if (ms <= 0) return 'Live now'
  const mins = Math.floor(ms / 60_000)
  const days = Math.floor(mins / 1440)
  const hours = Math.floor((mins % 1440) / 60)
  const rest = mins % 60
  if (days > 0) return `in ${days}d ${hours}h`
  if (hours > 0) return `in ${hours}h ${rest}m`
  return `in ${Math.max(rest, 1)}m`
}

export function formatKickoff(kickoff: string) {
  return new Date(kickoff).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** "vs Harbor City" at home, "at Northgate" away. */
export const fixtureName = (m: Pick<Match, 'opponent' | 'home'>) => `${m.home ? 'vs' : 'at'} ${m.opponent}`

/** Value for <input type="datetime-local"> in the user's time zone. */
export function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
