import type { DayHours } from './schema'

/* Opening hours logic. Days are Monday-first (0 = Monday). A day set to null is closed.
   A closing time at or before the opening time means the shop closes after midnight. */

export const TZ = 'Asia/Tbilisi'

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export interface Now {
  /** 0 = Monday … 6 = Sunday */
  day: number
  /** minutes since midnight */
  min: number
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Current weekday and time in the bakery's time zone. */
export function nowIn(timeZone: string = TZ, date: Date = new Date()): Now {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  )
  return { day: WEEKDAYS.indexOf(parts.weekday), min: Number(parts.hour) * 60 + Number(parts.minute) }
}

export type Status =
  | { open: true; until: string }
  | { open: false; opensAt: string; inDays: number }
  | { open: false; opensAt: null; inDays: null }

export function getStatus(hours: DayHours[], now: Now): Status {
  // Still open from yesterday's late shift?
  const yesterday = hours[(now.day + 6) % 7]
  if (yesterday && toMinutes(yesterday.close) <= toMinutes(yesterday.open) && now.min < toMinutes(yesterday.close)) {
    return { open: true, until: yesterday.close }
  }
  const today = hours[now.day]
  if (today) {
    const open = toMinutes(today.open)
    const close = toMinutes(today.close)
    const overnight = close <= open
    if (now.min >= open && (overnight || now.min < close)) return { open: true, until: today.close }
    if (now.min < open) return { open: false, opensAt: today.open, inDays: 0 }
  }
  for (let i = 1; i <= 7; i++) {
    const next = hours[(now.day + i) % 7]
    if (next) return { open: false, opensAt: next.open, inDays: i }
  }
  return { open: false, opensAt: null, inDays: null }
}

const same = (a: DayHours, b: DayHours) => (a === null ? b === null : b !== null && a.open === b.open && a.close === b.close)

export interface HoursGroup {
  /** Indexes of the first and last day in the run (Monday = 0). */
  from: number
  to: number
  hours: DayHours
}

/** Consecutive days with identical hours, e.g. Mon–Fri 08:30–21:00, Sat–Sun closed. */
export function groupHours(hours: DayHours[]): HoursGroup[] {
  const groups: HoursGroup[] = []
  hours.forEach((h, i) => {
    const last = groups[groups.length - 1]
    if (last && same(last.hours, h)) last.to = i
    else groups.push({ from: i, to: i, hours: h })
  })
  return groups
}

export const isEveryDaySame = (hours: DayHours[]) => hours[0] !== null && hours.every((h) => same(h, hours[0]))
