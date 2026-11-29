import { describe, expect, it } from 'vitest'
import { getStatus, groupHours, nowIn } from '@/lib/hours'
import type { DayHours } from '@/lib/schema'

const day = (open: string, close: string): DayHours => ({ open, close })
const everyDay = Array(7).fill(day('08:30', '21:00')) as DayHours[]
const m = (hhmm: string) => {
  const [h, min] = hhmm.split(':').map(Number)
  return h * 60 + min
}

describe('getStatus', () => {
  it('is open during opening hours', () => {
    expect(getStatus(everyDay, { day: 2, min: m('12:00') })).toEqual({ open: true, until: '21:00' })
  })
  it('opens later today before opening time', () => {
    expect(getStatus(everyDay, { day: 2, min: m('07:00') })).toEqual({ open: false, opensAt: '08:30', inDays: 0 })
  })
  it('opens tomorrow after closing time', () => {
    expect(getStatus(everyDay, { day: 2, min: m('21:00') })).toEqual({ open: false, opensAt: '08:30', inDays: 1 })
  })
  it('skips closed days when finding the next opening', () => {
    const closedWeekend = [...everyDay.slice(0, 5), null, null]
    // Friday 22:00 → next opening is Monday, 3 days later
    expect(getStatus(closedWeekend, { day: 4, min: m('22:00') })).toEqual({ open: false, opensAt: '08:30', inDays: 3 })
    // Saturday noon → closed today, Monday is 2 days ahead
    expect(getStatus(closedWeekend, { day: 5, min: m('12:00') })).toEqual({ open: false, opensAt: '08:30', inDays: 2 })
  })
  it('handles shifts that end after midnight', () => {
    const late = Array(7).fill(day('18:00', '02:00')) as DayHours[]
    expect(getStatus(late, { day: 3, min: m('23:30') })).toEqual({ open: true, until: '02:00' })
    expect(getStatus(late, { day: 3, min: m('01:00') })).toEqual({ open: true, until: '02:00' })
    expect(getStatus(late, { day: 3, min: m('03:00') })).toEqual({ open: false, opensAt: '18:00', inDays: 0 })
  })
  it('reports no opening when every day is closed', () => {
    expect(getStatus(Array(7).fill(null), { day: 0, min: 600 })).toEqual({ open: false, opensAt: null, inDays: null })
  })
})

describe('groupHours', () => {
  it('groups consecutive identical days', () => {
    const hours = [...Array(5).fill(day('08:30', '21:00')), day('10:00', '18:00'), null] as DayHours[]
    expect(groupHours(hours).map((g) => [g.from, g.to, g.hours])).toEqual([
      [0, 4, day('08:30', '21:00')],
      [5, 5, day('10:00', '18:00')],
      [6, 6, null],
    ])
  })
})

describe('nowIn', () => {
  it('reads weekday and time in Tbilisi (UTC+4)', () => {
    // 2026-11-30 is a Monday; 06:15 UTC is 10:15 in Tbilisi
    expect(nowIn('Asia/Tbilisi', new Date('2026-11-30T06:15:00Z'))).toEqual({ day: 0, min: 10 * 60 + 15 })
  })
})
